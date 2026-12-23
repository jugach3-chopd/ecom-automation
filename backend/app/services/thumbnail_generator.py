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


STYLE_PROMPTS = {
    ThumbnailStyle.CLEAN_WHITE: {
        "base": "professional product photography, pure white seamless background, soft studio diffused lighting, 85mm lens, f/2.8 aperture, slight shadow underneath, centered composition, ultra sharp focus, 8K resolution",
        "negative": "blurry, low quality, text, watermark, logo, oversaturated, distorted, noisy background, harsh shadows, amateur lighting",
    },
    ThumbnailStyle.LIFESTYLE: {
        "base": "lifestyle product photography, natural ambient lighting, shallow depth of field, bokeh background, warm color temperature, candid in-use scene, editorial magazine quality, 50mm lens",
        "negative": "blurry, low quality, text, watermark, logo, oversaturated, distorted, studio lighting, white background, artificial",
    },
    ThumbnailStyle.GRADIENT: {
        "base": "product floating on smooth gradient background, minimalist modern design, subtle rim lighting, clean geometric composition, premium feel, 3D rendering quality",
        "negative": "blurry, low quality, text, watermark, logo, oversaturated, distorted, noisy, busy background",
    },
    ThumbnailStyle.COMPARISON: {
        "base": "split-screen product comparison, left side muted tones, right side vibrant, clean divider line, before and after concept, studio lighting both sides",
        "negative": "blurry, low quality, text, watermark, logo, oversaturated, distorted, inconsistent lighting",
    },
    ThumbnailStyle.INFOGRAPHIC: {
        "base": "infographic product layout, flat design icons, clean grid composition, data callouts, modern sans-serif typography zones, organized visual hierarchy",
        "negative": "blurry, low quality, watermark, oversaturated, distorted, cluttered, messy layout, 3D render",
    },
}

CATEGORY_PHOTO_HINTS = {
    "electronics": "close-up product shot, technical precision, metallic reflections, LED indicator glow",
    "fashion": "fabric texture detail, natural drape, model wearing, fashion editorial",
    "food": "overhead food photography, fresh ingredients, steam, appetizing presentation, food styling",
    "beauty": "cosmetics flat lay, soft pink tones, dewy texture, luxury packaging",
    "home": "interior scene, cozy atmosphere, lifestyle setting, natural wood tones",
}


def build_thumbnail_prompt(spec: ThumbnailSpec, analysis_patterns: dict) -> tuple[str, str]:
    """Build Stable Diffusion prompt from spec + TOP30 analysis patterns."""
    style_config = STYLE_PROMPTS.get(spec.style, STYLE_PROMPTS[ThumbnailStyle.CLEAN_WHITE])

    base_elements = [style_config["base"]]
    base_elements.append(spec.product_name)

    # Category-specific photography direction
    for cat, hint in CATEGORY_PHOTO_HINTS.items():
        if cat in spec.product_name.lower() or cat in " ".join(spec.keywords).lower():
            base_elements.append(hint)
            break
    else:
        base_elements.append(CATEGORY_PHOTO_HINTS.get("electronics", ""))

    if spec.keywords:
        base_elements.append(", ".join(spec.keywords[:3]))

    comp = analysis_patterns.get("composition", "center")
    if comp == "flat-lay":
        base_elements.append("flat lay composition, top-down view, 90-degree angle")
    elif comp == "lifestyle":
        base_elements.append("lifestyle composition, in-use scene, human interaction")

    prompt = ", ".join(base_elements)
    negative = style_config["negative"]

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

    overlay_variants = _generate_overlay_variants(spec)

    for i, style in enumerate(styles_to_try[:count]):
        variant_spec = ThumbnailSpec(
            product_name=spec.product_name,
            keywords=spec.keywords,
            style=style,
            platform=spec.platform,
            text_overlay=overlay_variants[i]["text"] if i < len(overlay_variants) else spec.text_overlay,
            badge_text=overlay_variants[i]["badge"] if i < len(overlay_variants) else spec.badge_text,
            dimensions=spec.dimensions,
            color_palette=overlay_variants[i].get("palette", spec.color_palette),
        )
        prompt, negative = build_thumbnail_prompt(variant_spec, analysis)
        overlay = build_text_overlay_config(variant_spec, analysis)

        variants.append({
            "variant": chr(65 + i),  # A, B, C
            "style": style.value,
            "concept": overlay_variants[i]["concept"] if i < len(overlay_variants) else "",
            "prompt": prompt,
            "negative_prompt": negative,
            "text_overlay": overlay,
            "dimensions": PLATFORM_SPECS.get(spec.platform, PLATFORM_SPECS["smartstore"])["size"],
        })

    return variants


def _generate_overlay_variants(spec: ThumbnailSpec) -> list[dict]:
    """Generate differentiated text overlay concepts for A/B/C testing."""
    kw = spec.keywords[0] if spec.keywords else spec.product_name
    kw2 = spec.keywords[1] if len(spec.keywords) > 1 else ""
    kw3 = spec.keywords[2] if len(spec.keywords) > 2 else ""

    return [
        {
            "concept": "혜택 강조형",
            "text": f"{kw} 지원" if kw else spec.text_overlay,
            "badge": "BEST",
            "palette": ["#FFFFFF", "#1A1A1A", "#FF6B35"],
        },
        {
            "concept": "스펙 강조형",
            "text": f"{kw2 or kw} · {kw3 or '초특가'}" if kw else spec.text_overlay,
            "badge": "NEW",
            "palette": ["#FFFFFF", "#333333", "#3B82F6"],
        },
        {
            "concept": "감성 강조형",
            "text": f"당신을 위한 {spec.product_name.split()[0]}" if spec.product_name else spec.text_overlay,
            "badge": "HOT",
            "palette": ["#FFF8F0", "#2D2D2D", "#E94560"],
        },
    ]
