"""Collect real YouTube results for a keyword and summarise what performs."""

import json
import re
import statistics
import time
from datetime import datetime, timezone

import httpx

from app.core.config import settings

CACHE_TTL_SEC = 3600
SHORTS_MAX_SEC = 180

_cache: dict[str, tuple[float, dict]] = {}

HOOK_PATTERNS = {
    "질문형": r"\?|왜 |뭐가|뭐 사|어떤|일까|할까",
    "숫자/순위형": r"TOP ?\d|BEST ?\d|\d+ ?(가지|개|종|위|선)",
    "가격/가성비형": r"가성비|\d ?만 ?원|\d원|최저가|할인|저렴",
    "자극/반전형": r"미친|미쳤|충격|끝판왕|후회|대박|역대급|사지 ?마|절대",
    "후기/체험형": r"후기|리뷰|내돈내산|써보|써본|사용기|언박싱",
}


def parse_korean_count(text: str) -> int:
    match = re.search(r"([\d,.]+)\s*(억|만|천)?\s*회", text)
    if not match:
        return 0
    unit = {"억": 100_000_000, "만": 10_000, "천": 1_000}.get(match.group(2), 1)
    return round(float(match.group(1).replace(",", "")) * unit)


def _clock_to_sec(text: str) -> int | None:
    if not re.fullmatch(r"\d+(:\d+)+", text or ""):
        return None
    total = 0
    for part in text.split(":"):
        total = total * 60 + int(part)
    return total


def _iso_to_sec(text: str) -> int:
    match = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", text or "")
    d, h, m, s = (int(g or 0) for g in match.groups()) if match else (0, 0, 0, 0)
    return ((d * 24 + h) * 60 + m) * 60 + s


def _walk(node, key: str):
    if isinstance(node, dict):
        for k, v in node.items():
            if k == key and isinstance(v, dict):
                yield v
            else:
                yield from _walk(v, key)
    elif isinstance(node, list):
        for item in node:
            yield from _walk(item, key)


def parse_search_page(html: str) -> list[dict]:
    match = re.search(r"var ytInitialData = (\{.*?\});</script>", html, re.S)
    if not match:
        raise ValueError("YouTube search page format changed")
    data = json.loads(match.group(1))
    videos: dict[str, dict] = {}

    for short in _walk(data, "shortsLockupViewModel"):
        meta = short.get("overlayMetadata", {})
        title = meta.get("primaryText", {}).get("content", "")
        video_id = short.get("entityId", "").removeprefix("shorts-shelf-item-")
        parts = meta.get("secondRow", {}).get("metadataParts", [])
        row = " · ".join(p.get("text", {}).get("content", "") for p in parts)
        row = row or meta.get("secondaryText", {}).get("content", "")
        if title and video_id:
            videos[video_id] = {
                "title": title, "url": f"https://www.youtube.com/shorts/{video_id}",
                "views": parse_korean_count(row), "is_short": True, "duration_sec": None,
                "published": row.split("·")[-1].strip() if "·" in row else "", "channel": "",
            }

    for video in _walk(data, "videoRenderer"):
        video_id = video.get("videoId")
        title = "".join(r.get("text", "") for r in video.get("title", {}).get("runs", []))
        if not video_id or not title or video_id in videos:
            continue
        duration = _clock_to_sec(video.get("lengthText", {}).get("simpleText", ""))
        videos[video_id] = {
            "title": title, "url": f"https://www.youtube.com/watch?v={video_id}",
            "views": parse_korean_count(video.get("viewCountText", {}).get("simpleText", "")),
            "is_short": False, "duration_sec": duration,
            "published": video.get("publishedTimeText", {}).get("simpleText", ""),
            "channel": "".join(r.get("text", "") for r in video.get("ownerText", {}).get("runs", [])),
        }
    return list(videos.values())


async def _from_search_page(client: httpx.AsyncClient, keyword: str) -> list[dict]:
    resp = await client.get(
        "https://www.youtube.com/results",
        params={"search_query": keyword, "hl": "ko", "gl": "KR"},
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Accept-Language": "ko-KR,ko;q=0.9"},
    )
    resp.raise_for_status()
    return parse_search_page(resp.text)


async def _from_data_api(client: httpx.AsyncClient, keyword: str) -> list[dict]:
    headers = {"x-goog-api-key": settings.youtube_api_key}
    base = "https://www.googleapis.com/youtube/v3"
    search = await client.get(f"{base}/search", headers=headers, params={
        "part": "id", "q": keyword, "type": "video", "regionCode": "KR",
        "relevanceLanguage": "ko", "maxResults": 50,
    })
    search.raise_for_status()
    ids = [item["id"]["videoId"] for item in search.json().get("items", [])]
    if not ids:
        return []
    detail = await client.get(f"{base}/videos", headers=headers, params={
        "part": "snippet,statistics,contentDetails", "id": ",".join(ids),
    })
    detail.raise_for_status()
    videos = []
    for item in detail.json().get("items", []):
        duration = _iso_to_sec(item["contentDetails"].get("duration", ""))
        videos.append({
            "title": item["snippet"]["title"], "url": f"https://www.youtube.com/watch?v={item['id']}",
            "views": int(item["statistics"].get("viewCount", 0)),
            "is_short": 0 < duration <= SHORTS_MAX_SEC, "duration_sec": duration,
            "published": item["snippet"]["publishedAt"][:10], "channel": item["snippet"]["channelTitle"],
        })
    return videos


async def _related_keywords(client: httpx.AsyncClient, keyword: str) -> list[str]:
    try:
        resp = await client.get("https://ac.search.naver.com/nx/ac", params={
            "q": keyword, "st": "100", "r_format": "json", "r_enc": "UTF-8", "q_enc": "UTF-8",
        })
        resp.raise_for_status()
        return [row[0] for group in resp.json().get("items", []) for row in group][:10]
    except (httpx.HTTPError, ValueError, IndexError, TypeError):
        return []


def summarise(videos: list[dict]) -> dict:
    shorts = [v for v in videos if v["is_short"]]
    longs = [v for v in videos if not v["is_short"]]

    hooks = []
    for name, pattern in HOOK_PATTERNS.items():
        hits = [v["views"] for v in videos if re.search(pattern, v["title"], re.I)]
        if hits:
            hooks.append({
                "type": name, "count": len(hits),
                "share": round(len(hits) / len(videos), 2), "median_views": round(statistics.median(hits)),
            })
    hooks.sort(key=lambda h: h["count"], reverse=True)

    tags: dict[str, int] = {}
    for v in videos:
        for tag in set(re.findall(r"#(\w+)", v["title"])):
            tags[tag] = tags.get(tag, 0) + 1

    def median_views(items: list[dict]) -> int:
        return round(statistics.median(v["views"] for v in items)) if items else 0

    return {
        "sample_size": len(videos), "shorts_count": len(shorts), "long_count": len(longs),
        "shorts_median_views": median_views(shorts), "long_median_views": median_views(longs),
        "avg_title_length": round(statistics.mean(len(v["title"]) for v in videos)),
        "hook_types": hooks,
        "title_hashtags": sorted(tags, key=tags.get, reverse=True)[:15],
        "top_videos": sorted(videos, key=lambda v: v["views"], reverse=True)[:10],
    }


async def collect_trends(keyword: str) -> dict:
    cached = _cache.get(keyword)
    if cached and time.time() - cached[0] < CACHE_TTL_SEC:
        return cached[1]

    async with httpx.AsyncClient(timeout=20, follow_redirects=True) as client:
        if settings.youtube_api_key:
            videos, source = await _from_data_api(client, keyword), "YouTube Data API"
        else:
            videos, source = await _from_search_page(client, keyword), "YouTube 검색 결과"
        related = await _related_keywords(client, keyword)

    if not videos:
        raise ValueError("검색 결과가 없습니다")
    result = {
        **summarise(videos), "keyword": keyword, "source": source, "related_keywords": related, "videos": videos,
        "collected_at": datetime.now(timezone.utc).isoformat(),
    }
    _cache[keyword] = (time.time(), result)
    return result
