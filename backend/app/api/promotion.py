"""Promotional content analysis & generation API endpoints."""

import logging

import httpx
from fastapi import APIRouter, HTTPException

from app.services.image_generator import ImageContentSpec
from app.services.promo_analysis import PLATFORM_BEST_PRACTICES, run_promo_analysis
from app.services.promo_writer import VARIANT_COUNT, write_carousel, write_video
from app.services.trend_collector import collect_trends
from app.services.video_generator import VideoContentSpec

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/promotion", tags=["promotion"])


def _variant_index(data: dict) -> int:
    index = data.get("variant_index", 0)
    if index not in range(VARIANT_COUNT):
        raise HTTPException(422, "variant_index 범위 오류")
    return index


@router.post("/analyze")
async def analyze_top100(data: dict):
    """Analyze TOP100 promotional content patterns."""
    result = run_promo_analysis(
        videos=data.get("videos", []),
        images=data.get("images", []),
        posts=data.get("posts", []),
        platform=data.get("platform", "instagram_reels"),
    )
    return {
        "video_pattern": {
            "avg_duration_sec": result.video.avg_duration_sec,
            "optimal_duration": result.video.optimal_duration_range,
            "top_hook_type": result.video.top_hook_type,
            "hook_text_rate": round(result.video.hook_text_rate, 2),
            "cta_rate": round(result.video.cta_rate, 2),
            "pacing": result.video.pacing,
            "trending_music_rate": round(result.video.trending_music_rate, 2),
        },
        "image_pattern": {
            "avg_image_count": result.image.avg_image_count,
            "text_overlay_rate": round(result.image.text_overlay_rate, 2),
            "top_color_tone": result.image.top_color_tone,
            "carousel_optimal_count": result.image.carousel_optimal_count,
        },
        "caption_pattern": {
            "avg_length": result.caption.avg_length,
            "avg_hashtags": result.caption.avg_hashtags,
            "top_hashtags": result.caption.top_hashtags[:15],
            "emoji_rate": round(result.caption.emoji_rate, 2),
            "top_tone": result.caption.top_tone,
        },
        "engagement": {
            "avg_engagement_rate": result.engagement.avg_engagement_rate,
            "avg_views": result.engagement.avg_views,
            "viral_threshold": result.engagement.viral_threshold_views,
            "best_post_times": result.engagement.best_post_times,
            "best_post_days": result.engagement.best_post_days,
        },
        "platform_tips": result.platform_specific,
    }


@router.post("/trends")
async def get_trends(data: dict):
    """Collect live YouTube results for a keyword."""
    keyword = data.get("keyword", "").strip()
    if not keyword:
        raise HTTPException(422, "키워드를 입력하세요")
    try:
        trends = await collect_trends(keyword)
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("trend collection failed: %s", type(exc).__name__)
        raise HTTPException(502, "유튜브 트렌드 수집에 실패했습니다") from exc
    return {**trends, "platform_tips": PLATFORM_BEST_PRACTICES.get(data.get("platform", ""), {})}


@router.post("/video/generate")
async def generate_videos(data: dict):
    """Write one short-form video script variant."""
    spec = VideoContentSpec(
        product_name=data["product_name"],
        keywords=data.get("keywords", []),
        platform=data.get("platform", "youtube_shorts"),
        video_type=data.get("video_type", "product_review"),
        duration_target=data.get("duration_target", 30),
        hook_type=data.get("hook_type", "benefit"),
        tone=data.get("tone", "energetic"),
        language=data.get("language", "ko"),
    )
    return await write_video(
        spec, usps=data.get("usps", []), price=data.get("price", 0),
        titles=data.get("trend_titles", []), index=_variant_index(data),
    )


@router.post("/image/generate")
async def generate_images(data: dict):
    """Write one image carousel variant."""
    spec = ImageContentSpec(
        product_name=data["product_name"],
        keywords=data.get("keywords", []),
        platform=data.get("platform", "instagram_post"),
        template=data.get("template", "product_showcase"),
        color_palette=data.get("color_palette", "warm"),
        tone=data.get("tone", "casual"),
        language=data.get("language", "ko"),
        brand_name=data.get("brand_name", ""),
        price=data.get("price", 0),
        reviews=data.get("reviews", []),
        usps=data.get("usps", []),
    )
    return await write_carousel(spec, titles=data.get("trend_titles", []), index=_variant_index(data))
