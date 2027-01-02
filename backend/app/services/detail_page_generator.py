"""Detail page (상세페이지) HTML.

A section appears only when there is something to put in it. Reviews, certifications, comparisons and
specs come from the seller, never from a template, because made-up ones would be false advertising.
"""

from dataclasses import dataclass, field
from html import escape

# The order in which a buyer is persuaded: "that is me", why this one, proof, does it fit, last doubts.
ORDER = ["hero", "empathy", "usp_3", "review_highlight", "certification", "comparison", "spec", "scenario", "checklist", "howto", "bundle", "brand", "qa", "cta"]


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
    highlights: list[str] = field(default_factory=list)  # the seller's own facts, repeated next to the price
    brand: dict = field(default_factory=dict)  # {name, story}


# Sections only the seller can fill in.
SELLER_SECTIONS = ("spec", "certification", "review_highlight", "comparison", "bundle")

# The same limits are in ContentEditors.tsx.
MAX_ITEMS = {"empathy": 6, "checklist": 6, "howto": 6, "usp_3": 6, "scenario": 8, "qa": 10, "certification": 6, "review_highlight": 6, "bundle": 10, "comparison": 8, "spec": 30}

HERO_GRADIENTS = {
    "electronics": "linear-gradient(135deg, #0f0c29, #302b63, #24243e)",
    "fashion": "linear-gradient(135deg, #2c3e50, #4ca1af)",
    "food": "linear-gradient(135deg, #e08a12, #c8451b)",
    "beauty": "linear-gradient(135deg, #b8637a, #d9899a)",
    "home": "linear-gradient(135deg, #46705f, #7a9c86)",
    "general": "linear-gradient(135deg, #334155, #64748b)",
}

ACCENTS = {"electronics": "#302b63", "fashion": "#2c3e50", "food": "#b3441a", "beauty": "#a3506a", "home": "#3f6654", "general": "#334155"}

CSS = """
<style>
  .detail-page { max-width: 860px; margin: 0 auto; font-family: 'Pretendard', 'Noto Sans KR', sans-serif; color: #222; background: #fff; word-break: keep-all; line-height: 1.7; }
  .detail-page * { box-sizing: border-box; letter-spacing: -0.02em; }
  .detail-page h2, .detail-page h3, .detail-page h4, .detail-page th { color: inherit; text-transform: none; }
  .detail-page h2 { font-size: 28px; font-weight: 800; line-height: 1.4; margin: 0 0 32px; text-align: center; }
  .detail-page p { margin: 0; }
  .detail-page tr:hover td { background: none; }
  .detail-page section { padding: 72px 28px; }
  .detail-page .tint { background: #f7f7f5; }
  .detail-page .eyebrow { font-size: 14px; font-weight: 800; color: var(--point); margin-bottom: 10px; }
  .detail-page .hero { padding: 0; text-align: center; color: #fff; }
  .detail-page .hero img { width: 100%; display: block; }
  .detail-page .hero-text { padding: 48px 28px 56px; }
  .detail-page .hero h1 { font-size: 36px; font-weight: 900; line-height: 1.35; color: #fff; margin: 0 0 14px; }
  .detail-page .hero p { font-size: 18px; color: rgba(255,255,255,0.92); }
  .detail-page .worry { max-width: 560px; margin: 0 auto 12px; background: #fff; border-radius: 14px; padding: 18px 22px; font-size: 17px; font-weight: 600; }
  .detail-page .turn { margin-top: 36px; text-align: center; font-size: 21px; font-weight: 800; color: var(--point); }
  .detail-page .point { padding: 0 0 64px; }
  .detail-page .point:last-child { padding-bottom: 0; }
  .detail-page .point-text { max-width: 600px; margin: 0 auto; text-align: center; }
  .detail-page .point h3 { font-size: 27px; font-weight: 800; line-height: 1.4; margin: 0 0 16px; }
  .detail-page .point p { font-size: 17px; color: #444; }
  .detail-page .point img { width: 100%; border-radius: 16px; margin-top: 28px; display: block; }
  .detail-page .rows { max-width: 640px; margin: 0 auto; }
  .detail-page .row { display: flex; gap: 18px; padding: 22px 0; border-top: 1px solid #e3e3df; }
  .detail-page .row:last-child { border-bottom: 1px solid #e3e3df; }
  .detail-page .row-no { flex: 0 0 34px; height: 34px; border-radius: 50%; background: var(--point); color: #fff; font-weight: 800; font-size: 15px; display: flex; align-items: center; justify-content: center; }
  .detail-page .row h4 { font-size: 18px; font-weight: 800; margin: 2px 0 6px; }
  .detail-page .row p { font-size: 16px; color: #555; }
  .detail-page .fit { max-width: 560px; margin: 0 auto; font-size: 17px; font-weight: 600; }
  .detail-page .fit div { padding: 14px 0; border-bottom: 1px solid #e3e3df; }
  .detail-page .fit b { color: var(--point); margin-right: 10px; }
  .detail-page table { width: 100%; border-collapse: collapse; }
  .detail-page th, .detail-page td { padding: 16px; border-bottom: 1px solid #e3e3df; font-size: 16px; }
  .detail-page .spec-table { border-top: 2px solid #222; }
  .detail-page .spec-table th { background: #f7f7f5; text-align: left; width: 32%; font-weight: 700; }
  .detail-page .compare-table th, .detail-page .compare-table td { text-align: center; }
  .detail-page .compare-table .ours { color: var(--point); font-weight: 800; background: #f7f7f5; }
  .detail-page .compare-table .theirs { color: #767676; }
  .detail-page .review-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
  .detail-page .review-card { background: #fff; padding: 24px; border-radius: 14px; font-size: 16px; }
  .detail-page .stars { color: #E8A100; margin-bottom: 8px; }
  .detail-page .reviewer { font-size: 14px; color: #767676; }
  .detail-page .cert-badges, .detail-page .bundle-items { display: flex; flex-wrap: wrap; gap: 14px; justify-content: center; }
  .detail-page .cert-badge, .detail-page .bundle-item { flex: 0 1 190px; border: 1px solid #ddd; border-radius: 14px; padding: 22px 16px; text-align: center; font-size: 16px; font-weight: 700; }
  .detail-page .cert-badge small, .detail-page .bundle-item small { display: block; font-size: 14px; font-weight: 400; color: #666; }
  .detail-page .brand-title { font-size: 25px; font-weight: 800; margin: 0 0 14px; }
  .detail-page .brand-story { font-size: 17px; color: #444; white-space: pre-line; }
  .detail-page .qa-item { max-width: 640px; margin: 0 auto; padding: 22px 0; border-bottom: 1px solid #e3e3df; }
  .detail-page .qa-item h4 { font-size: 18px; font-weight: 800; margin: 0 0 8px; }
  .detail-page .qa-item p { color: #555; font-size: 16px; }
  .detail-page .cta { text-align: center; color: #fff; }
  .detail-page .cta h2 { margin-bottom: 18px; }
  .detail-page .cta ul { list-style: none; padding: 0; margin: 0 0 24px; font-size: 17px; }
  .detail-page .cta .original { text-decoration: line-through; color: rgba(255,255,255,0.75); margin-right: 10px; }
  .detail-page .cta .sale { font-size: 38px; font-weight: 900; }
  @media (max-width: 520px) {
    .detail-page h2, .detail-page .point h3 { font-size: 23px; }
    .detail-page .hero h1 { font-size: 28px; }
    .detail-page section { padding: 52px 20px; }
    .detail-page section.hero { padding: 0; }
  }
</style>
"""


def _rows(items: list[dict]) -> str:
    return '<div class="rows">' + "".join(
        f'<div class="row"><div class="row-no">{i}</div><div><h4>{escape(x["title"])}</h4><p>{escape(x.get("desc", ""))}</p></div></div>' for i, x in enumerate(items, 1)
    ) + "</div>"


def _render_sections(req: DetailPageRequest, copy: dict[str, dict]) -> dict[str, str]:
    """HTML for every section that has content."""
    name = escape(req.product_name)
    out: dict[str, str] = {}

    hero = copy.get("hero", {})
    gradient = HERO_GRADIENTS.get(req.category_type, HERO_GRADIENTS["general"])
    image = f'<img src="{escape(req.images[0])}" alt="{name}"/>' if req.images else ""
    headline = escape(hero.get("headline") or req.product_name)
    label = f'<p style="font-size:15px;margin-bottom:10px">{name}</p>' if headline != name else ""
    out["hero"] = (
        f'<section class="hero" style="background:{gradient}">{image}<div class="hero-text">{label}<h1>{headline}</h1>'
        f'<p>{escape(hero.get("sub_headline", ""))}</p></div></section>'
    )

    empathy = copy.get("empathy", {})
    if empathy.get("items"):
        items = "".join(f'<div class="worry">{escape(p["text"])}</div>' for p in empathy["items"][:MAX_ITEMS["empathy"]])
        closing = f'<p class="turn">{escape(empathy["closing"])}</p>' if empathy.get("closing") else ""
        out["empathy"] = f'<section class="empathy tint"><h2>혹시 이런 적 있으셨나요?</h2>{items}{closing}</section>'

    usps = copy.get("usp_3", {}).get("items") or [{"title": u, "desc": ""} for u in req.usps]
    if usps:
        # The first picture is at the top already. Each of the others is shown once.
        pictures = req.images[1:]
        items = "".join(
            f'<div class="point"><div class="point-text"><div class="eyebrow">POINT {i}</div><h3>{escape(u["title"])}</h3><p>{escape(u.get("desc", ""))}</p></div>'
            + (f'<img src="{escape(pictures[i - 1])}" alt="{name}"/>' if i <= len(pictures) else "") + "</div>"
            for i, u in enumerate(usps[:MAX_ITEMS["usp_3"]], 1)
        )
        out["usp_3"] = f'<section class="usp">{items}</section>'

    for section, title, tint in (("checklist", "사기 전에 꼭 확인하세요", " tint"), ("howto", "오래 쓰는 방법", "")):
        if found := copy.get(section, {}).get("items", []):
            out[section] = f'<section class="{section}{tint}"><h2>{title}</h2>{_rows(found[:MAX_ITEMS[section]])}</section>'

    # An edited table replaces the specs of the request, even when every row was removed.
    specs = [(s["name"], s["value"]) for s in copy["spec"]["items"][:MAX_ITEMS["spec"]]] if "spec" in copy else list(req.specs.items())
    if specs:
        rows = "".join(f"<tr><th>{escape(str(k))}</th><td>{escape(str(v))}</td></tr>" for k, v in specs)
        out["spec"] = f'<section class="spec"><h2>상품 정보</h2><table class="spec-table">{rows}</table></section>'

    scenarios = req.scenarios or copy.get("scenario", {}).get("items", [])
    if scenarios:
        items = "".join(f'<div><b>✓</b>{escape(s["text"])}</div>' for s in scenarios[:MAX_ITEMS["scenario"]])
        out["scenario"] = f'<section class="scenario"><h2>이런 분께 추천합니다</h2><div class="fit">{items}</div></section>'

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
            f'<div class="cert-badge">{escape(c["text"])}{"<small>" + escape(c["number"]) + "</small>" if c.get("number") else ""}</div>' for c in certifications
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
        out["review_highlight"] = f'<section class="reviews tint"><h2>구매자 리뷰</h2><div class="review-grid">{items}</div></section>'

    bundle = req.bundle_items or seller_items("bundle")
    if bundle:
        items = "".join(f'<div class="bundle-item">{escape(b["name"])}<small>{escape(b.get("qty", ""))}</small></div>' for b in bundle)
        out["bundle"] = f'<section class="bundle"><h2>구성품 안내</h2><div class="bundle-items">{items}</div></section>'

    if req.brand.get("story"):
        brand_name = escape(str(req.brand.get("name") or ""))
        out["brand"] = (
            f'<section class="brand tint"><div class="point-text">{f"<div class=eyebrow>{brand_name}</div>" if brand_name else ""}'
            f'<h3 class="brand-title">이런 마음으로 만듭니다</h3><p class="brand-story">{escape(str(req.brand["story"]))}</p></div></section>'
        )

    qa = copy.get("qa", {}).get("items", [])
    if qa:
        items = "".join(f'<div class="qa-item"><h4>Q. {escape(q["question"])}</h4><p>{escape(q["answer"])}</p></div>' for q in qa[:MAX_ITEMS["qa"]])
        out["qa"] = f'<section class="qa"><h2>자주 묻는 질문</h2><div class="qa-list">{items}</div></section>'

    price = ""
    if req.price:
        original = f'<span class="original">{req.original_price:,}원</span>' if req.original_price > req.price else ""
        price = f'<div>{original}<span class="sale">{req.price:,}원</span></div>'
    # Only the seller's own facts are repeated at the end.
    points = "".join(f"<li>✓ {escape(u)}</li>" for u in req.highlights[:4])
    out["cta"] = f'<section class="cta" style="background:{gradient}"><h2>{escape(copy.get("cta", {}).get("headline") or req.product_name)}</h2>{"<ul>" + points + "</ul>" if points else ""}{price}</section>'
    return out


def generate_detail_page(req: DetailPageRequest, copy: dict[str, dict]) -> dict:
    """Assemble the page, and say which sections are waiting for the seller's own facts."""
    rendered = _render_sections(req, copy)
    sections = [s for s in ORDER if s in rendered]
    chosen = copy.get("order")
    if isinstance(chosen, list):
        # The seller's order. The top and the buy button stay in place, and sections added since then come last.
        middle = [s for s in sections if s not in ("hero", "cta")]
        middle.sort(key=lambda s: chosen.index(s) if s in chosen else len(chosen))
        sections = ["hero", *middle, "cta"]
    accent = ACCENTS.get(req.category_type, ACCENTS["general"])
    html = CSS + f'<div class="detail-page" style="--point:{accent}">\n' + "\n".join(rendered[s] for s in sections) + "\n</div>"
    return {"html": html, "sections": sections, "missing": [s for s in SELLER_SECTIONS if s not in rendered]}
