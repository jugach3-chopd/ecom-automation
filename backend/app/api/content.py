"""Content analysis & generation API endpoints."""

from fastapi import APIRouter

from app.services.content_analysis import run_full_analysis
from app.services.thumbnail_generator import ThumbnailSpec, ThumbnailStyle, generate_thumbnail_variants
from app.services.detail_page_generator import DetailPageRequest, get_section_order, generate_detail_page_html
from app.services.ai_copywriter import CopyRequest, build_copy_prompt, validate_copy, parse_copy_response, GeneratedCopy, generate_fallback_copy, generate_copy as ai_generate_copy
from app.services.ai_image_gen import generate_thumbnail_images, generate_product_image, get_provider_status

router = APIRouter(prefix="/content", tags=["content"])


@router.post("/analyze")
async def analyze_top30(data: dict):
    """Analyze TOP30 content patterns for a category."""
    result = run_full_analysis(
        thumbnails=data.get("thumbnails", []),
        detail_pages=data.get("detail_pages", []),
        copies=data.get("copies", []),
        category_type=data.get("category_type", "general"),
    )
    return {
        "thumbnail_pattern": {
            "text_overlay": result.thumbnail.has_text_overlay,
            "text_ratio": result.thumbnail.text_ratio,
            "has_badge": result.thumbnail.has_badge,
            "has_model": result.thumbnail.has_model,
            "bg_type": result.thumbnail.bg_type,
            "composition": result.thumbnail.composition,
        },
        "detail_page_pattern": {
            "section_order": result.detail_page.section_order,
            "total_sections": result.detail_page.total_sections,
            "image_count": result.detail_page.image_count,
            "text_ratio": result.detail_page.text_ratio,
            "has_gif": result.detail_page.has_gif,
            "has_video": result.detail_page.has_video,
        },
        "copy_pattern": {
            "title_structure": result.copy.title_structure,
            "emotion_type": result.copy.emotion_type,
            "cta_type": result.copy.cta_type,
            "top_keywords": result.copy.top_keywords,
        },
        "recommended_template": result.recommended_template,
    }


@router.post("/thumbnail/generate")
async def generate_thumbnails(data: dict):
    """Generate thumbnail variants for A/B testing."""
    competitor = data.get("competitor")
    badge = data.get("badge_text", "")
    text_overlay = data.get("text_overlay", "")
    if competitor and competitor.get("weaknesses"):
        if not badge:
            badge = "경쟁사 대비 UP"
        if not text_overlay:
            text_overlay = competitor["weaknesses"][0].replace("X ", "").split("—")[0].strip() if competitor["weaknesses"] else ""
    spec = ThumbnailSpec(
        product_name=data["product_name"],
        keywords=data.get("keywords", []),
        style=ThumbnailStyle(data.get("style", "clean_white")),
        platform=data.get("platform", "smartstore"),
        text_overlay=text_overlay,
        badge_text=badge,
        category_type=data.get("category_type", ""),
    )
    analysis = data.get("analysis_patterns", {})
    variants = generate_thumbnail_variants(spec, analysis, count=data.get("count", 3))
    return {"variants": variants, "providers": get_provider_status()}


@router.post("/image/generate")
async def generate_single_image(data: dict):
    """Generate a single AI product image. Called per-thumbnail asynchronously."""
    result = await generate_product_image(
        prompt=data.get("prompt", ""),
        negative_prompt=data.get("negative_prompt", ""),
        width=data.get("width", 800),
        height=data.get("height", 800),
        category=data.get("category", "electronics"),
        product_name=data.get("product_name", ""),
        variant=data.get("variant", 0),
    )
    return result


@router.post("/detail-page/generate")
async def generate_detail_page(data: dict):
    """Generate a detail page HTML."""
    req = DetailPageRequest(
        product_name=data["product_name"],
        category_type=data.get("category_type", "general"),
        platform=data.get("platform", "smartstore"),
        brand=data.get("brand", ""),
        keywords=data.get("keywords", []),
        specs=data.get("specs", {}),
        usps=data.get("usps", []),
        reviews=data.get("reviews", []),
        price=data.get("price", 0),
        original_price=data.get("original_price", 0),
        images=data.get("images", []),
    )
    sections = get_section_order(req.category_type, data.get("analysis_sections"))
    copy_data = data.get("copy_data", {})
    html = generate_detail_page_html(req, sections, copy_data)
    return {"html": html, "sections": sections}


@router.post("/copy/generate")
async def generate_copy(data: dict):
    """Generate product copy (returns prompt for Claude API call)."""
    competitor = data.get("competitor")
    extra_keywords = list(data.get("keywords", []))
    if competitor and competitor.get("weaknesses"):
        for w in competitor["weaknesses"][:3]:
            clean = w.replace("X ", "").replace("✗ ", "").split("—")[0].strip()
            if clean and clean not in extra_keywords:
                extra_keywords.append(clean)
    req = CopyRequest(
        product_name=data["product_name"],
        category=data.get("category", ""),
        platform=data.get("platform", "smartstore"),
        keywords=extra_keywords,
        target_audience=data.get("target_audience", ""),
        tone=data.get("tone", "professional"),
        language=data.get("language", "ko"),
    )
    prompt = build_copy_prompt(req)

    # If copy_response is provided (from client-side Claude call), parse and validate
    if "copy_response" in data:
        copy = parse_copy_response(data["copy_response"])
        issues = validate_copy(copy, req.platform)
        return {
            "copy": {
                "title": copy.title,
                "sub_title": copy.sub_title,
                "description": copy.description,
                "bullet_points": copy.bullet_points,
                "tags": copy.tags,
                "seo_title": copy.seo_title,
                "seo_description": copy.seo_description,
                "cta_text": copy.cta_text,
            },
            "issues": issues,
        }

    copy_result = await ai_generate_copy(req)
    return {"prompt": prompt, "platform_rules": data.get("platform", "smartstore"), "copy": copy_result}
