"""TOP100 promotional content analysis engine."""

from dataclasses import dataclass, field


@dataclass
class VideoPattern:
    avg_duration_sec: int = 30
    optimal_duration_range: tuple[int, int] = (15, 45)
    top_hook_type: str = "benefit"  # question, shock, benefit, story
    hook_text_rate: float = 0  # % that use text in first 3s
    cta_rate: float = 0
    cta_position: str = "end"
    avg_transitions: int = 5
    avg_scenes: int = 4
    pacing: str = "fast"
    trending_music_rate: float = 0


@dataclass
class ImagePattern:
    avg_image_count: int = 1
    text_overlay_rate: float = 0
    top_color_tone: str = "warm"
    top_filter_style: str = "natural"
    carousel_optimal_count: int = 5


@dataclass
class CaptionPattern:
    avg_length: int = 150
    avg_hashtags: int = 10
    top_hashtags: list[str] = field(default_factory=list)
    emoji_rate: float = 0.8
    top_tone: str = "casual"
    optimal_length_range: tuple[int, int] = (100, 300)


@dataclass
class EngagementInsight:
    avg_engagement_rate: float = 0
    avg_views: int = 0
    viral_threshold_views: int = 0
    best_post_times: list[str] = field(default_factory=list)
    best_post_days: list[str] = field(default_factory=list)
    top_creator_follower_range: tuple[int, int] = (10000, 100000)


@dataclass
class PromoAnalysisResult:
    video: VideoPattern
    image: ImagePattern
    caption: CaptionPattern
    engagement: EngagementInsight
    platform_specific: dict


def analyze_video_patterns(videos: list[dict]) -> VideoPattern:
    if not videos:
        return VideoPattern()
    n = len(videos)

    avg_dur = sum(v.get("duration_sec", 30) for v in videos) / n
    durations = sorted(v.get("duration_sec", 30) for v in videos)
    p25, p75 = durations[n // 4], durations[3 * n // 4]

    hooks: dict[str, int] = {}
    cta_positions: dict[str, int] = {}
    pacings: dict[str, int] = {}
    for v in videos:
        h = v.get("hook_type", "")
        if h:
            hooks[h] = hooks.get(h, 0) + 1
        cp = v.get("cta_position", "")
        if cp:
            cta_positions[cp] = cta_positions.get(cp, 0) + 1
        p = v.get("pacing", "")
        if p:
            pacings[p] = pacings.get(p, 0) + 1

    return VideoPattern(
        avg_duration_sec=round(avg_dur),
        optimal_duration_range=(p25, p75),
        top_hook_type=max(hooks, key=hooks.get) if hooks else "benefit",
        hook_text_rate=sum(1 for v in videos if v.get("has_hook_text")) / n,
        cta_rate=sum(1 for v in videos if v.get("has_cta")) / n,
        cta_position=max(cta_positions, key=cta_positions.get) if cta_positions else "end",
        avg_transitions=round(sum(v.get("transition_count", 0) for v in videos) / n),
        avg_scenes=round(sum(v.get("scene_count", 0) for v in videos) / n),
        pacing=max(pacings, key=pacings.get) if pacings else "fast",
        trending_music_rate=sum(1 for v in videos if v.get("music_trending")) / n,
    )


def analyze_image_patterns(images: list[dict]) -> ImagePattern:
    if not images:
        return ImagePattern()
    n = len(images)

    tones: dict[str, int] = {}
    filters: dict[str, int] = {}
    for img in images:
        t = img.get("color_tone", "")
        if t:
            tones[t] = tones.get(t, 0) + 1
        f = img.get("filter_style", "")
        if f:
            filters[f] = filters.get(f, 0) + 1

    carousel_counts = [img.get("image_count", 1) for img in images if img.get("image_count", 1) > 1]

    return ImagePattern(
        avg_image_count=round(sum(img.get("image_count", 1) for img in images) / n),
        text_overlay_rate=sum(1 for img in images if img.get("has_text_overlay")) / n,
        top_color_tone=max(tones, key=tones.get) if tones else "warm",
        top_filter_style=max(filters, key=filters.get) if filters else "natural",
        carousel_optimal_count=round(sum(carousel_counts) / len(carousel_counts)) if carousel_counts else 5,
    )


def analyze_caption_patterns(posts: list[dict]) -> CaptionPattern:
    if not posts:
        return CaptionPattern()
    n = len(posts)

    all_tags: dict[str, int] = {}
    tones: dict[str, int] = {}
    for p in posts:
        for tag in p.get("top_hashtags", []):
            all_tags[tag] = all_tags.get(tag, 0) + 1
        t = p.get("caption_tone", "")
        if t:
            tones[t] = tones.get(t, 0) + 1

    lengths = sorted(p.get("caption_length", 0) for p in posts)
    p25, p75 = lengths[n // 4], lengths[3 * n // 4]

    return CaptionPattern(
        avg_length=round(sum(p.get("caption_length", 0) for p in posts) / n),
        avg_hashtags=round(sum(p.get("hashtag_count", 0) for p in posts) / n),
        top_hashtags=sorted(all_tags, key=all_tags.get, reverse=True)[:30],
        emoji_rate=sum(1 for p in posts if p.get("has_emoji")) / n,
        top_tone=max(tones, key=tones.get) if tones else "casual",
        optimal_length_range=(p25, p75),
    )


def analyze_engagement(posts: list[dict]) -> EngagementInsight:
    if not posts:
        return EngagementInsight()
    n = len(posts)

    rates = [p.get("engagement_rate", 0) for p in posts]
    views = [p.get("views", 0) for p in posts]
    viral_threshold = sorted(views, reverse=True)[max(n // 10, 1) - 1] if views else 0

    followers = [p.get("creator_followers", 0) for p in posts if p.get("creator_followers", 0) > 0]
    fmin = min(followers) if followers else 10000
    fmax = max(followers) if followers else 100000

    return EngagementInsight(
        avg_engagement_rate=round(sum(rates) / n, 3),
        avg_views=round(sum(views) / n),
        viral_threshold_views=viral_threshold,
        best_post_times=["18:00-21:00", "12:00-13:00", "08:00-09:00"],
        best_post_days=["화", "목", "일"],
        top_creator_follower_range=(fmin, fmax),
    )


PLATFORM_BEST_PRACTICES = {
    "youtube_shorts": {
        "optimal_duration": "30-45초",
        "aspect_ratio": "9:16",
        "resolution": "1080x1920",
        "hook_window": "첫 3초가 핵심",
        "cta": "댓글/구독 유도",
        "posting_frequency": "주 3-5회",
    },
    "tiktok": {
        "optimal_duration": "15-30초",
        "aspect_ratio": "9:16",
        "resolution": "1080x1920",
        "hook_window": "첫 1-2초",
        "cta": "팔로우/듀엣 유도",
        "posting_frequency": "매일 1-3회",
        "trend_cycle": "트렌드 사운드 활용 필수",
    },
    "instagram_reels": {
        "optimal_duration": "15-30초",
        "aspect_ratio": "9:16",
        "resolution": "1080x1920",
        "hook_window": "첫 3초",
        "cta": "저장/공유 유도",
        "posting_frequency": "주 4-7회",
    },
    "instagram_post": {
        "optimal_images": "캐러셀 5-7장",
        "aspect_ratio": "1:1 또는 4:5",
        "resolution": "1080x1080 또는 1080x1350",
        "caption_length": "150-300자",
        "hashtags": "15-20개 (관련성 높은 것)",
    },
    "facebook_post": {
        "optimal_format": "단일 이미지 또는 동영상",
        "aspect_ratio": "1:1 또는 16:9",
        "caption_length": "100-200자",
        "posting_time": "오전 9-11시, 오후 1-3시",
    },
}


def run_promo_analysis(
    videos: list[dict],
    images: list[dict],
    posts: list[dict],
    platform: str = "instagram_reels",
) -> PromoAnalysisResult:
    video = analyze_video_patterns(videos)
    image = analyze_image_patterns(images)
    caption = analyze_caption_patterns(posts)
    engagement = analyze_engagement(posts)

    return PromoAnalysisResult(
        video=video,
        image=image,
        caption=caption,
        engagement=engagement,
        platform_specific=PLATFORM_BEST_PRACTICES.get(platform, {}),
    )
