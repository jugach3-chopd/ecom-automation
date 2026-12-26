"""AI-powered thumbnail generator with SVG product rendering."""

from dataclasses import dataclass, field
from enum import Enum

from app.services.product_renderer import render_product_svg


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
    category_type: str = ""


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


_PRODUCT_NAME_EN: dict[str, dict[str, str]] = {
    "electronics": {
        "default": "wireless bluetooth earbuds",
        "이어폰": "wireless bluetooth earbuds, TWS earphones, charging case",
        "헤드폰": "over-ear headphones, premium wireless headset",
        "스피커": "portable bluetooth speaker, cylindrical design",
        "충전": "fast charging cable and adapter, USB-C",
        "마우스": "ergonomic wireless mouse, sleek design",
        "키보드": "mechanical keyboard, RGB backlit keys",
        "모니터": "ultra-wide curved monitor, thin bezel",
        "태블릿": "tablet device, slim design, digital stylus",
        "카메라": "mirrorless digital camera, lens attached",
        "워치": "smartwatch, round face, sport band",
        "블루투스": "wireless bluetooth earbuds with charging case",
        "필름": "screen protector film, tempered glass, smartphone accessory",
        "보호": "protective case, transparent phone case",
    },
    "fashion": {
        "default": "fashion clothing item on mannequin",
        "셔츠": "men's dress shirt, cotton fabric, folded neatly",
        "바지": "slim fit pants, tailored trousers",
        "원피스": "elegant women's dress, flowing fabric",
        "자켓": "stylish winter jacket, padded down jacket",
        "코트": "long wool coat, classic design",
        "니트": "cozy knit sweater, cable knit pattern",
        "티셔츠": "casual t-shirt, cotton, clean design",
        "신발": "trendy sneakers, modern athletic shoes",
        "가방": "leather handbag, premium quality",
        "모자": "baseball cap, embroidered logo",
    },
    "food": {
        "default": "packaged food product, clean label design",
        "과자": "snack package, colorful crispy chips",
        "라면": "instant noodle package, Korean ramen",
        "커피": "premium coffee beans package, roasted",
        "차": "tea box package, herbal tea bags",
        "과일": "fresh fruit package, organic",
        "견과": "mixed nuts package, healthy snack",
        "프로틴": "protein powder container, fitness supplement",
        "비타민": "vitamin supplement bottle, health pills",
        "건강": "health supplement bottle, natural ingredients",
    },
    "beauty": {
        "default": "skincare product bottle, cosmetic packaging",
        "크림": "moisturizing face cream jar, luxury skincare",
        "세럼": "facial serum dropper bottle, glass packaging",
        "로션": "body lotion pump bottle, smooth texture",
        "스킨": "skin toner bottle, clear liquid",
        "마스크": "sheet mask package, facial treatment",
        "립": "lipstick tube, vibrant color cosmetic",
        "선크림": "sunscreen tube, SPF protection, UV care",
        "샴푸": "shampoo bottle, hair care product",
        "향수": "perfume bottle, elegant glass fragrance",
    },
    "home": {
        "default": "home decor product, modern minimalist design",
        "조명": "modern table lamp, warm ambient light",
        "커튼": "sheer curtain panel, light filtering fabric",
        "쿠션": "decorative throw pillow, textured fabric",
        "매트": "yoga mat rolled up, exercise equipment",
        "식기": "ceramic dinnerware set, plates and bowls",
        "컵": "ceramic coffee mug, minimalist design",
        "화분": "indoor plant pot, succulent planter",
        "디퓨저": "reed diffuser bottle, home fragrance",
        "수납": "storage organizer box, closet system",
    },
}


def _translate_product_for_prompt(product_name: str, category: str) -> str:
    """Convert Korean product name to English prompt description."""
    cat_map = _PRODUCT_NAME_EN.get(category, _PRODUCT_NAME_EN["electronics"])
    text = product_name.lower()
    for kr_key, en_desc in cat_map.items():
        if kr_key == "default":
            continue
        if kr_key in text:
            return en_desc
    return cat_map.get("default", "product")


def build_thumbnail_prompt(spec: ThumbnailSpec, analysis_patterns: dict) -> tuple[str, str]:
    """Build image generation prompt from spec + TOP30 analysis patterns."""
    style_config = STYLE_PROMPTS.get(spec.style, STYLE_PROMPTS[ThumbnailStyle.CLEAN_WHITE])
    cat = _detect_category(spec)

    product_en = _translate_product_for_prompt(spec.product_name, cat)
    base_elements = [style_config["base"]]
    base_elements.append(product_en)

    hint = CATEGORY_PHOTO_HINTS.get(cat, CATEGORY_PHOTO_HINTS["electronics"])
    base_elements.append(hint)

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

        cat = _detect_category(spec)
        product_svg = render_product_svg(cat, spec.product_name, variant=i)

        variants.append({
            "variant": chr(65 + i),  # A, B, C
            "style": style.value,
            "concept": overlay_variants[i]["concept"] if i < len(overlay_variants) else "",
            "prompt": prompt,
            "negative_prompt": negative,
            "text_overlay": overlay,
            "dimensions": PLATFORM_SPECS.get(spec.platform, PLATFORM_SPECS["smartstore"])["size"],
            "product_svg": product_svg,
        })

    return variants


_CATEGORY_THUMBNAIL_COPY = {
    "electronics": {
        "benefit": ["역대급 가성비", "충전 한 번에 3일", "소음 차단 99%", "무선의 자유"],
        "spec": ["48시간 연속사용", "IPX5 방수", "블루투스 5.3", "초경량 설계"],
        "emotion": ["일상이 달라지는 순간", "귀가 행복해지는 시간", "프로가 선택한 이유"],
    },
    "fashion": {
        "benefit": ["입는 순간 달라지는 핏", "세탁 50회 원형 유지", "프리미엄 300수 코튼"],
        "spec": ["XS~3XL 풀사이즈", "26SS 신상", "자체 디자인"],
        "emotion": ["매일 입고 싶은 옷", "센스 있는 선택", "스타일의 완성"],
    },
    "food": {
        "benefit": ["100% 국내산 원재료", "무방부제·무첨가", "3분 간편조리"],
        "spec": ["HACCP 인증", "1인분 300g+", "급속냉동 신선"],
        "emotion": ["집밥 그 맛 그대로", "온 가족이 반한 맛", "매주 재주문하는 이유"],
    },
    "beauty": {
        "benefit": ["EWG 그린등급 100%", "72시간 보습 지속", "피부과 테스트 완료"],
        "spec": ["대용량 100ml", "비건 프렌들리", "민감성 OK"],
        "emotion": ["피부가 먼저 반응하는", "매일 아침이 기대되는", "자신감을 채우다"],
    },
    "home": {
        "benefit": ["놓는 것만으로 분위기 UP", "5년 이상 변색 없는", "간편 세척 OK"],
        "spec": ["프리미엄 원목", "KC 안전인증", "5분 간편 조립"],
        "emotion": ["공간의 격을 올리다", "살림이 편해지는 순간", "센스 있는 집들이 선물"],
    },
}


def _detect_category(spec: ThumbnailSpec) -> str:
    if spec.category_type and spec.category_type in _CATEGORY_THUMBNAIL_COPY:
        return spec.category_type
    text = (spec.product_name + " " + " ".join(spec.keywords)).lower()
    hints = {
        "electronics": ["이어폰", "헤드폰", "스피커", "충전", "블루투스", "케이블", "마우스", "키보드", "모니터", "태블릿", "laptop", "폰", "phone", "earphone", "earbuds", "charger", "usb", "배터리", "워치", "카메라"],
        "fashion": ["셔츠", "바지", "원피스", "자켓", "코트", "니트", "티셔츠", "청바지", "스커트", "가방", "신발", "모자", "가디건", "블라우스", "후드", "맨투맨", "양말"],
        "food": ["음식", "식품", "과자", "라면", "김치", "고기", "반찬", "간식", "차", "커피", "rice", "noodle", "유기농", "토마토", "주스", "과일", "채소", "견과", "꿀", "잼", "소스", "오일", "건강", "비타민", "프로틴", "쌀", "빵", "우유", "요거트", "치즈"],
        "beauty": ["화장", "스킨", "로션", "크림", "세럼", "마스크", "립", "파운데이션", "선크림", "클렌징", "토너", "에센스", "샴푸", "바디", "향수"],
        "home": ["수납", "선반", "조명", "커튼", "쿠션", "매트", "식기", "컵", "인테리어", "가구", "침구", "이불", "베개", "화분", "디퓨저"],
    }
    for cat, keywords in hints.items():
        if any(k in text for k in keywords):
            return cat
    return "electronics"


def _generate_overlay_variants(spec: ThumbnailSpec) -> list[dict]:
    """Generate differentiated text overlay concepts for A/B/C testing."""
    cat = _detect_category(spec)
    copies = _CATEGORY_THUMBNAIL_COPY.get(cat, _CATEGORY_THUMBNAIL_COPY["electronics"])

    return [
        {
            "concept": "혜택 강조형",
            "text": copies["benefit"][0],
            "badge": "BEST",
            "palette": ["#FFFFFF", "#1A1A1A", "#FF6B35"],
        },
        {
            "concept": "스펙 강조형",
            "text": copies["spec"][0],
            "badge": "NEW",
            "palette": ["#FFFFFF", "#333333", "#3B82F6"],
        },
        {
            "concept": "감성 강조형",
            "text": copies["emotion"][0],
            "badge": "HOT",
            "palette": ["#FFF8F0", "#2D2D2D", "#E94560"],
        },
    ]
