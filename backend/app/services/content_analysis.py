"""TOP30 content analysis engine: extract patterns from best-selling products."""

from dataclasses import dataclass, field


@dataclass
class ThumbnailPattern:
    has_text_overlay: bool = False
    text_ratio: float = 0  # 0~1 portion of image covered by text
    has_badge: bool = False  # discount, ranking, free shipping
    has_model: bool = False  # human model in image
    bg_type: str = "white"  # white, lifestyle, gradient, solid-color
    composition: str = "center"  # center, lifestyle, flat-lay, comparison, before-after
    dominant_colors: list[str] = field(default_factory=list)


@dataclass
class DetailPagePattern:
    section_order: list[str] = field(default_factory=list)
    total_sections: int = 0
    image_count: int = 0
    text_ratio: float = 0
    has_gif: bool = False
    has_video: bool = False
    estimated_scroll_depth_px: int = 0
    optimal_length_range: tuple[int, int] = (3000, 8000)  # px


@dataclass
class CopyPattern:
    title_structure: str = ""  # e.g. "[브랜드] 핵심키워드 | 부가설명"
    keyword_density: float = 0
    emotion_type: str = ""  # urgency, trust, benefit, curiosity
    cta_type: str = ""  # direct, soft, scarcity
    top_keywords: list[str] = field(default_factory=list)


@dataclass
class ContentAnalysisResult:
    thumbnail: ThumbnailPattern
    detail_page: DetailPagePattern
    copy: CopyPattern
    top_patterns: dict  # aggregated from TOP30
    recommended_template: str


SECTION_TYPES = [
    "hero",           # 메인 히어로 이미지
    "usp_3",          # 핵심 USP 3가지
    "spec",           # 상세 스펙 테이블
    "scenario",       # 사용 시나리오 이미지
    "comparison",     # 경쟁 제품 비교
    "review_highlight",  # 리뷰 하이라이트
    "certification",  # 인증/수상 배지
    "bundle",         # 번들/세트 구성
    "qa",             # 자주 묻는 질문
    "cta",            # 구매 유도
]


def analyze_thumbnail_patterns(thumbnails: list[dict]) -> ThumbnailPattern:
    """Aggregate thumbnail patterns from TOP30 products."""
    if not thumbnails:
        return ThumbnailPattern()

    n = len(thumbnails)
    text_count = sum(1 for t in thumbnails if t.get("has_text"))
    badge_count = sum(1 for t in thumbnails if t.get("has_badge"))
    model_count = sum(1 for t in thumbnails if t.get("has_model"))
    avg_text_ratio = sum(t.get("text_ratio", 0) for t in thumbnails) / n

    compositions = {}
    for t in thumbnails:
        c = t.get("composition", "center")
        compositions[c] = compositions.get(c, 0) + 1
    best_comp = max(compositions, key=compositions.get) if compositions else "center"

    bg_types = {}
    for t in thumbnails:
        b = t.get("bg_type", "white")
        bg_types[b] = bg_types.get(b, 0) + 1
    best_bg = max(bg_types, key=bg_types.get) if bg_types else "white"

    return ThumbnailPattern(
        has_text_overlay=text_count / n > 0.5,
        text_ratio=round(avg_text_ratio, 2),
        has_badge=badge_count / n > 0.4,
        has_model=model_count / n > 0.3,
        bg_type=best_bg,
        composition=best_comp,
    )


def analyze_detail_page_patterns(pages: list[dict]) -> DetailPagePattern:
    """Aggregate detail page patterns from TOP30 products."""
    if not pages:
        return DetailPagePattern()

    n = len(pages)
    section_freq: dict[str, int] = {}
    for p in pages:
        for s in p.get("sections", []):
            section_freq[s] = section_freq.get(s, 0) + 1

    # Sections present in >50% of TOP30
    common_sections = [s for s, c in sorted(section_freq.items(), key=lambda x: -x[1]) if c / n > 0.5]

    avg_images = sum(p.get("image_count", 0) for p in pages) / n
    avg_text = sum(p.get("text_ratio", 0) for p in pages) / n
    avg_scroll = sum(p.get("scroll_depth", 0) for p in pages) / n
    gif_rate = sum(1 for p in pages if p.get("has_gif")) / n
    video_rate = sum(1 for p in pages if p.get("has_video")) / n

    return DetailPagePattern(
        section_order=common_sections,
        total_sections=len(common_sections),
        image_count=round(avg_images),
        text_ratio=round(avg_text, 2),
        has_gif=gif_rate > 0.3,
        has_video=video_rate > 0.2,
        estimated_scroll_depth_px=round(avg_scroll),
    )


def analyze_copy_patterns(copies: list[dict]) -> CopyPattern:
    """Analyze title/description patterns from TOP30."""
    if not copies:
        return CopyPattern()

    # Count title structures
    structures: dict[str, int] = {}
    emotions: dict[str, int] = {}
    ctas: dict[str, int] = {}
    all_keywords: dict[str, int] = {}

    for c in copies:
        s = c.get("title_structure", "")
        if s:
            structures[s] = structures.get(s, 0) + 1
        e = c.get("emotion_type", "")
        if e:
            emotions[e] = emotions.get(e, 0) + 1
        ct = c.get("cta_type", "")
        if ct:
            ctas[ct] = ctas.get(ct, 0) + 1
        for kw in c.get("keywords", []):
            all_keywords[kw] = all_keywords.get(kw, 0) + 1

    best_structure = max(structures, key=structures.get) if structures else ""
    best_emotion = max(emotions, key=emotions.get) if emotions else ""
    best_cta = max(ctas, key=ctas.get) if ctas else ""
    top_kw = sorted(all_keywords, key=all_keywords.get, reverse=True)[:20]

    avg_density = sum(c.get("keyword_density", 0) for c in copies) / len(copies)

    return CopyPattern(
        title_structure=best_structure,
        keyword_density=round(avg_density, 3),
        emotion_type=best_emotion,
        cta_type=best_cta,
        top_keywords=top_kw,
    )


def run_full_analysis(
    thumbnails: list[dict],
    detail_pages: list[dict],
    copies: list[dict],
    category_type: str = "general",
) -> ContentAnalysisResult:
    """Run full content analysis on TOP30 data."""
    thumb = analyze_thumbnail_patterns(thumbnails)
    detail = analyze_detail_page_patterns(detail_pages)
    copy = analyze_copy_patterns(copies)

    # Determine best template based on patterns
    if detail.has_video and detail.image_count > 15:
        template = "premium_rich_media"
    elif detail.total_sections >= 7:
        template = "comprehensive_long"
    elif thumb.has_model:
        template = "lifestyle_focused"
    else:
        template = "standard_clean"

    return ContentAnalysisResult(
        thumbnail=thumb,
        detail_page=detail,
        copy=copy,
        top_patterns={
            "thumbnail_text_overlay_rate": thumb.has_text_overlay,
            "avg_detail_images": detail.image_count,
            "common_sections": detail.section_order,
            "top_title_structure": copy.title_structure,
            "top_emotion": copy.emotion_type,
            "top_keywords": copy.top_keywords[:10],
        },
        recommended_template=template,
    )
