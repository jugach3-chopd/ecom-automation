"""Short-form video content generator (Shorts/TikTok/Reels)."""

from dataclasses import dataclass, field

HOOK_TEMPLATES = {
    "question": [
        "이거 아직도 모르세요?",
        "{keyword} 고민이세요?",
        "왜 아무도 안 알려주는 걸까요?",
        "{keyword} 이렇게 하면 된다고?",
    ],
    "shock": [
        "{keyword}의 충격적인 진실",
        "이걸 모르면 손해봅니다",
        "{keyword} 하나로 인생이 바뀜",
        "99%가 모르는 {keyword} 꿀팁",
    ],
    "benefit": [
        "{keyword} 하나면 끝!",
        "이것만 알면 {keyword} 마스터",
        "{keyword} 최저가 비법 공개",
        "단 {price}원에 이 퀄리티?",
    ],
    "story": [
        "{keyword} 써보고 충격받음...",
        "직접 써봤습니다. 솔직후기",
        "3개월간 {keyword} 사용 결과",
        "언박싱부터 실사용까지",
    ],
}

SCENE_TEMPLATES = {
    "product_review": [
        {"type": "hook", "duration": 3, "desc": "주의를 끄는 오프닝 텍스트 + 제품 클로즈업"},
        {"type": "unbox", "duration": 5, "desc": "언박싱 / 패키지 오픈 장면"},
        {"type": "feature_1", "duration": 5, "desc": "핵심 기능 1 시연"},
        {"type": "feature_2", "duration": 5, "desc": "핵심 기능 2 시연"},
        {"type": "comparison", "duration": 5, "desc": "기존 제품 대비 비교"},
        {"type": "result", "duration": 4, "desc": "사용 결과 / 만족감"},
        {"type": "cta", "duration": 3, "desc": "구매 링크 안내 + CTA"},
    ],
    "tutorial": [
        {"type": "hook", "duration": 3, "desc": "결과물 먼저 보여주기 (결과 미리보기)"},
        {"type": "step_1", "duration": 5, "desc": "STEP 1 시연"},
        {"type": "step_2", "duration": 5, "desc": "STEP 2 시연"},
        {"type": "step_3", "duration": 5, "desc": "STEP 3 시연"},
        {"type": "before_after", "duration": 5, "desc": "비포/애프터 비교"},
        {"type": "cta", "duration": 3, "desc": "더 많은 팁은 프로필 링크"},
    ],
    "lifestyle": [
        {"type": "hook", "duration": 2, "desc": "감성적 오프닝 (슬로우모션/시네마틱)"},
        {"type": "scene_1", "duration": 5, "desc": "일상 속 사용 장면 1"},
        {"type": "scene_2", "duration": 5, "desc": "일상 속 사용 장면 2"},
        {"type": "detail", "duration": 5, "desc": "제품 디테일 클로즈업"},
        {"type": "mood", "duration": 5, "desc": "분위기 있는 사용 장면"},
        {"type": "cta", "duration": 3, "desc": "소프트 CTA + 태그"},
    ],
    "ugc_style": [
        {"type": "hook", "duration": 3, "desc": "\"이거 대박\" 셀카 리액션"},
        {"type": "show", "duration": 5, "desc": "제품 보여주기 (손에 들고)"},
        {"type": "try", "duration": 8, "desc": "직접 사용해보는 장면"},
        {"type": "reaction", "duration": 4, "desc": "사용 후 솔직한 리액션"},
        {"type": "recommend", "duration": 5, "desc": "추천 포인트 정리"},
        {"type": "cta", "duration": 3, "desc": "\"링크는 프로필에!\""},
    ],
}

PLATFORM_VIDEO_SPECS = {
    "youtube_shorts": {"max_duration": 60, "aspect": "9:16", "resolution": (1080, 1920), "watermark": False},
    "tiktok": {"max_duration": 60, "aspect": "9:16", "resolution": (1080, 1920), "watermark": True},
    "instagram_reels": {"max_duration": 90, "aspect": "9:16", "resolution": (1080, 1920), "watermark": False},
    "facebook_reel": {"max_duration": 60, "aspect": "9:16", "resolution": (1080, 1920), "watermark": False},
}


@dataclass
class VideoContentSpec:
    product_name: str
    keywords: list[str]
    platform: str = "youtube_shorts"
    video_type: str = "product_review"  # product_review, tutorial, lifestyle, ugc_style
    duration_target: int = 30
    hook_type: str = "benefit"
    tone: str = "energetic"  # energetic, calm, professional, fun
    language: str = "ko"


def generate_hook_text(spec: VideoContentSpec) -> str:
    templates = HOOK_TEMPLATES.get(spec.hook_type, HOOK_TEMPLATES["benefit"])
    keyword = spec.keywords[0] if spec.keywords else spec.product_name
    template = templates[hash(spec.product_name) % len(templates)]
    return template.format(keyword=keyword, price="29,900")


def generate_script(spec: VideoContentSpec, analysis_patterns: dict | None = None) -> dict:
    """Generate a full video script with scene breakdown."""
    scenes = SCENE_TEMPLATES.get(spec.video_type, SCENE_TEMPLATES["product_review"])
    platform_spec = PLATFORM_VIDEO_SPECS.get(spec.platform, PLATFORM_VIDEO_SPECS["youtube_shorts"])

    total_dur = sum(s["duration"] for s in scenes)
    scale = spec.duration_target / total_dur if total_dur > 0 else 1

    hook = generate_hook_text(spec)

    scene_overlays = _generate_scene_overlays(spec)

    script_scenes = []
    for scene in scenes:
        scaled_dur = max(2, round(scene["duration"] * scale))
        overlay = hook if scene["type"] == "hook" else scene_overlays.get(scene["type"], "")
        script_scenes.append({
            "type": scene["type"],
            "duration_sec": scaled_dur,
            "description": scene["desc"],
            "text_overlay": overlay,
            "camera": "close-up" if "detail" in scene["type"] or "feature" in scene["type"] else "medium",
            "transition": "cut" if spec.tone == "energetic" else "fade",
        })

    # Apply analysis patterns if available
    if analysis_patterns:
        if analysis_patterns.get("trending_music_rate", 0) > 0.5:
            music = "트렌딩 사운드 사용 권장"
        else:
            music = "브랜드 BGM 또는 로열티프리 음악"
        pacing = analysis_patterns.get("pacing", "fast")
    else:
        music = "트렌딩 사운드 또는 에너지틱 BGM"
        pacing = "fast"

    return {
        "hook_text": hook,
        "scenes": script_scenes,
        "total_duration": sum(s["duration_sec"] for s in script_scenes),
        "platform_spec": platform_spec,
        "music_suggestion": music,
        "pacing": pacing,
        "aspect_ratio": platform_spec["aspect"],
        "resolution": platform_spec["resolution"],
    }


def _generate_scene_overlays(spec: VideoContentSpec) -> dict[str, str]:
    """Generate context-aware text overlays for each scene type."""
    kw1 = spec.keywords[0] if spec.keywords else spec.product_name
    kw2 = spec.keywords[1] if len(spec.keywords) > 1 else ""
    kw3 = spec.keywords[2] if len(spec.keywords) > 2 else ""
    name = spec.product_name

    return {
        "unbox": f"📦 {name} 개봉합니다",
        "feature_1": f"✅ {kw1}" if kw1 else "✅ 핵심 기능",
        "feature_2": f"✅ {kw2}" if kw2 else f"✅ {kw3}" if kw3 else "✅ 추가 기능",
        "comparison": "vs 일반 제품 비교",
        "result": f"결론: {name} 가성비 최고 👍",
        "cta": "링크는 댓글 / 프로필에! 🔗",
        "step_1": "STEP 1",
        "step_2": "STEP 2",
        "step_3": "STEP 3",
        "before_after": "비포 → 애프터",
        "scene_1": f"{name}과 함께하는 일상",
        "scene_2": "이렇게 활용해보세요",
        "detail": f"{name} 디테일 👀",
        "mood": "일상에 특별함을 더하다",
        "show": f"{name} 보여드릴게요!",
        "try": "직접 써봅니다",
        "reaction": "솔직 후기 💬",
        "recommend": "추천 포인트 정리 📝",
    }


def generate_video_caption(spec: VideoContentSpec, analysis_patterns: dict | None = None) -> dict:
    """Generate caption + hashtags for the video."""
    keyword_tags = [f"#{kw.replace(' ', '')}" for kw in spec.keywords[:5]]
    platform_tags = {
        "youtube_shorts": ["#shorts", "#추천", "#꿀팁"],
        "tiktok": ["#틱톡추천", "#fyp", "#추천"],
        "instagram_reels": ["#릴스", "#reels", "#추천"],
    }
    base_tags = platform_tags.get(spec.platform, ["#추천"])

    top_tags = []
    if analysis_patterns and analysis_patterns.get("top_hashtags"):
        top_tags = [f"#{t}" if not t.startswith("#") else t for t in analysis_patterns["top_hashtags"][:10]]

    all_tags = list(dict.fromkeys(keyword_tags + base_tags + top_tags))[:20]

    caption_templates = {
        "energetic": f"🔥 {spec.product_name} 써봤는데 진짜 대박!\n이건 꼭 써봐야 합니다 👀\n\n",
        "calm": f"조용히 추천하는 {spec.product_name} ✨\n직접 써보고 만족한 아이템이에요.\n\n",
        "professional": f"{spec.product_name} 솔직 리뷰\n스펙부터 실사용까지 꼼꼼하게 확인했습니다.\n\n",
        "fun": f"ㅋㅋㅋ {spec.product_name} 이거 실화??\n가격 대비 미쳤다... 🤯\n\n",
    }
    caption = caption_templates.get(spec.tone, caption_templates["energetic"])
    caption += " ".join(all_tags)

    return {
        "caption": caption,
        "hashtags": all_tags,
        "suggested_post_time": "18:00-21:00",
        "suggested_day": "화요일 또는 목요일",
    }


def generate_video_variants(spec: VideoContentSpec, analysis: dict | None = None, count: int = 3) -> list[dict]:
    """Generate multiple video variants for A/B testing."""
    types = [spec.video_type]
    all_types = list(SCENE_TEMPLATES.keys())
    for t in all_types:
        if t != spec.video_type:
            types.append(t)
        if len(types) >= count:
            break

    variants = []
    for i, vtype in enumerate(types[:count]):
        variant_spec = VideoContentSpec(
            product_name=spec.product_name,
            keywords=spec.keywords,
            platform=spec.platform,
            video_type=vtype,
            duration_target=spec.duration_target,
            hook_type=spec.hook_type,
            tone=spec.tone,
            language=spec.language,
        )
        script = generate_script(variant_spec, analysis)
        caption_data = generate_video_caption(variant_spec, analysis)

        variants.append({
            "variant": chr(65 + i),
            "video_type": vtype,
            "script": script,
            "caption": caption_data,
        })

    return variants
