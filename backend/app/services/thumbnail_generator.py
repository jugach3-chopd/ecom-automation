"""AI-powered thumbnail generator using Claude Vision + Stable Diffusion."""

from dataclasses import dataclass, field
from enum import Enum


class ThumbnailStyle(str, Enum):
    CLEAN_WHITE = "clean_white"       # 깨끗한 흰배경 + 텍스트
    LIFESTYLE = "lifestyle"            # 사용 장면 배경
    GRADIENT = "gradient"              # 그라데이션 배경
    COMPARISON = "comparison"          # 비포/애프터
    INFOGRAPHIC = "infographic"        # 정보 중심


@dataclass
class ThumbnailSpec:
    product_name: str
    keywords: list[str]
    style: ThumbnailStyle = ThumbnailStyle.CLEAN_WHITE
    platform: str = "smartstore"
    text_overlay: str = ""
    badge_text: str = ""
    dimensions: tuple[int, int] = (800, 800)
    color_palette: list[str] = field(default_factory=lambda: ["#FFFFFF", "#333333", "#FF6B35"])


PLATFORM_SPECS = {
    "smartstore": {"size": (800, 800), "ratio": "1:1", "max_text_ratio": 0.3},
    "coupang": {"size": (500, 500), "ratio": "1:1", "max_text_ratio": 0.25},
    "amazon": {"size": (1000, 1000), "ratio": "1:1", "max_text_ratio": 0.0},  # Amazon: no text on main image
    "11st": {"size": (640, 640), "ratio": "1:1", "max_text_ratio": 0.3},
}


def build_thumbnail_prompt(spec: ThumbnailSpec, analysis_patterns: dict) -> str:
    """Build Stable Diffusion prompt from spec + TOP30 analysis patterns."""
    platform_rule = PLATFORM_SPECS.get(spec.platform, PLATFORM_SPECS["smartstore"])

    base_elements = []

    if spec.style == ThumbnailStyle.CLEAN_WHITE:
        base_elements.append("product photo, clean white background, studio lighting, high resolution")
    elif spec.style == ThumbnailStyle.LIFESTYLE:
        base_elements.append("lifestyle product photography, natural setting, warm lighting, editorial style")
    elif spec.style == ThumbnailStyle.GRADIENT:
        base_elements.append("product on gradient background, modern, minimalist design")
    elif spec.style == ThumbnailStyle.COMPARISON:
        base_elements.append("before and after comparison, split layout, clear difference")
    elif spec.style == ThumbnailStyle.INFOGRAPHIC:
        base_elements.append("infographic style, clean layout, data visualization, icons")

    base_elements.append(spec.product_name)

    if spec.keywords:
        base_elements.append(", ".join(spec.keywords[:5]))

    # Apply patterns from analysis
    comp = analysis_patterns.get("composition", "center")
    if comp == "flat-lay":
        base_elements.append("flat lay composition, top-down view")
    elif comp == "lifestyle":
        base_elements.append("lifestyle composition, in-use scene")

    prompt = ", ".join(base_elements)
    negative = "blurry, low quality, text, watermark, logo, oversaturated, distorted"

    return prompt, negative


def build_text_overlay_config(spec: ThumbnailSpec, analysis_patterns: dict) -> dict | None:
    """Build text overlay config (applied after image generation)."""
    platform_rule = PLATFORM_SPECS.get(spec.platform, PLATFORM_SPECS["smartstore"])

    if platform_rule["max_text_ratio"] == 0:
        return None

    config = {
        "enabled": bool(spec.text_overlay or spec.badge_text),
        "max_ratio": platform_rule["max_text_ratio"],
        "elements": [],
    }

    if spec.text_overlay:
        config["elements"].append({
            "type": "main_text",
            "text": spec.text_overlay,
            "position": "center",
            "font_size": 48,
            "font_weight": "bold",
            "color": spec.color_palette[1] if len(spec.color_palette) > 1 else "#333333",
            "stroke": True,
            "stroke_color": "#FFFFFF",
        })

    if spec.badge_text:
        config["elements"].append({
            "type": "badge",
            "text": spec.badge_text,
            "position": "top-left",
            "bg_color": spec.color_palette[2] if len(spec.color_palette) > 2 else "#FF6B35",
            "text_color": "#FFFFFF",
            "font_size": 24,
            "shape": "rounded_rect",
        })

    return config


def generate_thumbnail_variants(spec: ThumbnailSpec, analysis: dict, count: int = 3) -> list[dict]:
    """Generate multiple thumbnail variants for A/B testing."""
    variants = []

    styles_to_try = [spec.style]
    if analysis.get("top_bg_type") and ThumbnailStyle(analysis["top_bg_type"]) != spec.style:
        styles_to_try.append(ThumbnailStyle(analysis["top_bg_type"]))
    if len(styles_to_try) < count:
        for s in ThumbnailStyle:
            if s not in styles_to_try:
                styles_to_try.append(s)
            if len(styles_to_try) >= count:
                break

    for i, style in enumerate(styles_to_try[:count]):
        variant_spec = ThumbnailSpec(
            product_name=spec.product_name,
            keywords=spec.keywords,
            style=style,
            platform=spec.platform,
            text_overlay=spec.text_overlay,
            badge_text=spec.badge_text,
            dimensions=spec.dimensions,
            color_palette=spec.color_palette,
        )
        prompt, negative = build_thumbnail_prompt(variant_spec, analysis)
        overlay = build_text_overlay_config(variant_spec, analysis)

        variants.append({
            "variant": chr(65 + i),  # A, B, C
            "style": style.value,
            "prompt": prompt,
            "negative_prompt": negative,
            "text_overlay": overlay,
            "dimensions": PLATFORM_SPECS.get(spec.platform, PLATFORM_SPECS["smartstore"])["size"],
        })

    return variants
