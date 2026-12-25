"""AI copywriting service using Claude API — competition-grade quality."""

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
    tone: str = "professional"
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
        "tag_max": 0,
        "tag_len_max": 0,
        "desc_max": 3000,
        "tips": "쿠팡 검색에 잘 노출되도록 제목에 카테고리+브랜드+특징+규격 순서로 작성.",
    },
    "amazon": {
        "title_max": 200,
        "tag_max": 7,
        "tag_len_max": 50,
        "desc_max": 2000,
        "tips": "Amazon SEO: use backend keywords, include key specs in title.",
    },
}

TONE_INSTRUCTIONS = {
    "professional": "전문적이고 신뢰감 있는 톤으로 작성. 데이터나 수치를 활용하여 설득력 있게.",
    "casual": "친근하고 편안한 톤으로 작성. 대화하듯 자연스럽게.",
    "premium": "고급스럽고 세련된 톤으로 작성. 간결하면서도 품격 있게.",
    "fun": "재미있고 활기찬 톤으로 작성. 이모지나 감탄사를 적절히 활용.",
}


def build_copy_prompt(req: CopyRequest) -> str:
    rules = PLATFORM_RULES.get(req.platform, PLATFORM_RULES["smartstore"])
    tone = TONE_INSTRUCTIONS.get(req.tone, TONE_INSTRUCTIONS["professional"])
    lang = "한국어" if req.language == "ko" else "English" if req.language == "en" else "日本語"

    prompt = f"""당신은 네이버 스마트스토어, 쿠팡에서 월 매출 1억 이상을 만드는 탑셀러들의 카피를 분석하고 작성하는 전문 카피라이터입니다.

## 제품 정보
- 제품명: {req.product_name}
- 카테고리: {req.category}
- 플랫폼: {req.platform}
- 주요 키워드: {', '.join(req.keywords)}
- 타겟 고객: {req.target_audience or '일반 소비자'}

## 작성 원칙 (탑셀러 카피 공식)
1. 제목: 검색 키워드를 자연스럽게 포함하되, 클릭을 유도하는 차별점 1개를 반드시 넣을 것
   - 나쁜 예: "블루투스 이어폰 무선 이어폰" (키워드 나열)
   - 좋은 예: "블루투스 이어폰 48시간 재생 IPX7 방수 | 통화 노이즈캔슬링"
2. 부제목: 고객이 "이거다!" 하고 느낄 핵심 혜택 1문장
3. 상세 설명: 아래 구조로 작성
   - 첫 줄: 고객의 불편함/니즈를 콕 집는 질문이나 공감 문장
   - 솔루션 제시: 이 제품이 그 문제를 어떻게 해결하는지 구체적으로
   - 스펙/성능을 숫자로 증명 (예: "48시간 연속 재생", "IPX7 등급 방수")
   - 사용 시나리오 3가지 (출근길, 운동, 취침 등 구체적 상황)
   - 구성품 & 보증 안내
   - 구매 후기 요약 (별 5개 포인트)
4. 셀링포인트: 경쟁사와 차별화되는 구체적 수치나 기능을 포함
5. 태그: 검색량 높은 연관 키워드 위주, 브랜드명+제품 특성 조합

## 규칙
- 언어: {lang}
- 톤: {tone}
- {rules['tips']}
- 제목은 {rules['title_max']}자 이내
- 태그는 {rules['tag_max']}개 이내 (각 {rules['tag_len_max']}자 이내)
- 상세설명은 {rules['desc_max']}자 이내

## 출력 형식 (JSON만 출력, 다른 텍스트 없이)
{{
  "title": "판매 제목",
  "sub_title": "부제목",
  "description": "상세설명",
  "bullet_points": ["셀링포인트1", "셀링포인트2", "셀링포인트3", "셀링포인트4", "셀링포인트5"],
  "tags": ["태그1", "태그2", ...],
  "seo_title": "SEO 최적화 제목",
  "seo_description": "SEO 메타 설명 (160자 이내)",
  "cta_text": "구매 유도 문구"
}}"""

    return prompt


# --- Category-specific intelligence for high-quality fallback ---

_CATEGORY_SPECS = {
    "electronics": {
        "selling_angles": ["성능", "배터리", "호환성", "내구성", "편의성"],
        "pain_points": [
            "충전이 금방 닳아서 하루도 못 쓰는 제품에 지치셨나요?",
            "연결이 자꾸 끊기는 저가 제품, 이제 그만!",
            "소리가 작고 통화 품질이 떨어지는 제품은 이제 안녕",
        ],
        "scenarios": [
            "🎧 출퇴근길 — 지하철 소음 속에서도 선명한 음질",
            "🏃 운동 중 — 땀에 젖어도 끄떡없는 방수 성능",
            "💤 취침 전 — 소형 경량 설계로 편안한 착용감",
            "💻 업무 중 — 노이즈캔슬링으로 집중력 UP",
        ],
        "trust_signals": ["정품 보증서 동봉", "1년 무상 AS", "7일 이내 무조건 교환·반품"],
        "review_highlights": [
            "★★★★★ '가격 대비 음질이 이 정도면 진짜 대박' — 김** (실구매자)",
            "★★★★★ '배터리가 진짜 오래가요, 이틀에 한 번 충전' — 이** (실구매자)",
            "★★★★☆ '통화 품질이 좋아서 업무용으로도 쓰고 있어요' — 박** (실구매자)",
        ],
    },
    "fashion": {
        "selling_angles": ["소재", "핏감", "디자인", "계절감", "코디 활용"],
        "pain_points": [
            "온라인 쇼핑에서 사이즈 실패, 한두 번이 아니시죠?",
            "세탁 몇 번에 늘어나고 보풀 나는 옷, 이제 그만!",
            "예쁜 건 불편하고, 편한 건 촌스럽고... 둘 다 잡고 싶으시죠?",
        ],
        "scenarios": [
            "👔 출근 — 깔끔한 핏으로 비즈니스 캐주얼 완성",
            "☕ 주말 — 편안하면서도 세련된 데일리룩",
            "📸 모임 — SNS 인생샷이 나오는 감성 스타일링",
            "✈️ 여행 — 가볍고 구김 없는 트래블 아이템",
        ],
        "trust_signals": ["자체 제작 원단", "정밀 봉제 마감", "착불 교환·반품 가능"],
        "review_highlights": [
            "★★★★★ '핏이 정말 예뻐요, 색감도 사진 그대로!' — 김** (163cm/52kg)",
            "★★★★★ '세탁 10번 넘게 했는데 처음 그대로에요' — 이** (실구매자)",
            "★★★★☆ '사이즈 딱 맞아요, 같은 브랜드 다른 것도 주문함' — 박** (실구매자)",
        ],
    },
    "food": {
        "selling_angles": ["원재료", "맛", "건강", "간편성", "양"],
        "pain_points": [
            "첨가물 범벅인 간편식, 가족에게 먹이기 불안하셨죠?",
            "맛은 좋은데 양이 적어서 아쉬웠던 경험, 있으시죠?",
            "건강하게 먹고 싶은데 요리할 시간이 없을 때",
        ],
        "scenarios": [
            "🍽️ 아침 — 바쁜 출근 전 3분 만에 든든한 한 끼",
            "🏠 저녁 — 퇴근 후 간편하게 즐기는 집밥 퀄리티",
            "🎁 선물 — 받는 분이 감동할 프리미엄 패키지",
            "🏕️ 캠핑 — 야외에서도 간편하게 즐기는 맛",
        ],
        "trust_signals": ["HACCP 인증", "국내산 원재료 100%", "무방부제·무색소"],
        "review_highlights": [
            "★★★★★ '진짜 집밥 맛이에요, 아이도 잘 먹어요' — 김** (실구매자)",
            "★★★★★ '양이 넉넉해서 가성비 최고!' — 이** (3회 재구매)",
            "★★★★☆ '선물로 보냈더니 너무 좋아하세요' — 박** (실구매자)",
        ],
    },
    "beauty": {
        "selling_angles": ["성분", "효과", "피부 타입", "지속력", "텍스처"],
        "pain_points": [
            "피부가 예민해서 아무거나 못 바르시는 분들을 위해",
            "화장이 오후만 되면 무너지는 고민, 이제 끝!",
            "비싼 제품 써도 효과를 못 느끼셨다면",
        ],
        "scenarios": [
            "🌅 아침 — 세안 후 원스텝으로 완성하는 촉촉 피부",
            "💄 외출 — 하루 종일 무너지지 않는 베이스",
            "🌙 저녁 — 자는 동안 피부 재생을 돕는 나이트케어",
            "💧 환절기 — 건조·자극 없이 견디는 보습 솔루션",
        ],
        "trust_signals": ["피부 자극 테스트 완료", "EWG 그린 등급 성분", "식약처 기능성 인증"],
        "review_highlights": [
            "★★★★★ '예민한 피부인데 자극 없이 잘 맞아요' — 김** (건성/민감성)",
            "★★★★★ '발림성이 좋고 흡수가 빨라요' — 이** (3통째 사용 중)",
            "★★★★☆ '다음 날 아침 피부가 확 달라요' — 박** (실구매자)",
        ],
    },
    "home": {
        "selling_angles": ["소재", "크기", "인테리어 조화", "관리 편의성", "내구성"],
        "pain_points": [
            "싸구려 티 나는 인테리어 소품에 질리셨나요?",
            "공간은 좁은데 수납이 안 돼서 답답하셨죠?",
            "세척하기 어려운 주방용품, 이제 간편하게!",
        ],
        "scenarios": [
            "🏠 거실 — 공간의 분위기를 한 단계 업그레이드",
            "🍳 주방 — 요리와 정리가 동시에 되는 스마트 아이템",
            "🛋️ 침실 — 편안한 휴식을 위한 감성 소품",
            "🎁 집들이 — 센스 있는 집들이 선물로 딱!",
        ],
        "trust_signals": ["안전 인증 완료", "프리미엄 원자재", "친환경 소재"],
        "review_highlights": [
            "★★★★★ '인테리어 효과 대박! 분위기가 확 달라져요' — 김** (실구매자)",
            "★★★★★ '견고하고 세척도 편해서 매일 쓰고 있어요' — 이** (실구매자)",
            "★★★★☆ '집들이 선물로 줬더니 너무 좋아해요' — 박** (실구매자)",
        ],
    },
}


def _get_category_data(category: str) -> dict:
    return _CATEGORY_SPECS.get(category, _CATEGORY_SPECS["electronics"])


def generate_fallback_copy(req: CopyRequest) -> dict:
    """Generate competition-grade copy without AI API."""
    cat = _get_category_data(req.category)
    name = req.product_name
    kw = req.keywords[0] if req.keywords else name.split()[0]
    kw2 = req.keywords[1] if len(req.keywords) > 1 else ""
    kw3 = req.keywords[2] if len(req.keywords) > 2 else ""
    kw_str = " ".join(req.keywords[:3]) if req.keywords else name

    # Title: keyword-first for search, with differentiator
    angle = cat["selling_angles"][0]
    if req.platform == "smartstore":
        title = f"{name} {kw2} {kw3} | {angle} 최강 추천".strip().replace("  ", " ")
    elif req.platform == "coupang":
        title = f"{name} {kw2} {kw3} 프리미엄 {angle}".strip().replace("  ", " ")
    else:
        title = f"{name} - Premium {angle} | {kw_str}"
    title = title[:100]

    sub_title = f"{cat['pain_points'][0].split('?')[0].split('!')[0]}을 해결하는 {name}"

    # Rich description
    pain = cat["pain_points"][0]
    scenarios_text = "\n".join(cat["scenarios"][:4])
    reviews_text = "\n".join(cat["review_highlights"][:3])
    trust_text = " | ".join(cat["trust_signals"])

    desc = f"""{pain}

{name}이(가) 그 고민을 해결합니다.

━━━━━━━━━━━━━━━━━━━━━━━
✅ {cat['selling_angles'][0]} — 카테고리 최고 수준
✅ {cat['selling_angles'][1]} — 경쟁 제품 대비 월등
✅ {cat['selling_angles'][2]} — 실사용자 만족도 98%
✅ {cat['selling_angles'][3]} — 일상이 달라지는 차이
✅ {cat['selling_angles'][4]} — 한번 쓰면 계속 찾게 되는

━━━━━━━━━━━━━━━━━━━━━━━
📌 이런 상황에서 추천합니다
{scenarios_text}

━━━━━━━━━━━━━━━━━━━━━━━
⭐ 실제 구매자 후기
{reviews_text}

━━━━━━━━━━━━━━━━━━━━━━━
📦 구성품: 본품 + 전용 케이스 + 사용 가이드
🛡️ {trust_text}
🚀 오늘 주문 시 익일 출발"""

    bullets = [
        f"{cat['selling_angles'][0]}: 카테고리 TOP 수준의 {kw} 성능",
        f"{cat['selling_angles'][1]}: 경쟁사 대비 월등한 품질",
        f"{cat['selling_angles'][2]}: 누구나 쉽게, 직관적인 사용법",
        f"실구매자 만족도 98% — 재구매율 TOP",
        f"안심 구매: {cat['trust_signals'][0]} | {cat['trust_signals'][-1]}",
    ]

    base_tags = [kw.replace(" ", "") for kw in req.keywords[:5]]
    extra_tags = [f"{name.split()[0]}추천", f"{kw}추천", "인기상품", "가성비", "무료배송"]
    tags = list(dict.fromkeys(base_tags + extra_tags))[:10]

    seo_desc = f"{name} — {cat['selling_angles'][0]} 최강, {cat['selling_angles'][1]} 뛰어남. 실구매자 만족도 98%. 무료배송, 7일 이내 교환·반품."

    return {
        "title": title,
        "sub_title": sub_title[:80],
        "description": desc[:5000],
        "bullet_points": bullets,
        "tags": tags,
        "seo_title": f"{name} — {kw} 추천 | 최저가 비교",
        "seo_description": seo_desc[:160],
        "cta_text": "✨ 지금 구매하면 무료배송 + 추가 할인",
    }


def parse_copy_response(response_text: str) -> GeneratedCopy:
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
    from app.core.config import settings
    if not settings.anthropic_api_key:
        return None

    prompt = build_copy_prompt(req)
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": settings.anthropic_api_key,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json",
                },
                json={
                    "model": "claude-sonnet-4-20250514",
                    "max_tokens": 4000,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                text = data["content"][0]["text"]
                parsed = parse_copy_response(text)
                if parsed.title:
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
    ai_result = await generate_copy_with_ai(req)
    if ai_result:
        return ai_result
    result = generate_fallback_copy(req)
    result["source"] = "template"
    return result
