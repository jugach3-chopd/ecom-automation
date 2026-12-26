"""Social media image content generator (Instagram/Facebook posts, carousels, stories)."""

from dataclasses import dataclass, field

PLATFORM_IMAGE_SPECS = {
    "instagram_post": {"sizes": [(1080, 1080), (1080, 1350)], "max_images": 10, "format": "carousel/single"},
    "instagram_story": {"sizes": [(1080, 1920)], "max_images": 1, "format": "story"},
    "facebook_post": {"sizes": [(1200, 630), (1080, 1080)], "max_images": 10, "format": "single/carousel"},
}

CAROUSEL_TEMPLATES = {
    "product_showcase": {
        "name": "제품 쇼케이스",
        "slides": [
            {"type": "cover", "desc": "제품명 + 핵심 혜택 한줄"},
            {"type": "problem", "desc": "고객의 고민/문제 제시"},
            {"type": "solution", "desc": "제품이 해결하는 방법"},
            {"type": "feature_1", "desc": "핵심 기능 1 + 비주얼"},
            {"type": "feature_2", "desc": "핵심 기능 2 + 비주얼"},
            {"type": "social_proof", "desc": "리뷰/수상/인증 배지"},
            {"type": "cta", "desc": "가격 + 구매 유도"},
        ],
    },
    "before_after": {
        "name": "비포/애프터",
        "slides": [
            {"type": "cover", "desc": "\"이런 변화, 가능합니다\" + 제품"},
            {"type": "before", "desc": "사용 전 상태"},
            {"type": "process", "desc": "사용 과정"},
            {"type": "after", "desc": "사용 후 결과"},
            {"type": "cta", "desc": "지금 시작하기"},
        ],
    },
    "tips_listicle": {
        "name": "팁 리스트",
        "slides": [
            {"type": "cover", "desc": "\"알아두면 좋은 N가지 팁\""},
            {"type": "tip_1", "desc": "사용 목적부터 정하기"},
            {"type": "tip_2", "desc": "상세 스펙 비교하기"},
            {"type": "tip_3", "desc": "실제 구매 후기 확인하기"},
            {"type": "tip_4", "desc": "교환·반품 조건 확인하기"},
            {"type": "bonus", "desc": "지금 상세페이지에서 확인하세요"},
            {"type": "cta", "desc": "저장하고 나중에 보기"},
        ],
    },
    "testimonial": {
        "name": "고객 후기",
        "slides": [
            {"type": "cover", "desc": "\"실제 고객님들의 솔직 후기\""},
            {"type": "review_1", "desc": "후기 1 + 별점"},
            {"type": "review_2", "desc": "후기 2 + 별점"},
            {"type": "review_3", "desc": "후기 3 + 별점"},
            {"type": "stats", "desc": "만족도 통계 (인포그래픽)"},
            {"type": "cta", "desc": "나도 경험해보기"},
        ],
    },
}

COLOR_PALETTES = {
    "warm": ["#FF6B35", "#F7C59F", "#EFEFD0", "#004E89", "#1A659E"],
    "cool": ["#3B82F6", "#93C5FD", "#F0F9FF", "#1E40AF", "#60A5FA"],
    "minimal": ["#333333", "#666666", "#F5F5F5", "#FFFFFF", "#000000"],
    "vibrant": ["#FF006E", "#FB5607", "#FFBE0B", "#3A86FF", "#8338EC"],
    "natural": ["#606C38", "#283618", "#FEFAE0", "#DDA15E", "#BC6C25"],
    "luxury": ["#1A1A2E", "#16213E", "#0F3460", "#E94560", "#F5F5F5"],
}


@dataclass
class ImageContentSpec:
    product_name: str
    keywords: list[str]
    platform: str = "instagram_post"
    template: str = "product_showcase"
    color_palette: str = "warm"
    tone: str = "casual"
    language: str = "ko"
    brand_name: str = ""
    price: int = 0
    reviews: list[dict] = field(default_factory=list)
    usps: list[str] = field(default_factory=list)


def generate_slide_prompts(spec: ImageContentSpec) -> list[dict]:
    """Generate image generation prompts for each carousel slide."""
    template = CAROUSEL_TEMPLATES.get(spec.template, CAROUSEL_TEMPLATES["product_showcase"])
    palette = COLOR_PALETTES.get(spec.color_palette, COLOR_PALETTES["warm"])
    platform_spec = PLATFORM_IMAGE_SPECS.get(spec.platform, PLATFORM_IMAGE_SPECS["instagram_post"])

    size = platform_spec["sizes"][0]
    slides = []

    for i, slide in enumerate(template["slides"]):
        prompt_parts = []

        kw1 = spec.keywords[0] if spec.keywords else ""
        kw2 = spec.keywords[1] if len(spec.keywords) > 1 else ""
        usp1_kr = spec.usps[0] if spec.usps else "핵심 기능"
        usp2_kr = spec.usps[1] if len(spec.usps) > 1 else "추가 기능"

        if slide["type"] == "cover":
            prompt_parts.append(f"premium social media post design, {spec.product_name}, clean minimalist layout, bold Korean typography, hero product shot, {palette[0]} accent color, professional product photography")
            text = f"{spec.product_name}\n{usp1_kr}"
        elif slide["type"] == "problem":
            prompt_parts.append("empathetic illustration, person thinking with question marks, soft muted tones, clean minimal background, modern flat design style")
            text = "이런 고민 없으셨나요? 🤔"
        elif slide["type"] == "solution":
            prompt_parts.append(f"happy satisfied person with {spec.product_name}, bright cheerful atmosphere, celebration moment, vibrant colors, positive energy")
            text = f"{spec.product_name}으로\n해결했습니다! ✅"
        elif "feature" in slide["type"]:
            idx = int(slide["type"].split("_")[1]) - 1
            usp = spec.usps[idx] if idx < len(spec.usps) else "핵심 기능"
            kw = spec.keywords[idx] if idx < len(spec.keywords) else usp
            prompt_parts.append(f"product macro photography, {spec.product_name}, showing {kw}, clean white background, studio lighting, detail focus shot")
            text = f"✅ {usp}"
        elif slide["type"] == "social_proof":
            prompt_parts.append("elegant review card design, 5 gold stars in a row, trust badge icons, clean white background, modern card UI, testimonial layout")
            text = "구매 전 확인하세요\n상세페이지에서 실제 후기를 볼 수 있어요"
        elif slide["type"] == "cta":
            prompt_parts.append(f"bold call to action design, {spec.product_name}, eye-catching price tag, {palette[0]} gradient background, urgency design elements, modern sale banner")
            text = f"지금 바로 →\n{spec.price:,}원" if spec.price else "지금 바로 확인하기 →"
        elif "review" in slide["type"]:
            idx = int(slide["type"].split("_")[1]) - 1
            review = spec.reviews[idx] if idx < len(spec.reviews) else {"text": "만족합니다"}
            prompt_parts.append("elegant customer review card, minimalist design, gold star rating, quotation marks, clean typography, premium feel")
            text = f'"{review.get("text", "")}" ⭐⭐⭐⭐⭐'
        elif "tip" in slide["type"]:
            prompt_parts.append("informational tip card, lightbulb icon, clean modern design, numbered list visual, educational layout")
            text = slide["desc"]
        else:
            prompt_parts.append(f"professional social media slide, {spec.product_name}, modern clean design, branded color palette")
            text = slide["desc"]

        slides.append({
            "slide_number": i + 1,
            "slide_type": slide["type"],
            "image_prompt": ", ".join(prompt_parts),
            "negative_prompt": "blurry, low quality, watermark, text error, distorted",
            "text_overlay": text,
            "text_position": "center" if slide["type"] in ["cover", "cta"] else "bottom",
            "font_size": 48 if slide["type"] in ["cover", "cta"] else 32,
            "color_primary": palette[0],
            "color_secondary": palette[1],
            "color_bg": palette[2],
            "size": size,
        })

    return slides


def generate_caption_for_post(spec: ImageContentSpec, analysis: dict | None = None) -> dict:
    """Generate caption + hashtags for image posts."""
    keyword_tags = [f"#{kw.replace(' ', '')}" for kw in spec.keywords[:5]]

    platform_tags = {
        "instagram_post": ["#인스타그램", "#추천아이템", "#일상"],
        "instagram_story": ["#스토리"],
        "facebook_post": [],
    }
    base_tags = platform_tags.get(spec.platform, [])

    top_tags = []
    if analysis and analysis.get("top_hashtags"):
        top_tags = [f"#{t}" if not t.startswith("#") else t for t in analysis["top_hashtags"][:10]]

    all_tags = list(dict.fromkeys(keyword_tags + base_tags + top_tags))[:20]

    tone_captions = {
        "casual": f"요즘 빠져있는 {spec.product_name} 💕\n써보면 알게 되는 갓성비 아이템이에요!\n",
        "professional": f"{spec.product_name} 상세 리뷰\n핵심 포인트만 정리했습니다.\n",
        "fun": f"{spec.product_name} 이거 진짜 미쳤다 ㅋㅋ\n안 사면 후회할 듯 🤪\n",
        "premium": f"{spec.product_name}\n일상에 특별함을 더하는 선택.\n",
    }

    caption = tone_captions.get(spec.tone, tone_captions["casual"])
    if spec.usps:
        caption += "\n" + "\n".join(f"✅ {usp}" for usp in spec.usps[:3])
    caption += "\n\n" + " ".join(all_tags)

    return {
        "caption": caption,
        "hashtags": all_tags,
        "suggested_post_time": "11:00-13:00 또는 19:00-21:00",
    }


def generate_image_variants(spec: ImageContentSpec, analysis: dict | None = None, count: int = 3) -> list[dict]:
    """Generate multiple image content variants."""
    templates = [spec.template]
    for t in CAROUSEL_TEMPLATES:
        if t != spec.template:
            templates.append(t)
        if len(templates) >= count:
            break

    variants = []
    for i, tmpl in enumerate(templates[:count]):
        variant_spec = ImageContentSpec(
            product_name=spec.product_name,
            keywords=spec.keywords,
            platform=spec.platform,
            template=tmpl,
            color_palette=spec.color_palette,
            tone=spec.tone,
            language=spec.language,
            brand_name=spec.brand_name,
            price=spec.price,
            reviews=spec.reviews,
            usps=spec.usps,
        )
        slides = generate_slide_prompts(variant_spec)
        caption_data = generate_caption_for_post(variant_spec, analysis)

        variants.append({
            "variant": chr(65 + i),
            "template": tmpl,
            "template_name": CAROUSEL_TEMPLATES[tmpl]["name"],
            "slides": slides,
            "caption": caption_data,
            "slide_count": len(slides),
        })

    return variants
