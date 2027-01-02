"""Find videos that did better than their channel usually does, and say which formula they use.

Only the title, description, length and public numbers are read. The video itself is never downloaded or reused.
"""

import asyncio
import json
import logging
import math
import re
import statistics
import time
from datetime import datetime, timezone

import httpx

from app.services.promo_formats import FORMATS, format_of
from app.services.trend_collector import _walk, collect_trends, parse_korean_count

logger = logging.getLogger(__name__)

CANDIDATES = 12
SHOWN = 6
MIN_CHANNEL_VIDEOS = 5
CACHE_SECONDS = 3 * 3600
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Accept-Language": "ko-KR,ko;q=0.9"}
LOCALE = {"hl": "ko", "gl": "KR"}
_cache: dict[str, tuple[float, dict]] = {}

# Signs that the video sends people to a shop.
SELLING = {
    "구매 링크": r"쿠팡 ?파트너스|link\.coupang|coupa\.ng|smartstore|brand\.naver|구매 ?(?:링크|처|하기)|제품 ?(?:링크|정보)|최저가",
    "쇼핑 태그": r"쇼핑 ?(?:팝업|태그)|설명란|고정 ?댓글|프로필 ?링크",
    "할인 안내": r"할인|쿠폰|공구|공동 ?구매|특가",
}


def _id(url: str) -> str:
    return re.split(r"[/=]", url)[-1]


def _age_days(text: str) -> float:
    """Days since "3개월 전" or "2026-12-01". Unknown counts as a year."""
    if re.fullmatch(r"\d{4}-\d\d-\d\d", text or ""):
        return max(1, (datetime.now(timezone.utc) - datetime.fromisoformat(text).replace(tzinfo=timezone.utc)).days)
    match = re.search(r"(\d+)\s*(분|시간|일|주|개월|년)", text or "")
    unit = {"분": 0, "시간": 1 / 24, "일": 1, "주": 7, "개월": 30, "년": 365}
    return max(1, int(match.group(1)) * unit[match.group(2)]) if match else 365


def pick(videos: list[dict], keyword: str) -> list[dict]:
    """Recent, much watched videos about the product, short ones first."""
    words = [w for w in re.findall(r"[가-힣A-Za-z0-9]+", keyword.lower()) if len(w) > 1]
    core = words[-1] if words else ""
    about = [v for v in videos if core in v["title"].lower().replace(" ", "")] or [v for v in videos if any(w in v["title"].lower() for w in words)]
    found = sorted((v for v in about if v["views"] >= 1000), key=lambda v: v["views"] / _age_days(v["published"]), reverse=True)
    shorts = [v for v in found if v["is_short"]][:CANDIDATES * 2 // 3]
    return (shorts + [v for v in found if v not in shorts])[:CANDIDATES]


def _channel_views(html: str) -> list[int]:
    match = re.search(r"var ytInitialData = (\{.*?\});</script>", html, re.S)
    if not match:
        return []
    data = json.loads(match.group(1))
    found = []
    for kind in ("shortsLockupViewModel", "lockupViewModel", "videoRenderer"):
        for item in _walk(data, kind):
            label = re.search(r"조회수 [\d.,]+\s*(?:억|만|천)?\s*회", json.dumps(item, ensure_ascii=False))
            if label:
                found.append(parse_korean_count(label.group()))
    return [v for v in found if v]


async def _details(client: httpx.AsyncClient, gate: asyncio.Semaphore, video: dict) -> dict:
    async with gate:
        page = (await client.get("https://www.youtube.com/watch", params={"v": _id(video["url"]), **LOCALE})).text
        match = re.search(r"ytInitialPlayerResponse\s*=\s*(\{.+?\});(?:var|</script>)", page, re.S)
        player = json.loads(match.group(1)) if match else {}
        info, more = player.get("videoDetails", {}), player.get("microformat", {}).get("playerMicroformatRenderer", {})
        channel = info.get("channelId", "")
        usual: list[int] = []
        if re.fullmatch(r"[\w-]+", channel):
            tab = "shorts" if video["is_short"] else "videos"
            usual = _channel_views((await client.get(f"https://www.youtube.com/channel/{channel}/{tab}", params=LOCALE)).text)
    views = int(info.get("viewCount") or video["views"])
    about = info.get("shortDescription") or ""
    median = round(statistics.median(usual)) if len(usual) >= MIN_CHANNEL_VIDEOS else 0
    published = (more.get("publishDate") or "")[:10] or video["published"]
    return {
        **video, "views": views, "channel": info.get("author") or video["channel"], "published": published,
        "duration_sec": int(info.get("lengthSeconds") or 0) or video["duration_sec"],
        "likes": int(more.get("likeCount") or 0), "usual_views": median, "multiple": round(views / median, 1) if median else 0,
        "views_per_day": round(views / _age_days(published)),
        "selling": [name for name, pattern in SELLING.items() if re.search(pattern, about, re.I)],
        "chapters": [c.strip()[:40] for c in re.findall(r"^\W{0,3}\d{1,2}:\d\d(?::\d\d)?\W+(.+)$", about, re.M)][:8],
    }


def _maybe_bought(video: dict) -> bool:
    """Views paid for with ads bring few likes, so a huge number of them proves little."""
    return 0 < video["likes"] < video["views"] * 0.005


def score(video: dict) -> float:
    """How much better than usual it did, with a bonus for recent and selling videos."""
    base = math.log2(1 + video["multiple"]) if video["multiple"] else 0.8
    fresh = 1.3 if _age_days(video["published"]) <= 90 else 1.0 if _age_days(video["published"]) <= 365 else 0.6
    return base * fresh * (1.25 if video["selling"] else 1) * (0.5 if _maybe_bought(video) else 1)


def explain(video: dict) -> list[str]:
    """Why it worked, from what can be counted. The reason that belongs to the formula comes first."""
    form = FORMATS[video["format"]]
    out = [form["why"]]
    if video["format"] == "empathy":  # what is left when the title shows no other formula
        out = ["제목에 숫자, 가격, 질문 같은 장치가 없습니다. 첫 장면과 이야기로 붙잡은 영상으로 보여 공감형으로 분류했습니다."]
    if video["multiple"] >= 1.5:
        out.append(f"이 채널은 보통 {video['usual_views']:,}회가 나오는데 이 영상은 {video['multiple']:g}배가 나왔습니다. 구독자가 아닌 사람에게도 퍼졌다는 뜻입니다.")
    elif video["multiple"]:
        out.append(f"이 채널의 평소 조회수({video['usual_views']:,}회)와 비슷합니다. 영상보다 채널의 힘일 수 있습니다.")
    if video["likes"] and video["views"]:
        rate = video["likes"] / video["views"] * 100
        out.append(f"100명 중 {rate:.1f}명이 좋아요를 눌렀습니다." + (" 반응이 좋은 편입니다." if rate >= 2 else " 조회수에 비해 적어서, 광고로 올린 조회수가 섞였을 수 있습니다." if _maybe_bought(video) else ""))
    if video["selling"]:
        out.append(f"설명란에 {', '.join(video['selling'])} 표시가 있어 판매로 이어지게 만든 영상입니다.")
    if video["chapters"]:
        out.append("영상 순서: " + " → ".join(video["chapters"][:5]))
    return out


async def find_viral(keyword: str) -> dict:
    cached = _cache.get(keyword)
    if cached and time.time() - cached[0] < CACHE_SECONDS:
        return cached[1]
    trends = await collect_trends(keyword)
    gate = asyncio.Semaphore(6)
    async with httpx.AsyncClient(timeout=20, follow_redirects=True, headers=HEADERS) as client:
        answers = await asyncio.gather(*(_details(client, gate, v) for v in pick(trends["videos"], keyword)), return_exceptions=True)
    found = [a for a in answers if isinstance(a, dict)]
    if len(found) < len(answers):
        logger.warning("viral: %d of %d videos could not be read", len(answers) - len(found), len(answers))
    for v in found:
        v["format"] = format_of(v["title"])
        v["format_name"] = FORMATS[v["format"]]["name"]
        v["reasons"] = explain(v)
        v["score"] = round(score(v), 2)
    found.sort(key=lambda v: v["score"], reverse=True)
    result = {"videos": found[:SHOWN], "checked": len(found)}
    if found:
        _cache[keyword] = (time.time(), result)
    return result
