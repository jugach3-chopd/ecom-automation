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
            html_parts.append(
                reg["html"].format(
                    hero_img=img,
                    product_name=req.product_name,
                    headline=section_copy.get("headline", req.product_name),
                    sub_headline=section_copy.get("sub_headline", ""),
                )
            )
        elif section == "usp_3":
            items_html = ""
            for item in section_copy.get("items", req.usps)[:3]:
                items_html += reg["item"].format(
                    icon=item.get("icon", "/icon-check.svg"),
                    title=item.get("title", ""),
                    desc=item.get("desc", ""),
                )
            html_parts.append(reg["html"].format(usp_items=items_html))
        elif section == "spec":
            rows = ""
            for k, v in req.specs.items():
                rows += reg["row"].format(key=k, value=v)
            html_parts.append(reg["html"].format(spec_rows=rows))
        elif section == "review_highlight":
            items_html = ""
            for r in req.reviews[:4]:
                items_html += f'<div class="review-card"><div class="stars">{"★" * r.get("stars", 5)}</div><p>"{r.get("text", "")}"</p><span class="reviewer">— {r.get("reviewer", "구매자")}</span></div>'
            html_parts.append(reg["html"].format(review_items=items_html))
        elif section == "cta":
            html_parts.append(
                reg["html"].format(
                    cta_headline=section_copy.get("headline", "지금 바로 만나보세요"),
                    cta_sub=section_copy.get("sub", ""),
                    original_price=f"{req.original_price:,}원" if req.original_price else "",
                    sale_price=f"{req.price:,}원",
                    urgency_text=section_copy.get("urgency", ""),
                )
            )
        else:
            html_parts.append(f'<!-- section: {section} -->')

    html_parts.append("</div>")
    return "\n".join(html_parts)
