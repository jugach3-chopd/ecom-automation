"""AI copywriting service using Claude API."""

import json
import httpx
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


FALLBACK_COPY_TEMPLATES = {
    "electronics": {
        "title_tpl": "[{keyword}] {name} | 최신형 고성능 {keyword} 추천",
        "sub_title": "가격 대비 최고의 성능, 지금 바로 경험하세요",
        "desc_tpl": "{name}은 {keywords_str}을 지원하는 프리미엄 제품입니다.\n\n✅ 핵심 포인트\n- {keywords_joined}\n- 뛰어난 내구성과 세련된 디자인\n- 간편한 사용법, 누구나 쉽게\n\n📦 구성품\n본품 + 충전 케이블 + 사용 설명서\n\n🛡️ 안심 구매\n정품 보증 / 7일 이내 교환·반품 가능\n빠른 배송으로 주문 후 1~2일 내 수령",
        "bullets": [
            "{keyword} 지원으로 최상의 성능",
            "프리미엄 소재로 뛰어난 내구성",
            "간편한 조작, 직관적 인터페이스",
            "가성비 최고, 가격 대비 압도적 품질",
            "안심 1년 무상 AS 보증",
        ],
        "cta": "지금 주문하면 무료배송! 🚀",
    },
    "fashion": {
        "title_tpl": "[{keyword}] {name} | 트렌디 감성 데일리룩",
        "sub_title": "입는 순간 느껴지는 프리미엄 퀄리티",
        "desc_tpl": "{name}은 {keywords_str} 스타일의 아이템입니다.\n\n✨ 포인트\n- 시즌 트렌드 반영 디자인\n- 프리미엄 원단 사용\n- 편안한 핏감\n\n📏 사이즈 가이드\n상세 사이즈표 참고 / 정사이즈 추천\n\n🛡️ 안심 구매\n수령 후 7일 이내 교환·반품 가능",
        "bullets": [
            "시즌 트렌드를 반영한 세련된 디자인",
            "프리미엄 원단으로 편안한 착용감",
            "다양한 코디에 활용 가능한 만능 아이템",
            "세탁 후에도 변형 없는 내구성",
            "빠른 배송, 꼼꼼한 포장",
        ],
        "cta": "지금 구매하고 스타일 업! ✨",
    },
}


def generate_fallback_copy(req: CopyRequest) -> dict:
    """Generate demo copy without AI API, using template + product info."""
    tpl = FALLBACK_COPY_TEMPLATES.get(req.category, FALLBACK_COPY_TEMPLATES.get("electronics"))
    keyword = req.keywords[0] if req.keywords else req.product_name.split()[0]
    keywords_str = ", ".join(req.keywords[:3]) if req.keywords else req.product_name
    keywords_joined = "\n- ".join(req.keywords) if req.keywords else req.product_name

    title = tpl["title_tpl"].format(keyword=keyword, name=req.product_name)
    desc = tpl["desc_tpl"].format(
        name=req.product_name,
        keywords_str=keywords_str,
        keywords_joined=keywords_joined,
    )
    bullets = [b.format(keyword=keyword) for b in tpl["bullets"]]
    tags = [kw.replace(" ", "") for kw in req.keywords[:7]]
    tags.extend(["추천", "인기상품", "가성비"])
    tags = list(dict.fromkeys(tags))[:10]

    return {
        "title": title[:100],
        "sub_title": tpl["sub_title"],
        "description": desc[:5000],
        "bullet_points": bullets,
        "tags": tags,
        "seo_title": f"{req.product_name} - {keyword} 추천 | 최저가",
        "seo_description": f"{req.product_name} {keywords_str} 지원. 가격 대비 최고의 성능. 무료배송, 7일 이내 교환·반품.",
        "cta_text": tpl["cta"],
    }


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


async def generate_copy_with_ai(req: CopyRequest) -> dict | None:
    """Call Claude API to generate product copy. Returns None if unavailable."""
    from app.core.config import settings
    if not settings.anthropic_api_key:
        return None

    prompt = build_copy_prompt(req)
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": settings.anthropic_api_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": "claude-sonnet-4-20250514",
                    "max_tokens": 2000,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                text = data["content"][0]["text"]
                parsed = parse_copy_response(text)
                return {
                    "title": parsed.title,
                    "sub_title": parsed.sub_title,
                    "description": parsed.description,
                    "bullet_points": parsed.bullet_points,
                    "tags": parsed.tags,
                    "seo_title": parsed.seo_title,
                    "seo_description": parsed.seo_description,
                    "cta_text": parsed.cta_text,
                    "source": "ai",
                }
    except Exception:
        pass
    return None


async def generate_copy(req: CopyRequest) -> dict:
    """Generate copy: try AI first, fall back to templates."""
    ai_result = await generate_copy_with_ai(req)
    if ai_result:
        return ai_result
    result = generate_fallback_copy(req)
    result["source"] = "template"
    return result
