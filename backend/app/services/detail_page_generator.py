"""Detail page (상세페이지) HTML.

A section appears only when there is something to put in it. Reviews, certifications, comparisons and
specs come from the seller, never from a template, because made-up ones would be false advertising.
"""

from dataclasses import dataclass, field
from html import escape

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
    specs: dict[str, str] = field(default_factory=dict)
    usps: list[str] = field(default_factory=list)
    scenarios: list[dict] = field(default_factory=list)
    reviews: list[dict] = field(default_factory=list)
    comparison: list[dict] = field(default_factory=list)  # [{feature, ours, theirs}]
    certifications: list[str] = field(default_factory=list)
    bundle_items: list[dict] = field(default_factory=list)
    price: int = 0
    original_price: int = 0
    images: list[str] = field(default_factory=list)


# Sections only the seller can fill in.
SELLER_SECTIONS = ("spec", "certification", "review_highlight", "comparison", "bundle")

# The same limits are in ContentEditors.tsx.
MAX_ITEMS = {"usp_3": 6, "scenario": 8, "qa": 10, "certification": 6, "review_highlight": 6, "bundle": 10, "comparison": 8, "spec": 30}

HERO_GRADIENTS = {
    "electronics": "linear-gradient(135deg, #0f0c29, #302b63, #24243e)",
    "fashion": "linear-gradient(135deg, #2c3e50, #4ca1af)",
    "food": "linear-gradient(135deg, #e08a12, #c8451b)",
    "beauty": "linear-gradient(135deg, #b8637a, #d9899a)",
    "home": "linear-gradient(135deg, #46705f, #7a9c86)",
    "general": "linear-gradient(135deg, #334155, #64748b)",
}

CSS = """
<style>
  .detail-page { max-width: 860px; margin: 0 auto; font-family: 'Pretendard', sans-serif; color: #333; word-break: keep-all; }
  .detail-page h2, .detail-page h3, .detail-page th { color: inherit; }
  .detail-page th { font-size: 14px; letter-spacing: normal; text-transform: none; }
  .detail-page tr:hover td { background: none; }
  .hero { position: relative; text-align: center; }
  .usp { padding: 60px 20px; background: #f8f9fa; }
  .usp-grid { display: grid; gap: 30px; text-align: center; }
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
  .compare-table th, .compare-table td { text-align: center; padding: 12px; border: 1px solid #eee; }
  .compare-table .ours { color: #22c55e; font-weight: 700; }
  .compare-table .theirs { color: #999; }
  .reviews { padding: 60px 20px; background: #f8f9fa; }
  .review-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
  .review-card { background: #fff; padding: 20px; border-radius: 12px; box-shadow: 0 1px 4px rgba(0,0,0,0.08); }
  .review-card .stars { color: #FFB800; }
  .cert { padding: 40px 20px; text-align: center; }
  .cert-badges { display: flex; flex-wrap: wrap; gap: 24px; justify-content: center; }
  .cert-badge { display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .cert-badge .badge-icon { width: 48px; height: 48px; background: #f0f0f0; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px; }
  .cert-badge span { font-size: 13px; color: #666; }
  .bundle { padding: 40px 20px; }
  .bundle-items { display: flex; flex-wrap: wrap; gap: 16px; }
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


def _card(content: str, style: str = "") -> str:
    return f'<div style="background:#f8f9fa;border-radius:12px;padding:24px;text-align:center;{style}">{content}</div>'


def _render_sections(req: DetailPageRequest, copy: dict[str, dict]) -> dict[str, str]:
    """HTML for every section that has content."""
    name = escape(req.product_name)
    out: dict[str, str] = {}

    hero = copy.get("hero", {})
    gradient = HERO_GRADIENTS.get(req.category_type, HERO_GRADIENTS["general"])
    image = (
        f'<img src="{escape(req.images[0])}" alt="{name}" style="width:100%;max-width:520px;border-radius:16px;margin:0 auto 32px;display:block;"/>'
        if req.images else ""
    )
    headline = escape(hero.get("headline") or req.product_name)
    label = f'<p style="font-size:14px;color:rgba(255,255,255,0.8);margin:0 0 8px;">{name}</p>' if headline != name else ""
    out["hero"] = (
        f'<section class="hero" style="background:{gradient};padding:56px 32px;">{image}{label}'
        f'<h1 style="font-size:30px;font-weight:800;color:#fff;margin:0 0 10px;">{headline}</h1>'
        f'<p style="font-size:16px;color:rgba(255,255,255,0.9);margin:0;">{escape(hero.get("sub_headline", ""))}</p></section>'
    )

    usps = copy.get("usp_3", {}).get("items") or [{"title": u, "desc": ""} for u in req.usps]
    if usps:
        usps = usps[:MAX_ITEMS["usp_3"]]
        columns = 2 if len(usps) in (2, 4) else min(len(usps), 3)
        items = "".join(
            f'<div class="usp-item"><div style="font-size:22px;font-weight:800;color:#6366f1;">{i:02d}</div>'
            f'<h3>{escape(u["title"])}</h3><p>{escape(u.get("desc", ""))}</p></div>'
            for i, u in enumerate(usps, 1)
        )
        out["usp_3"] = f'<section class="usp"><div class="usp-grid" style="grid-template-columns:repeat({columns},1fr);">{items}</div></section>'

    # An edited table replaces the specs of the request, even when every row was removed.
    specs = [(s["name"], s["value"]) for s in copy["spec"]["items"][:MAX_ITEMS["spec"]]] if "spec" in copy else list(req.specs.items())
    if specs:
        rows = "".join(f"<tr><th>{escape(str(k))}</th><td>{escape(str(v))}</td></tr>" for k, v in specs)
        out["spec"] = f'<section class="spec"><h2>상품 정보</h2><table class="spec-table">{rows}</table></section>'

    scenarios = req.scenarios or copy.get("scenario", {}).get("items", [])
    if scenarios:
        items = "".join(_card(f'<p style="margin:0;font-size:15px;font-weight:600;color:#333">{escape(s["text"])}</p>', "background:#fff;") for s in scenarios[:MAX_ITEMS["scenario"]])
        out["scenario"] = f'<section class="scenario"><h2>이런 분께 추천합니다</h2><div class="scenario-grid">{items}</div></section>'

    comparison = req.comparison or copy.get("comparison", {}).get("items", [])[:MAX_ITEMS["comparison"]]
    if comparison:
        other = escape(copy.get("comparison", {}).get("label") or "일반 제품")
        rows = "".join(
            f'<tr><td>{escape(r["feature"])}</td><td class="ours">{escape(r["ours"])}</td><td class="theirs">{escape(r["theirs"])}</td></tr>'
            for r in comparison
        )
        out["comparison"] = (
            f'<section class="comparison"><h2>비교해 보세요</h2><table class="compare-table"><thead><tr><th></th><th>{name}</th>'
            f'<th>{other}</th></tr></thead><tbody>{rows}</tbody></table></section>'
        )

    def seller_items(section: str) -> list[dict]:
        return copy.get(section, {}).get("items", [])[:MAX_ITEMS[section]]

    certifications = [{"text": c} for c in req.certifications] or seller_items("certification")
    if certifications:
        badges = "".join(
            f'<div class="cert-badge"><div class="badge-icon">✅</div><span>{escape(c["text"])}'
            f'{"<br/>" + escape(c["number"]) if c.get("number") else ""}</span></div>'
            for c in certifications
        )
        out["certification"] = f'<section class="cert"><h2>인증 현황</h2><div class="cert-badges">{badges}</div></section>'

    reviews = req.reviews or seller_items("review_highlight")
    if reviews:
        # Stars and names are shown only when given, never filled in.
        items = "".join(
            '<div class="review-card">'
            + (f'<div class="stars">{"★" * int(r["stars"])}</div>' if str(r.get("stars", "")) in ("1", "2", "3", "4", "5") else "")
            + f'<p>"{escape(r["text"])}"</p>'
            + (f'<span class="reviewer">— {escape(r["reviewer"])}</span>' if r.get("reviewer") else "")
            + "</div>"
            for r in reviews
        )
        out["review_highlight"] = f'<section class="reviews"><h2>구매자 리뷰</h2><div class="review-grid">{items}</div></section>'

    bundle = req.bundle_items or seller_items("bundle")
    if bundle:
        items = "".join(
            _card(f'📦<p style="font-weight:600;margin:8px 0 2px">{escape(b["name"])}</p><span style="color:#666;font-size:13px">{escape(b.get("qty", ""))}</span>', "flex:1 1 140px;")
            for b in bundle
        )
        out["bundle"] = f'<section class="bundle"><h2>구성품 안내</h2><div class="bundle-items">{items}</div></section>'

    qa = copy.get("qa", {}).get("items", [])
    if qa:
        items = "".join(f'<div class="qa-item"><h4>Q. {escape(q["question"])}</h4><p>A. {escape(q["answer"])}</p></div>' for q in qa[:MAX_ITEMS["qa"]])
        out["qa"] = f'<section class="qa"><h2>자주 묻는 질문</h2><div class="qa-list">{items}</div></section>'

    price = ""
    if req.price:
        original = f'<span class="original">{req.original_price:,}원</span>' if req.original_price > req.price else ""
        price = f'<div class="cta-price">{original}<span class="sale">{req.price:,}원</span></div>'
    out["cta"] = f'<section class="cta"><h2>{escape(copy.get("cta", {}).get("headline") or req.product_name)}</h2>{price}</section>'
    return out


def generate_detail_page(req: DetailPageRequest, copy: dict[str, dict]) -> dict:
    """Assemble the page, and say which sections are waiting for the seller's own facts."""
    rendered = _render_sections(req, copy)
    order = CATEGORY_TEMPLATES.get(req.category_type, CATEGORY_TEMPLATES["general"])
    extra = [s for s in rendered if s not in order]
    sections = [s for s in [*order[:-1], *extra, order[-1]] if s in rendered]
    chosen = copy.get("order")
    if isinstance(chosen, list):
        # The seller's order. The top and the buy button stay in place, and sections added since then come last.
        middle = [s for s in sections if s not in ("hero", "cta")]
        middle.sort(key=lambda s: chosen.index(s) if s in chosen else len(chosen))
        sections = ["hero", *middle, "cta"]
    html = CSS + '<div class="detail-page">\n' + "\n".join(rendered[s] for s in sections) + "\n</div>"
    return {"html": html, "sections": sections, "missing": [s for s in SELLER_SECTIONS if s not in rendered]}
