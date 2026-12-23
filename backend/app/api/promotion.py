"""Promotional content analysis & generation API endpoints."""

from fastapi import APIRouter

from app.services.promo_analysis import run_promo_analysis
from app.services.video_generator import VideoContentSpec, generate_video_variants
from app.services.image_generator import ImageContentSpec, generate_image_variants

router = APIRouter(prefix="/promotion", tags=["promotion"])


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


@router.post("/video/generate")
async def generate_videos(data: dict):
    """Generate short-form video scripts + scene breakdowns."""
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
    variants = generate_video_variants(spec, data.get("analysis_patterns"), count=data.get("count", 3))
    return {"variants": variants}


@router.post("/image/generate")
async def generate_images(data: dict):
    """Generate social media image content (carousel/single)."""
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
    variants = generate_image_variants(spec, data.get("analysis_patterns"), count=data.get("count", 3))
    return {"variants": variants}
