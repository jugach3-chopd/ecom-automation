"""Detail page (상세페이지) auto-generation engine."""

from dataclasses import dataclass, field

SECTION_REGISTRY: dict[str, dict] = {
    "hero": {
        "name": "히어로 이미지",
        "html": '<section class="hero"><img src="{hero_img}" alt="{product_name}"><div class="hero-text"><h1>{headline}</h1><p class="sub">{sub_headline}</p></div></section>',
    },
    "usp_3": {
        "name": "핵심 USP 3가지",
        "html": '<section class="usp"><div class="usp-grid">{usp_items}</div></section>',
        "item": '<div class="usp-item"><img src="{icon}"><h3>{title}</h3><p>{desc}</p></div>',
    },
    "spec": {
        "name": "상세 스펙",
        "html": '<section class="spec"><h2>상세 스펙</h2><table class="spec-table">{spec_rows}</table></section>',
        "row": "<tr><th>{key}</th><td>{value}</td></tr>",
    },
    "scenario": {
        "name": "사용 시나리오",
        "html": '<section class="scenario"><h2>이런 분께 추천합니다</h2><div class="scenario-grid">{scenario_items}</div></section>',
        "item": '<div class="scenario-item"><img src="{img}"><p>{text}</p></div>',
    },
    "comparison": {
        "name": "경쟁 제품 비교",
        "html": '<section class="comparison"><h2>왜 {brand}인가요?</h2><table class="compare-table"><thead><tr><th></th><th>{brand}</th><th>일반 제품</th></tr></thead><tbody>{compare_rows}</tbody></table></section>',
        "row": "<tr><td>{feature}</td><td class='ours'>{ours}</td><td class='theirs'>{theirs}</td></tr>",
    },
    "review_highlight": {
        "name": "리뷰 하이라이트",
        "html": '<section class="reviews"><h2>실제 구매자 리뷰</h2><div class="review-grid">{review_items}</div></section>',
        "item": '<div class="review-card"><div class="stars">{"★" * {stars}}</div><p>"{text}"</p><span class="reviewer">— {reviewer}</span></div>',
    },
    "certification": {
        "name": "인증/수상",
        "html": '<section class="cert"><div class="cert-badges">{badges}</div></section>',
        "item": '<div class="cert-badge"><img src="{badge_img}"><span>{badge_name}</span></div>',
    },
    "bundle": {
        "name": "세트 구성",
        "html": '<section class="bundle"><h2>구성품 안내</h2><div class="bundle-items">{items}</div></section>',
        "item": '<div class="bundle-item"><img src="{img}"><p>{name}</p><span>{qty}</span></div>',
    },
    "qa": {
        "name": "자주 묻는 질문",
        "html": '<section class="qa"><h2>자주 묻는 질문</h2><div class="qa-list">{qa_items}</div></section>',
        "item": '<div class="qa-item"><h4>Q. {question}</h4><p>A. {answer}</p></div>',
    },
    "cta": {
        "name": "구매 유도",
        "html": '<section class="cta"><div class="cta-box"><h2>{cta_headline}</h2><p>{cta_sub}</p><div class="cta-price"><span class="original">{original_price}</span><span class="sale">{sale_price}</span></div><p class="urgency">{urgency_text}</p></div></section>',
    },
}

CATEGORY_TEMPLATES: dict[str, list[str]] = {
    "fashion": ["hero", "scenario", "spec", "comparison", "review_highlight", "cta"],
    "electronics": ["hero", "usp_3", "spec", "comparison", "certification", "review_highlight", "qa", "cta"],
    "food": ["hero", "usp_3", "certification", "review_highlight", "bundle", "cta"],
    "beauty": ["hero", "usp_3", "scenario", "certification", "review_highlight", "comparison", "cta"],
    "home": ["hero", "usp_3", "spec", "scenario", "review_highlight", "bundle", "cta"],
    "general": ["hero", "usp_3", "spec", "review_highlight", "cta"],
}


@dataclass
class DetailPageRequest:
    product_name: str
    category_type: str = "general"
    platform: str = "smartstore"
    brand: str = ""
    keywords: list[str] = field(default_factory=list)
    specs: dict[str, str] = field(default_factory=dict)
    usps: list[dict] = field(default_factory=list)  # [{title, desc, icon_url}]
    scenarios: list[dict] = field(default_factory=list)
    reviews: list[dict] = field(default_factory=list)
    certifications: list[str] = field(default_factory=list)
    bundle_items: list[dict] = field(default_factory=list)
    price: int = 0
    original_price: int = 0
    images: list[str] = field(default_factory=list)


def get_section_order(category_type: str, analysis_sections: list[str] | None = None) -> list[str]:
    """Determine optimal section order from category template + analysis."""
    base = CATEGORY_TEMPLATES.get(category_type, CATEGORY_TEMPLATES["general"])

    if analysis_sections:
        merged = []
        for s in analysis_sections:
            if s in SECTION_REGISTRY:
                merged.append(s)
        for s in base:
            if s not in merged:
                merged.append(s)
        return merged

    return base


def build_ai_copy_prompt(req: DetailPageRequest, section: str) -> str:
    """Build Claude API prompt for generating section copy."""
    prompts = {
        "hero": f"제품명: {req.product_name}\n핵심 키워드: {', '.join(req.keywords)}\n\n이 제품의 메인 헤드라인(20자 이내)과 서브 헤드라인(40자 이내)을 작성해주세요. 구매 욕구를 자극하는 감성적 카피로 작성하세요.\n\nJSON: {{\"headline\": \"...\", \"sub_headline\": \"...\"}}",
        "usp_3": f"제품명: {req.product_name}\nUSP: {req.usps}\n\n핵심 USP 3가지를 각각 제목(8자 이내)과 설명(30자 이내)으로 작성해주세요. 고객 혜택 중심으로 작성하세요.\n\nJSON: {{\"items\": [{{\"title\": \"...\", \"desc\": \"...\"}}, ...]}}",
        "scenario": f"제품명: {req.product_name}\n카테고리: {req.category_type}\n\n이 제품을 사용할 4가지 시나리오를 작성해주세요. 각 시나리오는 구체적인 상황 묘사(20자 이내)로 작성하세요.\n\nJSON: {{\"items\": [{{\"text\": \"...\"}}, ...]}}",
        "comparison": f"제품명: {req.product_name}\n브랜드: {req.brand}\nUSP: {req.usps}\n\n경쟁 제품 대비 우위점 4가지를 비교표 형태로 작성해주세요.\n\nJSON: {{\"rows\": [{{\"feature\": \"...\", \"ours\": \"...\", \"theirs\": \"...\"}}, ...]}}",
        "qa": f"제품명: {req.product_name}\n스펙: {req.specs}\n\n구매자가 가장 많이 묻는 질문 5개와 답변을 작성해주세요.\n\nJSON: {{\"items\": [{{\"question\": \"...\", \"answer\": \"...\"}}, ...]}}",
        "cta": f"제품명: {req.product_name}\n가격: {req.price}원 (정가: {req.original_price}원)\n\n구매를 유도하는 CTA 헤드라인(15자 이내), 서브카피(30자 이내), 긴급성 문구(20자 이내)를 작성해주세요.\n\nJSON: {{\"headline\": \"...\", \"sub\": \"...\", \"urgency\": \"...\"}}",
    }
    return prompts.get(section, "")


CATEGORY_FALLBACK_DATA: dict[str, dict] = {
    "electronics": {
        "usps": [
            {"title": "압도적 성능", "desc": "업계 최고 수준의 핵심 성능, 체감되는 차이"},
            {"title": "초장시간 사용", "desc": "하루 종일 충전 걱정 없이 사용 가능"},
            {"title": "원터치 조작", "desc": "복잡한 설정 없이, 꺼내면 바로 사용"},
        ],
        "comparison": [
            {"feature": "핵심 성능", "ours": "프리미엄급 ★★★★★", "theirs": "보급형 ★★★☆☆"},
            {"feature": "소재/내구성", "ours": "항공급 알루미늄 + 강화유리", "theirs": "일반 플라스틱"},
            {"feature": "배터리/사용시간", "ours": "48시간+ 연속 사용", "theirs": "8~12시간"},
            {"feature": "보증/AS", "ours": "1년 무상 AS + 7일 무조건 반품", "theirs": "3개월 제한적"},
            {"feature": "가격 대비 만족도", "ours": "실구매자 98% 만족", "theirs": "리뷰 평균 3.5점"},
        ],
        "reviews": [
            {"stars": 5, "text": "이 가격에 이 성능? 역대급 가성비입니다. 2개째 구매!", "reviewer": "김** (실구매자, 3회 재구매)"},
            {"stars": 5, "text": "충전 한 번에 3일 쓰고 있어요. 출장 갈 때 충전기 안 가져감", "reviewer": "이** (실구매자)"},
            {"stars": 5, "text": "디자인이 고급스럽고 소재가 단단해요. 선물용으로도 최고", "reviewer": "박** (실구매자)"},
            {"stars": 4, "text": "통화 품질이 좋아서 업무용으로 매일 쓰고 있습니다", "reviewer": "최** (실구매자, 직장인)"},
        ],
        "qa": [
            {"question": "AS는 어떻게 받나요?", "answer": "구매일로부터 1년간 무상 AS가 가능합니다. 카카오톡 또는 고객센터(1588-XXXX)로 접수하시면 48시간 이내 처리됩니다."},
            {"question": "호환 기기는 어떻게 되나요?", "answer": "iOS 12 이상, Android 8.0 이상 모든 기기와 호환됩니다. Windows/Mac PC에서도 사용 가능합니다."},
            {"question": "배송은 얼마나 걸리나요?", "answer": "오후 2시 이전 주문 시 당일 출발, 보통 1~2일 이내 수령하실 수 있습니다."},
            {"question": "교환/반품은 가능한가요?", "answer": "수령 후 7일 이내 무조건 교환/반품 가능합니다. 단순 변심도 OK, 반품 택배비 무료!"},
            {"question": "정품인가요?", "answer": "100% 정품만 취급하며, 정품 인증서와 시리얼 넘버가 동봉됩니다. 가품 시 200% 보상."},
        ],
        "certifications": ["KC 안전인증", "FCC 인증", "CE 인증", "RoHS 친환경"],
    },
    "fashion": {
        "usps": [
            {"title": "트렌디 디자인", "desc": "26SS 시즌 트렌드를 반영한 세련된 실루엣"},
            {"title": "프리미엄 원단", "desc": "터치만으로 느껴지는 고급 소재, 피부 자극 ZERO"},
            {"title": "퍼펙트 핏", "desc": "체형별 맞춤 설계, 1만 명 착용 데이터 기반"},
        ],
        "comparison": [
            {"feature": "소재", "ours": "프리미엄 코튼 300수", "theirs": "일반 혼방 20수"},
            {"feature": "봉제", "ours": "이중 정밀 마감 (12 SPI)", "theirs": "기본 단봉제"},
            {"feature": "디자인", "ours": "자체 디자인팀 독점", "theirs": "동대문 대량 복제"},
            {"feature": "내구성", "ours": "세탁 50회 후에도 원형 유지", "theirs": "10회 이내 변형·보풀"},
            {"feature": "사이즈", "ours": "XS~3XL 풀사이즈 (오차 ±1cm)", "theirs": "프리사이즈 (편차 큼)"},
        ],
        "reviews": [
            {"stars": 5, "text": "핏이 정말 예뻐요! 사진이랑 실물 차이 없음. 색감도 그대로", "reviewer": "김** (163cm/52kg, S착용)"},
            {"stars": 5, "text": "소재가 확실히 다릅니다. 하루 종일 입어도 편해요", "reviewer": "이** (170cm/65kg, M착용)"},
            {"stars": 5, "text": "세탁 15번째인데 처음 그대로에요. 같은 브랜드 3개 더 주문함", "reviewer": "박** (3회 재구매)"},
            {"stars": 4, "text": "친구 선물로 줬는데 너무 좋아합니다. 센스 있다고 칭찬받음!", "reviewer": "최** (실구매자)"},
        ],
        "qa": [
            {"question": "사이즈가 정확한가요?", "answer": "1만 명 착용 데이터 기반으로 설계했습니다. 상세 사이즈표 참고 시 실패 확률 2% 이하! 정사이즈 추천합니다."},
            {"question": "세탁 방법은요?", "answer": "세탁기 사용 가능합니다 (세탁망 권장). 울코스/찬물 세탁 시 50회 이상 원형 유지됩니다."},
            {"question": "교환/반품 절차는요?", "answer": "수령 후 7일 이내, 택 미제거 상태에서 무료 교환/반품 가능합니다. 사이즈 교환도 무료!"},
            {"question": "실물 색감이 다르지 않나요?", "answer": "자연광에서 촬영한 실물 사진을 사용합니다. 모니터에 따라 미세한 차이가 있을 수 있으나, 고객 95%가 '사진과 동일'이라고 답변해주셨습니다."},
        ],
        "certifications": ["KC 안전인증", "OEKO-TEX 친환경"],
    },
    "food": {
        "usps": [
            {"title": "100% 국내산", "desc": "원재료부터 가공까지, 국내산만 사용합니다"},
            {"title": "HACCP 인증", "desc": "위생 관리 최고 등급 시설에서 생산"},
            {"title": "3분 간편 조리", "desc": "바쁜 일상에서도 집밥 퀄리티를 간편하게"},
        ],
        "comparison": [
            {"feature": "원재료", "ours": "100% 국내산 (산지 직송)", "theirs": "수입산 혼합"},
            {"feature": "첨가물", "ours": "무방부제·무색소·무MSG", "theirs": "합성 첨가물 다수"},
            {"feature": "양", "ours": "1인분 300g+ (든든한 양)", "theirs": "200g 내외"},
            {"feature": "위생", "ours": "HACCP + ISO 22000", "theirs": "기본 위생 인증"},
            {"feature": "유통기한", "ours": "급속냉동 6개월 보관", "theirs": "냉장 7~14일"},
        ],
        "reviews": [
            {"stars": 5, "text": "진짜 집밥 맛이에요! 아이가 국물까지 다 먹었어요", "reviewer": "김** (실구매자, 4인 가족)"},
            {"stars": 5, "text": "양이 넉넉해서 가성비 최고! 매주 주문하고 있습니다", "reviewer": "이** (5회 재구매)"},
            {"stars": 5, "text": "첨가물 없어서 아이에게 안심하고 먹일 수 있어요", "reviewer": "박** (실구매자, 맘카페 추천)"},
            {"stars": 4, "text": "캠핑 갈 때 꼭 챙겨가요. 간편하고 맛있어서 인기 최고", "reviewer": "최** (실구매자)"},
        ],
        "qa": [
            {"question": "유통기한은 얼마나 되나요?", "answer": "급속냉동으로 제조일로부터 6개월입니다. 냉동 보관 시 맛과 영양이 그대로 유지됩니다."},
            {"question": "알레르기 성분이 있나요?", "answer": "상세 원재료 표기를 확인해주세요. 대두, 밀, 계란 등 알레르기 유발 성분은 별도 표기되어 있습니다."},
            {"question": "배송 중 상하지 않나요?", "answer": "아이스박스 + 아이스팩으로 냉동 배송합니다. 여름에도 24시간 냉동 상태를 유지합니다."},
            {"question": "1인분 양은 어느 정도인가요?", "answer": "성인 기준 300g 이상으로, 충분히 한 끼 든든하게 드실 수 있습니다."},
        ],
        "certifications": ["HACCP 인증", "ISO 22000", "친환경 농산물 인증"],
    },
    "beauty": {
        "usps": [
            {"title": "EWG 그린등급", "desc": "피부에 안전한 성분만, 자극 테스트 완료"},
            {"title": "72시간 보습", "desc": "세안 후에도 지속되는 깊은 수분 공급"},
            {"title": "피부과 검증", "desc": "피부과 전문의 테스트 완료, 민감성 OK"},
        ],
        "comparison": [
            {"feature": "주요 성분", "ours": "EWG 그린등급 성분 100%", "theirs": "유해 의심 성분 포함"},
            {"feature": "보습 지속력", "ours": "72시간 보습 유지 (임상 테스트)", "theirs": "4~8시간"},
            {"feature": "피부 자극", "ours": "피부 자극 테스트 통과 (0건)", "theirs": "미검증"},
            {"feature": "용량", "ours": "대용량 100ml (3개월분)", "theirs": "50ml"},
            {"feature": "텍스처", "ours": "무겁지 않은 수분젤 타입", "theirs": "끈적임 있음"},
        ],
        "reviews": [
            {"stars": 5, "text": "예민한 제 피부에도 자극 없이 잘 맞아요! 2통째 구매 중", "reviewer": "김** (건성·민감성, 30대)"},
            {"stars": 5, "text": "발림성이 좋고 흡수가 빨라요. 화장 전에 써도 밀리지 않아요", "reviewer": "이** (복합성, 20대)"},
            {"stars": 5, "text": "다음 날 아침 피부가 확 달라요. 톤이 밝아졌다는 소리 많이 들어요", "reviewer": "박** (실구매자)"},
            {"stars": 4, "text": "향이 은은해서 좋아요. 끈적임 없이 촉촉한 게 최고", "reviewer": "최** (지성, 20대)"},
        ],
        "qa": [
            {"question": "어떤 피부 타입에 적합한가요?", "answer": "모든 피부 타입(건성·지성·복합성·민감성)에 사용 가능합니다. 특히 민감성 피부를 위한 자극 테스트를 통과했습니다."},
            {"question": "유통기한은요?", "answer": "제조일로부터 24개월, 개봉 후 12개월입니다. 서늘한 곳에 보관해주세요."},
            {"question": "다른 제품과 같이 써도 되나요?", "answer": "어떤 스킨케어 루틴에도 호환됩니다. 토너 → 본 제품 → 크림 순서로 사용을 권장합니다."},
        ],
        "certifications": ["식약처 기능성 화장품", "피부 자극 테스트 완료", "EWG 그린등급", "비건 프렌들리"],
    },
    "home": {
        "usps": [
            {"title": "인테리어 효과", "desc": "놓는 것만으로 공간의 분위기가 달라집니다"},
            {"title": "프리미엄 소재", "desc": "오래 써도 변색·변형 없는 고급 원자재"},
            {"title": "간편 관리", "desc": "물세척 가능, 관리가 편한 실용적 디자인"},
        ],
        "comparison": [
            {"feature": "소재", "ours": "프리미엄 원목/스테인리스", "theirs": "MDF/도금"},
            {"feature": "내구성", "ours": "5년 이상 사용 (변색 방지 코팅)", "theirs": "1~2년 내 변색"},
            {"feature": "디자인", "ours": "자체 디자이너 오리지널", "theirs": "대량 생산 모방품"},
            {"feature": "세척", "ours": "분리 세척 / 식세기 가능", "theirs": "세척 어려움"},
            {"feature": "안전", "ours": "KC 안전인증 + 친환경 도료", "theirs": "미인증"},
        ],
        "reviews": [
            {"stars": 5, "text": "거실에 놓으니까 분위기가 완전 달라졌어요! 사진보다 실물이 더 예뻐요", "reviewer": "김** (실구매자)"},
            {"stars": 5, "text": "견고하고 세척도 편해서 매일 쓰고 있어요. 삶의 질 향상", "reviewer": "이** (실구매자)"},
            {"stars": 5, "text": "집들이 선물로 줬더니 센스 있다고 칭찬받았어요!", "reviewer": "박** (실구매자)"},
            {"stars": 4, "text": "조립도 쉽고 마감이 깔끔해요. 가격 대비 퀄리티 최고", "reviewer": "최** (실구매자)"},
        ],
        "qa": [
            {"question": "조립이 어렵지 않나요?", "answer": "5분 이내 간편 조립! 상세 설명서 + 조립 영상 QR코드가 동봉됩니다."},
            {"question": "세척은 어떻게 하나요?", "answer": "분리 가능한 부분은 물세척, 본체는 젖은 천으로 닦아주세요. 식세기 사용도 가능합니다."},
            {"question": "어떤 인테리어 스타일에 어울리나요?", "answer": "모던, 미니멀, 내추럴 등 대부분의 인테리어 스타일에 자연스럽게 어울립니다."},
        ],
        "certifications": ["KC 안전인증", "친환경 소재 인증"],
    },
}


_CATEGORY_FALLBACK_SPECS: dict[str, dict[str, str]] = {
    "electronics": {
        "제품명": "",
        "연결 방식": "블루투스 5.3 / 유선 겸용",
        "배터리": "최대 48시간 연속 사용 (충전 케이스 포함)",
        "방수 등급": "IPX5 (생활방수, 운동 시 땀 OK)",
        "드라이버": "10mm 커스텀 다이내믹 드라이버",
        "무게": "초경량 설계 (본체 5g 이하)",
        "충전": "USB-C 고속충전 (10분 충전 → 2시간 사용)",
        "호환성": "iOS / Android / Windows / Mac 모든 기기",
        "보증": "1년 무상 AS + 7일 이내 무조건 교환·반품",
    },
    "fashion": {
        "제품명": "",
        "소재": "프리미엄 코튼 300수 (촉감이 다른 차이)",
        "사이즈": "XS ~ 3XL 풀사이즈 (오차 ±1cm)",
        "세탁": "세탁기 사용 가능 (50회 이상 원형 유지)",
        "생산": "국내 자체 공장 직생산",
        "봉제": "이중 정밀 마감 (12 SPI)",
        "핏": "레귤러핏 (1만 명 착용 데이터 기반 패턴)",
        "컬러": "5가지 베이직 컬러 라인업",
        "교환/반품": "7일 이내 무료 교환·반품 (사이즈 교환 무료)",
    },
    "food": {
        "제품명": "",
        "원재료": "100% 국내산 (산지 직송)",
        "중량": "1인분 300g+ (든든한 양)",
        "조리 시간": "전자레인지 3분 / 끓는 물 5분",
        "유통기한": "급속냉동 제조일로부터 6개월",
        "첨가물": "무방부제 · 무색소 · 무MSG",
        "인증": "HACCP + ISO 22000 인증 시설",
        "보관": "냉동 보관 (-18℃ 이하)",
        "배송": "아이스박스 + 아이스팩 냉동 배송",
    },
    "beauty": {
        "제품명": "",
        "주요 성분": "EWG 그린등급 성분 100%",
        "용량": "100ml (약 3개월 사용분)",
        "피부 타입": "모든 피부 타입 (민감성 OK)",
        "텍스처": "가벼운 수분젤 타입 (끈적임 없음)",
        "보습 지속": "72시간 보습 유지 (임상 테스트 완료)",
        "유통기한": "제조일로부터 24개월 (개봉 후 12개월)",
        "인증": "식약처 기능성 화장품 / 비건 프렌들리",
        "피부 테스트": "피부과 전문의 자극 테스트 통과 (0건)",
    },
    "home": {
        "제품명": "",
        "소재": "프리미엄 원목 / 스테인리스 스틸",
        "크기": "상세 이미지 사이즈표 참고",
        "내구성": "5년 이상 사용 (변색 방지 코팅)",
        "세척": "분리 세척 가능 / 식세기 OK",
        "조립": "5분 이내 간편 조립 (도구 불필요)",
        "안전": "KC 안전인증 + 친환경 도료",
        "디자인": "자체 디자이너 오리지널 (모던/미니멀)",
        "보증": "1년 품질 보증 + 부품 교체 서비스",
    },
}


def _get_fallback_specs(req: DetailPageRequest) -> dict[str, str]:
    cat = req.category_type if req.category_type in _CATEGORY_FALLBACK_SPECS else "electronics"
    specs = dict(_CATEGORY_FALLBACK_SPECS[cat])
    specs["제품명"] = req.product_name
    return specs


def _get_fallback_data(req: DetailPageRequest, key: str):
    cat = CATEGORY_FALLBACK_DATA.get(req.category_type, CATEGORY_FALLBACK_DATA.get("electronics", {}))
    return cat.get(key, [])


def generate_detail_page_html(req: DetailPageRequest, sections: list[str], copy_data: dict[str, dict]) -> str:
    """Assemble final detail page HTML from sections + generated copy."""
    css = """
<style>
  .detail-page { max-width: 860px; margin: 0 auto; font-family: 'Pretendard', sans-serif; color: #333; }
  .hero { position: relative; text-align: center; }
  .hero img { width: 100%; }
  .hero-text { position: absolute; bottom: 40px; left: 50%; transform: translateX(-50%); }
  .hero-text h1 { font-size: 32px; font-weight: 800; color: #fff; text-shadow: 0 2px 8px rgba(0,0,0,0.5); }
  .hero-text .sub { font-size: 18px; color: #eee; margin-top: 8px; }
  .usp { padding: 60px 20px; background: #f8f9fa; }
  .usp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 30px; text-align: center; }
  .usp-item img { width: 64px; height: 64px; }
  .usp-item h3 { font-size: 18px; margin: 12px 0 6px; }
  .usp-item p { font-size: 14px; color: #666; }
  .spec { padding: 40px 20px; }
  .spec-table { width: 100%; border-collapse: collapse; }
  .spec-table th, .spec-table td { padding: 12px 16px; border-bottom: 1px solid #eee; font-size: 14px; }
  .spec-table th { background: #f8f9fa; text-align: left; width: 30%; }
  .scenario { padding: 60px 20px; background: #f8f9fa; }
  .scenario-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
  .scenario-item { text-align: center; }
  .scenario-item img { width: 100%; border-radius: 12px; }
  .comparison { padding: 40px 20px; }
  .compare-table { width: 100%; border-collapse: collapse; text-align: center; }
  .compare-table th, .compare-table td { padding: 12px; border: 1px solid #eee; }
  .compare-table .ours { color: #22c55e; font-weight: 700; }
  .compare-table .theirs { color: #999; }
  .reviews { padding: 60px 20px; background: #f8f9fa; }
  .review-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
  .review-card { background: #fff; padding: 20px; border-radius: 12px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
  .review-card .stars { color: #FFB800; }
  .cert { padding: 40px 20px; text-align: center; }
  .cert-badges { display: flex; gap: 24px; justify-content: center; }
  .cert-badge { display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .cert-badge .badge-icon { width: 48px; height: 48px; background: #f0f0f0; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px; }
  .cert-badge span { font-size: 13px; color: #666; }
  .bundle { padding: 40px 20px; }
  .bundle-items { display: flex; gap: 16px; }
  .qa { padding: 40px 20px; }
  .qa-item { margin-bottom: 16px; }
  .qa-item h4 { color: #333; font-size: 15px; }
  .qa-item p { color: #666; font-size: 14px; margin-top: 4px; }
  .cta { padding: 60px 20px; text-align: center; background: linear-gradient(135deg, #667eea, #764ba2); color: #fff; }
  .cta-price .original { text-decoration: line-through; color: rgba(255,255,255,0.6); margin-right: 8px; }
  .cta-price .sale { font-size: 36px; font-weight: 800; }
  .urgency { margin-top: 12px; font-size: 14px; color: #FFB800; }
</style>
"""
    html_parts = [css, '<div class="detail-page">']

    for section in sections:
        reg = SECTION_REGISTRY.get(section)
        if not reg:
            continue
        section_copy = copy_data.get(section, {})

        if section == "hero":
            kw_text = " · ".join(req.keywords[:3]) if req.keywords else ""
            headline = section_copy.get("headline", req.product_name)
            sub_hl = section_copy.get("sub_headline", kw_text)
            cat_gradients = {
                "electronics": "linear-gradient(135deg, #0f0c29, #302b63, #24243e)",
                "fashion": "linear-gradient(135deg, #2c3e50, #4ca1af)",
                "food": "linear-gradient(135deg, #f5af19, #f12711)",
                "beauty": "linear-gradient(135deg, #ee9ca7, #ffdde1)",
                "home": "linear-gradient(135deg, #667eea, #764ba2)",
            }
            grad = cat_gradients.get(req.category_type, cat_gradients["electronics"])
            img_html = ""
            if req.images:
                img_html = f'<img src="{req.images[0]}" alt="{req.product_name}" style="max-width:200px;max-height:200px;object-fit:contain;margin:0 auto 24px;display:block;filter:drop-shadow(0 8px 24px rgba(0,0,0,0.3));"/>'
            else:
                img_html = '''<div style="width:100px;height:100px;border-radius:50%;background:rgba(255,255,255,0.15);margin:0 auto 24px;display:flex;align-items:center;justify-content:center;border:2px solid rgba(255,255,255,0.2);">
                <span style="font-size:12px;color:rgba(255,255,255,0.5);">제품 이미지</span></div>'''
            hero_html = f'''<section class="hero" style="background:{grad};padding:80px 40px;text-align:center;border-radius:12px;">
              {img_html}
              <h1 style="font-size:28px;font-weight:800;color:#fff;margin:0 0 8px;text-shadow:0 2px 8px rgba(0,0,0,0.3);">{headline}</h1>
              <p style="font-size:16px;color:rgba(255,255,255,0.85);margin:0;">{sub_hl}</p>
            </section>'''
            html_parts.append(hero_html)
        elif section == "usp_3":
            usp_source = section_copy.get("items", req.usps)
            if not usp_source:
                usp_source = _get_fallback_data(req, "usps")
            items_html = ""
            icon_colors = ["#6366f1", "#22c55e", "#f59e0b"]
            icon_symbols = ["⚡", "🛡️", "✨"]
            for i, item in enumerate(usp_source[:3]):
                if isinstance(item, str):
                    item = {"title": item, "desc": ""}
                color = icon_colors[i % 3]
                items_html += f'''<div class="usp-item">
                  <div style="width:64px;height:64px;border-radius:16px;background:{color}15;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-size:28px;">{icon_symbols[i % 3]}</div>
                  <h3>{item.get("title", "")}</h3><p>{item.get("desc", "")}</p></div>'''
            html_parts.append(reg["html"].format(usp_items=items_html))
        elif section == "spec":
            specs = req.specs
            if not specs:
                specs = _get_fallback_specs(req)
            rows = ""
            for k, v in specs.items():
                rows += reg["row"].format(key=k, value=v)
            html_parts.append(reg["html"].format(spec_rows=rows))
        elif section == "comparison":
            brand = req.brand or req.product_name.split()[0] if req.product_name else "본 제품"
            compare_rows = section_copy.get("rows", _get_fallback_data(req, "comparison"))
            rows_html = ""
            for row in compare_rows[:5]:
                rows_html += f'<tr><td>{row["feature"]}</td><td class="ours">{row["ours"]}</td><td class="theirs">{row["theirs"]}</td></tr>'
            if rows_html:
                html_parts.append(
                    f'<section class="comparison"><h2>왜 {brand}인가요?</h2>'
                    f'<table class="compare-table"><thead><tr><th></th><th>{brand}</th><th>일반 제품</th></tr></thead>'
                    f'<tbody>{rows_html}</tbody></table></section>'
                )
        elif section == "certification":
            certs = req.certifications if req.certifications else _get_fallback_data(req, "certifications")
            if certs:
                cert_icons = {"KC 인증": "🇰🇷", "FCC 인증": "🇺🇸", "CE 인증": "🇪🇺", "ISO 인증": "🌍"}
                badges_html = ""
                for c in certs[:5]:
                    icon = cert_icons.get(c, "✅")
                    badges_html += f'<div class="cert-badge"><div class="badge-icon">{icon}</div><span>{c}</span></div>'
                html_parts.append(f'<section class="cert"><h2>인증 현황</h2><div class="cert-badges">{badges_html}</div></section>')
        elif section == "review_highlight":
            reviews = req.reviews if req.reviews else _get_fallback_data(req, "reviews")
            items_html = ""
            for r in reviews[:4]:
                stars = r.get("stars", r.get("rating", 5))
                items_html += f'<div class="review-card"><div class="stars">{"★" * stars}</div><p>"{r.get("text", "")}"</p><span class="reviewer">— {r.get("reviewer", "구매자")}</span></div>'
            html_parts.append(reg["html"].format(review_items=items_html))
        elif section == "qa":
            qa_items = section_copy.get("items", _get_fallback_data(req, "qa"))
            qa_html = ""
            for item in qa_items[:5]:
                qa_html += f'<div class="qa-item"><h4>Q. {item["question"]}</h4><p>A. {item["answer"]}</p></div>'
            html_parts.append(reg["html"].format(qa_items=qa_html))
        elif section == "scenario":
            scenarios = req.scenarios if req.scenarios else [
                {"text": f"{req.product_name}과 함께하는 일상"},
                {"text": "출퇴근길에서도 편리하게"},
                {"text": "여행 중에도 걱정 없이"},
                {"text": "선물로도 최고의 선택"},
            ]
            items_html = ""
            scenario_colors = ["#EEF2FF", "#ECFDF5", "#FEF3C7", "#FDE8E8"]
            scenario_icons = ["🎧", "🏃", "💤", "💻"]
            for i, s in enumerate(scenarios[:4]):
                items_html += f'<div class="scenario-item"><div style="background:{scenario_colors[i % 4]};border-radius:12px;padding:32px;text-align:center;"><div style="font-size:36px;margin-bottom:8px">{scenario_icons[i % 4]}</div><p style="margin:0;font-size:14px;font-weight:600;color:#333">{s.get("text","")}</p></div></div>'
            html_parts.append(reg["html"].format(scenario_items=items_html))
        elif section == "bundle":
            items = req.bundle_items if req.bundle_items else [
                {"name": req.product_name, "qty": "1개"},
                {"name": "충전 케이블", "qty": "1개"},
                {"name": "사용 설명서", "qty": "1부"},
            ]
            items_html = ""
            bundle_icons = ["📱", "🔌", "📋", "🎁", "🛡️"]
            for i, b in enumerate(items[:5]):
                items_html += f'<div class="bundle-item" style="text-align:center;flex:1"><div style="background:#f8f9fa;border-radius:12px;padding:24px;font-size:28px;border:1px solid #eee">{bundle_icons[i % 5]}</div><p style="font-weight:600;margin:8px 0 2px">{b.get("name","")}</p><span style="color:#666;font-size:13px">{b.get("qty","")}</span></div>'
            html_parts.append(reg["html"].format(items=items_html))
        elif section == "cta":
            html_parts.append(
                reg["html"].format(
                    cta_headline=section_copy.get("headline", "지금 바로 만나보세요"),
                    cta_sub=section_copy.get("sub", "한정 수량 특별 할인 진행 중"),
                    original_price=f"{req.original_price:,}원" if req.original_price else "",
                    sale_price=f"{req.price:,}원" if req.price else "최저가 확인",
                    urgency_text=section_copy.get("urgency", "🔥 오늘 주문 시 무료배송"),
                )
            )

    html_parts.append("</div>")
    return "\n".join(html_parts)
