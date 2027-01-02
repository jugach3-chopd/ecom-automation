"""Content analysis & generation API endpoints."""

from fastapi import APIRouter, HTTPException

from app.services.content_analysis import run_full_analysis
from app.services.thumbnail_generator import ThumbnailSpec, generate_thumbnail_variants
from app.services.detail_page_generator import DetailPageRequest, generate_detail_page as build_detail_page
from app.services.ai_copywriter import CopyRequest, generate_copy as write_copy
from app.services.ai_image_gen import generate_product_image, get_provider_status
from app.services.strategy import plan_strategy
from app.services.product_identity import describe_product, detect_category

router = APIRouter(prefix="/content", tags=["content"])


def _product_name(data: dict) -> str:
    name = str(data.get("product_name") or "").strip()
    if not name:
        raise HTTPException(422, "제품명을 입력하세요")
    return name[:100]


def _category(data: dict, name: str) -> str:
    return data.get("category_type") or detect_category(name)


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
    """Thumbnail concepts. `prompt` is empty when the product could not be identified."""
    name = _product_name(data)
    subject, _ = await describe_product(name)
    variants = generate_thumbnail_variants(ThumbnailSpec(
        product_name=name,
        subject=subject,
        platform=data.get("platform", "smartstore"),
        texts=[t for t in data.get("texts", []) if t],
        price=data.get("price", 0),
        original_price=data.get("original_price", 0),
    ))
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
        edit_prompt=str(data.get("edit_prompt") or ""),
        reference=str(data.get("reference") or ""),
    )
    return result


@router.post("/detail-page/generate")
async def generate_detail_page(data: dict):
    """Generate a detail page HTML."""
    name = _product_name(data)
    return build_detail_page(DetailPageRequest(
        product_name=name,
        category_type=_category(data, name),
        specs=data.get("specs", {}),
        usps=data.get("usps", []),
        comparison=data.get("comparison", []),
        certifications=data.get("certifications", []),
        reviews=data.get("reviews", []),
        bundle_items=data.get("bundle_items", []),
        price=data.get("price", 0),
        original_price=data.get("original_price", 0),
        images=data.get("images", []),
        highlights=data.get("highlights", []),
        brand=data.get("brand") or {},
    ), data.get("copy_data", {}))


@router.post("/copy/generate")
async def generate_copy(data: dict):
    """Write the product copy. `copy.page` is the matching copy_data for /detail-page/generate."""
    name = _product_name(data)
    copy = await write_copy(CopyRequest(
        product_name=name,
        platform=data.get("platform", "smartstore"),
        usps=data.get("usps", []),
        specs=data.get("specs", {}),
        price=data.get("price", 0),
        improve=data.get("improve", [])[:5],
        plan=data.get("plan"),
        brand=data.get("brand"),
    ))
    return {"copy": copy, "category": _category(data, name), "has_facts": bool(data.get("usps") or data.get("specs"))}


@router.post("/strategy")
async def make_strategy(data: dict):
    """Real search terms and the selling strategy that the copy, promotion and marketing share."""
    return await plan_strategy(_product_name(data), data.get("usps", []), data.get("specs", {}), data.get("price", 0))
