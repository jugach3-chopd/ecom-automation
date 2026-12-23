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
            {"title": "최신 기술", "desc": "업계 최고 수준의 성능을 경험하세요"},
            {"title": "뛰어난 내구성", "desc": "견고한 설계로 오래도록 사용 가능"},
            {"title": "간편한 사용", "desc": "직관적 조작으로 누구나 쉽게"},
        ],
        "comparison": [
            {"feature": "핵심 성능", "ours": "★★★★★", "theirs": "★★★☆☆"},
            {"feature": "내구성", "ours": "프리미엄 소재", "theirs": "일반 플라스틱"},
            {"feature": "배터리", "ours": "초장시간", "theirs": "보통"},
            {"feature": "가성비", "ours": "최고", "theirs": "보통"},
        ],
        "reviews": [
            {"stars": 5, "text": "가격 대비 성능이 정말 뛰어납니다. 강력 추천!", "reviewer": "김** (구매자)"},
            {"stars": 5, "text": "디자인도 예쁘고 기능도 완벽해요", "reviewer": "이** (구매자)"},
            {"stars": 4, "text": "배송도 빠르고 품질 좋습니다", "reviewer": "박** (구매자)"},
            {"stars": 5, "text": "주변에 추천하고 다닙니다 ㅎㅎ", "reviewer": "최** (구매자)"},
        ],
        "qa": [
            {"question": "AS는 어떻게 받나요?", "answer": "구매일로부터 1년간 무상 AS가 가능합니다. 고객센터로 연락주시면 빠르게 처리해드립니다."},
            {"question": "호환 기기는 어떻게 되나요?", "answer": "iOS, Android 등 모든 주요 기기와 호환됩니다."},
            {"question": "배송은 얼마나 걸리나요?", "answer": "주문 후 1~2일 이내 출발하며, 도서산간 지역은 1~2일 추가 소요됩니다."},
            {"question": "교환/반품은 가능한가요?", "answer": "수령 후 7일 이내 교환/반품이 가능합니다. 단순 변심도 가능합니다."},
            {"question": "정품인가요?", "answer": "100% 정품만 취급하며, 정품 인증서가 동봉됩니다."},
        ],
        "certifications": ["KC 인증", "FCC 인증", "CE 인증"],
    },
    "fashion": {
        "usps": [
            {"title": "트렌디 디자인", "desc": "시즌 트렌드를 반영한 세련된 스타일"},
            {"title": "프리미엄 원단", "desc": "피부에 닿는 부드러운 촉감"},
            {"title": "편안한 핏", "desc": "체형에 맞는 편안한 착용감"},
        ],
        "comparison": [
            {"feature": "소재", "ours": "프리미엄 원단", "theirs": "일반 혼방"},
            {"feature": "봉제", "ours": "정밀 마감", "theirs": "기본 마감"},
            {"feature": "디자인", "ours": "독점 디자인", "theirs": "대량 생산"},
            {"feature": "내구성", "ours": "세탁 50회+", "theirs": "10회 이내 변형"},
        ],
        "reviews": [
            {"stars": 5, "text": "핏이 정말 예뻐요! 색감도 사진 그대로에요", "reviewer": "김** (구매자)"},
            {"stars": 5, "text": "소재가 고급스럽고 촉감이 좋아요", "reviewer": "이** (구매자)"},
            {"stars": 4, "text": "사이즈 딱 맞아요. 재구매 의사 있습니다", "reviewer": "박** (구매자)"},
            {"stars": 5, "text": "선물했는데 너무 좋아하세요", "reviewer": "최** (구매자)"},
        ],
        "qa": [
            {"question": "사이즈가 정확한가요?", "answer": "상세 사이즈표를 참고해주세요. 일반적으로 정사이즈입니다."},
            {"question": "세탁 방법은요?", "answer": "찬물 손세탁 또는 세탁망에 넣어 약한 세탁을 권장합니다."},
            {"question": "교환/반품 절차는요?", "answer": "수령 후 7일 이내, 택 미제거 상태에서 교환/반품 가능합니다."},
        ],
        "certifications": ["KC 인증"],
    },
}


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
            img = req.images[0] if req.images else "/placeholder-hero.jpg"
            kw_text = " · ".join(req.keywords[:3]) if req.keywords else ""
            html_parts.append(
                reg["html"].format(
                    hero_img=img,
                    product_name=req.product_name,
                    headline=section_copy.get("headline", req.product_name),
                    sub_headline=section_copy.get("sub_headline", kw_text),
                )
            )
        elif section == "usp_3":
            usp_source = section_copy.get("items", req.usps)
            if not usp_source:
                usp_source = _get_fallback_data(req, "usps")
            items_html = ""
            icons = ["🚀", "🛡️", "✨", "💎", "⚡"]
            for i, item in enumerate(usp_source[:3]):
                if isinstance(item, str):
                    item = {"title": item, "desc": ""}
                items_html += f'<div class="usp-item"><div style="font-size:48px">{icons[i % len(icons)]}</div><h3>{item.get("title", "")}</h3><p>{item.get("desc", "")}</p></div>'
            html_parts.append(reg["html"].format(usp_items=items_html))
        elif section == "spec":
            specs = req.specs
            if not specs:
                specs = {"제품명": req.product_name}
                if req.keywords:
                    for kw in req.keywords[:3]:
                        specs[kw] = "지원"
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
            for s in scenarios[:4]:
                items_html += f'<div class="scenario-item"><div style="background:#f0f0f0;border-radius:12px;padding:40px;text-align:center;font-size:48px">📸</div><p>{s.get("text","")}</p></div>'
            html_parts.append(reg["html"].format(scenario_items=items_html))
        elif section == "bundle":
            items = req.bundle_items if req.bundle_items else [
                {"name": req.product_name, "qty": "1개"},
                {"name": "충전 케이블", "qty": "1개"},
                {"name": "사용 설명서", "qty": "1부"},
            ]
            items_html = ""
            for b in items[:5]:
                items_html += f'<div class="bundle-item" style="text-align:center"><div style="background:#f0f0f0;border-radius:8px;padding:20px;font-size:32px">📦</div><p>{b.get("name","")}</p><span style="color:#666;font-size:13px">{b.get("qty","")}</span></div>'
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
