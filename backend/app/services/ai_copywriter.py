"""AI copywriting service using Claude API."""

import json
from dataclasses import dataclass


@dataclass
class CopyRequest:
    product_name: str
    category: str
    platform: str
    keywords: list[str]
    target_audience: str = ""
    tone: str = "professional"  # professional, casual, premium, fun
    language: str = "ko"


@dataclass
class GeneratedCopy:
    title: str
    sub_title: str
    description: str
    bullet_points: list[str]
    tags: list[str]
    seo_title: str
    seo_description: str
    cta_text: str


PLATFORM_RULES = {
    "smartstore": {
        "title_max": 100,
        "tag_max": 10,
        "tag_len_max": 20,
        "desc_max": 5000,
        "tips": "네이버 검색 최적화를 위해 주요 키워드를 제목 앞부분에 배치. 가격 대비 가치를 강조.",
    },
    "coupang": {
        "title_max": 100,
        "tag_max": 0,  # coupang uses attributes, not tags
        "tag_len_max": 0,
        "desc_max": 3000,
        "tips": "쿠팡 검색에 잘 노출되도록 제목에 카테고리+브랜드+특징+규격 순서로 작성. 로켓배송 가능 여부 명시.",
    },
    "amazon": {
        "title_max": 200,
        "tag_max": 7,
        "tag_len_max": 50,
        "desc_max": 2000,
        "tips": "Amazon SEO: use backend keywords, include key specs in title. Bullet points are crucial - each should address a unique benefit.",
    },
}

TONE_INSTRUCTIONS = {
    "professional": "전문적이고 신뢰감 있는 톤으로 작성. 데이터나 수치를 활용하여 설득력 있게.",
    "casual": "친근하고 편안한 톤으로 작성. 대화하듯 자연스럽게.",
    "premium": "고급스럽고 세련된 톤으로 작성. 간결하면서도 품격 있게.",
    "fun": "재미있고 활기찬 톤으로 작성. 이모지나 감탄사를 적절히 활용.",
}


def build_copy_prompt(req: CopyRequest) -> str:
    """Build Claude API prompt for product copywriting."""
    rules = PLATFORM_RULES.get(req.platform, PLATFORM_RULES["smartstore"])
    tone = TONE_INSTRUCTIONS.get(req.tone, TONE_INSTRUCTIONS["professional"])

    lang = "한국어" if req.language == "ko" else "English" if req.language == "en" else "日本語"

    prompt = f"""당신은 이커머스 전문 카피라이터입니다. 아래 제품에 대한 판매용 카피를 작성해주세요.

## 제품 정보
- 제품명: {req.product_name}
- 카테고리: {req.category}
- 플랫폼: {req.platform}
- 주요 키워드: {', '.join(req.keywords)}
- 타겟 고객: {req.target_audience or '일반 소비자'}

## 작성 규칙
- 언어: {lang}
- 톤: {tone}
- {rules['tips']}
- 제목은 {rules['title_max']}자 이내
- 태그는 {rules['tag_max']}개 이내 (각 {rules['tag_len_max']}자 이내)
- 상세설명은 {rules['desc_max']}자 이내

## 출력 형식 (JSON)
{{
  "title": "판매 제목 (검색 최적화)",
  "sub_title": "부제목 (핵심 셀링포인트)",
  "description": "상세설명 (HTML 태그 없이)",
  "bullet_points": ["혜택1", "혜택2", "혜택3", "혜택4", "혜택5"],
  "tags": ["태그1", "태그2", ...],
  "seo_title": "SEO 최적화 제목",
  "seo_description": "SEO 메타 설명 (160자 이내)",
  "cta_text": "구매 유도 문구"
}}"""

    return prompt


def parse_copy_response(response_text: str) -> GeneratedCopy:
    """Parse Claude API response into GeneratedCopy."""
    try:
        start = response_text.find("{")
        end = response_text.rfind("}") + 1
        data = json.loads(response_text[start:end])
    except (json.JSONDecodeError, ValueError):
        return GeneratedCopy(
            title="", sub_title="", description="",
            bullet_points=[], tags=[], seo_title="",
            seo_description="", cta_text="",
        )

    return GeneratedCopy(
        title=data.get("title", ""),
        sub_title=data.get("sub_title", ""),
        description=data.get("description", ""),
        bullet_points=data.get("bullet_points", []),
        tags=data.get("tags", []),
        seo_title=data.get("seo_title", ""),
        seo_description=data.get("seo_description", ""),
        cta_text=data.get("cta_text", ""),
    )


def validate_copy(copy: GeneratedCopy, platform: str) -> list[str]:
    """Validate generated copy against platform rules."""
    rules = PLATFORM_RULES.get(platform, PLATFORM_RULES["smartstore"])
    issues = []

    if len(copy.title) > rules["title_max"]:
        issues.append(f"제목이 {rules['title_max']}자를 초과합니다 ({len(copy.title)}자)")
    if rules["tag_max"] and len(copy.tags) > rules["tag_max"]:
        issues.append(f"태그가 {rules['tag_max']}개를 초과합니다 ({len(copy.tags)}개)")
    if rules["tag_len_max"]:
        for tag in copy.tags:
            if len(tag) > rules["tag_len_max"]:
                issues.append(f"태그 '{tag}'이 {rules['tag_len_max']}자를 초과합니다")
    if len(copy.description) > rules["desc_max"]:
        issues.append(f"설명이 {rules['desc_max']}자를 초과합니다")
    if not copy.title:
        issues.append("제목이 비어있습니다")

    return issues
