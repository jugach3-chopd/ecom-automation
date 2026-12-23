"""Market analysis engine: scoring, competitor profiling, entry strategy."""

from dataclasses import dataclass, field
from typing import Optional
import math


@dataclass
class CategoryMetrics:
    monthly_search_volume: int = 0
    search_volume_growth_pct: float = 0.0
    avg_review_count: int = 0
    seller_count: int = 0
    ad_ratio: float = 0.0
    low_review_in_top10: int = 0
    avg_price: float = 0.0
    sourcing_cost: float = 0.0
    platform_fee_pct: float = 0.10
    logistics_cost: float = 0.0
    trend_slope_6m: float = 0.0
    sns_mention_growth_pct: float = 0.0


@dataclass
class ScoreBreakdown:
    demand: float
    competition: float
    margin: float
    trend: float
    total: float


WEIGHTS = {"demand": 0.30, "competition": 0.25, "margin": 0.25, "trend": 0.20}


def score_category(m: CategoryMetrics) -> ScoreBreakdown:
    demand = _demand_score(m)
    competition = _competition_score(m)
    margin = _margin_score(m)
    trend = _trend_score(m)
    total = (
        demand * WEIGHTS["demand"]
        + competition * WEIGHTS["competition"]
        + margin * WEIGHTS["margin"]
        + trend * WEIGHTS["trend"]
    )
    return ScoreBreakdown(
        demand=round(demand, 1),
        competition=round(competition, 1),
        margin=round(margin, 1),
        trend=round(trend, 1),
        total=round(total, 1),
    )


def _demand_score(m: CategoryMetrics) -> float:
    vol = min(m.monthly_search_volume / 500_000, 1.0) * 70
    growth_bonus = 0
    if m.monthly_search_volume >= 100_000 and m.search_volume_growth_pct >= 15:
        growth_bonus = 30
    elif m.search_volume_growth_pct >= 10:
        growth_bonus = 20
    elif m.search_volume_growth_pct >= 5:
        growth_bonus = 10
    return min(vol + growth_bonus, 100)


def _competition_score(m: CategoryMetrics) -> float:
    review_score = max(0, 100 - (m.avg_review_count / 50))
    seller_score = max(0, 100 - (m.seller_count / 20))
    ad_score = max(0, 100 - m.ad_ratio * 200)
    entry_bonus = m.low_review_in_top10 * 10
    base = review_score * 0.4 + seller_score * 0.3 + ad_score * 0.3
    return min(base + entry_bonus, 100)


def _margin_score(m: CategoryMetrics) -> float:
    if m.avg_price <= 0:
        return 0
    net = m.avg_price - m.sourcing_cost - (m.avg_price * m.platform_fee_pct) - m.logistics_cost
    margin_pct = net / m.avg_price
    if margin_pct >= 0.50:
        return 100
    if margin_pct >= 0.30:
        return 70 + (margin_pct - 0.30) / 0.20 * 30
    if margin_pct >= 0.15:
        return 30 + (margin_pct - 0.15) / 0.15 * 40
    return max(margin_pct / 0.15 * 30, 0)


def _trend_score(m: CategoryMetrics) -> float:
    slope_norm = min(max(m.trend_slope_6m / 0.5, -1), 1)
    slope_score = (slope_norm + 1) / 2 * 70
    sns_score = min(m.sns_mention_growth_pct / 100, 1.0) * 30
    return min(slope_score + sns_score, 100)


# --- Advanced analysis functions ---


def analyze_price_distribution(products: list[dict]) -> dict:
    """Analyze price distribution and find opportunity gaps."""
    prices = sorted([p.get("price", 0) for p in products if p.get("price", 0) > 0])
    if not prices:
        return {"bands": [], "sweet_spot": None, "gap": None}

    min_p, max_p = prices[0], prices[-1]
    if max_p <= min_p:
        return {"bands": [{"range": f"{min_p:,}원", "count": len(prices), "pct": 100}], "sweet_spot": min_p, "gap": None}

    bands = []
    band_size = max((max_p - min_p) / 5, 1000)
    for i in range(5):
        lo = min_p + band_size * i
        hi = min_p + band_size * (i + 1) if i < 4 else max_p + 1
        count = sum(1 for p in prices if lo <= p < hi)
        avg_reviews = 0
        band_products = [pr for pr in products if lo <= pr.get("price", 0) < hi]
        if band_products:
            avg_reviews = sum(pr.get("review_count", 0) for pr in band_products) / len(band_products)
        bands.append({
            "range_min": int(lo),
            "range_max": int(hi - 1) if i < 4 else int(max_p),
            "range_label": f"{int(lo/1000)}~{int((hi-1)/1000) if i < 4 else int(max_p/1000)}K",
            "count": count,
            "pct": round(count / len(prices) * 100, 1),
            "avg_reviews": int(avg_reviews),
            "competition_level": "high" if avg_reviews > 5000 else "medium" if avg_reviews > 1000 else "low",
        })

    # Sweet spot: price band with lowest competition but decent volume
    scored_bands = []
    for b in bands:
        if b["count"] == 0:
            continue
        competition_inv = 100 - min(b["avg_reviews"] / 100, 100)
        volume = b["count"] / len(prices) * 100
        scored_bands.append((b, competition_inv * 0.6 + volume * 0.4))
    scored_bands.sort(key=lambda x: x[1], reverse=True)
    sweet_spot = scored_bands[0][0] if scored_bands else None

    # Gap: price band with fewest products
    gap_bands = [b for b in bands if b["count"] <= max(1, len(prices) * 0.1)]
    gap = gap_bands[0] if gap_bands else None

    return {"bands": bands, "sweet_spot": sweet_spot, "gap": gap}


def analyze_competitors(products: list[dict]) -> dict:
    """Profile top competitors from product data."""
    seller_map: dict[str, list[dict]] = {}
    for p in products:
        seller = p.get("seller_name", "").strip()
        if not seller:
            seller = "알 수 없음"
        seller_map.setdefault(seller, []).append(p)

    competitors = []
    for seller, prods in seller_map.items():
        prices = [p.get("price", 0) for p in prods]
        reviews = [p.get("review_count", 0) for p in prods]
        total_reviews = sum(reviews)
        avg_price = sum(prices) / len(prices) if prices else 0
        avg_review = sum(reviews) / len(reviews) if reviews else 0

        # Determine seller type
        if total_reviews > 10000:
            seller_type = "대형"
        elif total_reviews > 3000:
            seller_type = "중형"
        else:
            seller_type = "소형"

        # Determine pricing strategy
        market_avg = sum(p.get("price", 0) for p in products) / len(products) if products else 0
        if avg_price > market_avg * 1.2:
            price_strategy = "프리미엄"
        elif avg_price < market_avg * 0.8:
            price_strategy = "저가"
        else:
            price_strategy = "중간"

        # Strengths & weaknesses
        strengths = []
        weaknesses = []
        if total_reviews > 5000:
            strengths.append("높은 리뷰 신뢰도")
        else:
            weaknesses.append("리뷰 수 부족")
        if len(prods) > 2:
            strengths.append("다양한 상품 라인업")
        if avg_price < market_avg * 0.9:
            strengths.append("가격 경쟁력")
        elif avg_price > market_avg * 1.1:
            weaknesses.append("높은 가격대")

        competitors.append({
            "seller_name": seller,
            "product_count": len(prods),
            "total_reviews": total_reviews,
            "avg_price": int(avg_price),
            "avg_review": int(avg_review),
            "seller_type": seller_type,
            "price_strategy": price_strategy,
            "strengths": strengths,
            "weaknesses": weaknesses,
            "market_share_pct": round(len(prods) / len(products) * 100, 1) if products else 0,
        })

    competitors.sort(key=lambda x: x["total_reviews"], reverse=True)
    return {
        "total_sellers": len(competitors),
        "top_sellers": competitors[:10],
        "concentration": _market_concentration(competitors),
    }


def _market_concentration(competitors: list[dict]) -> dict:
    """Calculate market concentration (HHI-like)."""
    total = sum(c["total_reviews"] for c in competitors)
    if total == 0:
        return {"level": "low", "top3_share": 0, "detail": "데이터 부족"}

    shares = sorted([c["total_reviews"] / total * 100 for c in competitors], reverse=True)
    top3 = sum(shares[:3])
    hhi = sum(s * s for s in shares)

    if hhi > 2500 or top3 > 70:
        level = "high"
        detail = "상위 3개 셀러가 시장을 과점. 틈새 차별화 필수"
    elif hhi > 1500 or top3 > 50:
        level = "medium"
        detail = "적당한 경쟁 수준. 품질/가격 차별화로 진입 가능"
    else:
        level = "low"
        detail = "시장이 분산되어 있어 신규 진입에 유리"

    return {"level": level, "top3_share": round(top3, 1), "hhi": round(hhi, 1), "detail": detail}


def generate_entry_strategy(
    products: list[dict],
    scores: ScoreBreakdown,
    price_analysis: dict,
    competitor_analysis: dict,
    keyword: str,
    platform: str,
) -> dict:
    """Generate a concrete market entry strategy."""
    strategies = []
    risks = []
    action_items = []

    prices = [p.get("price", 0) for p in products if p.get("price", 0) > 0]
    reviews = [p.get("review_count", 0) for p in products]
    avg_price = sum(prices) / len(prices) if prices else 0
    avg_review = sum(reviews) / len(reviews) if reviews else 0

    # --- Pricing strategy ---
    sweet = price_analysis.get("sweet_spot")
    gap = price_analysis.get("gap")
    if sweet:
        if sweet["competition_level"] == "low":
            strategies.append({
                "category": "가격 전략",
                "title": "블루오션 가격대 공략",
                "detail": f"{sweet['range_min']:,}~{sweet['range_max']:,}원 가격대는 경쟁이 낮고 수요가 있습니다. 이 구간에서 품질 차별화로 진입하세요.",
                "priority": "high",
            })
            action_items.append(f"목표 판매가를 {sweet['range_min']:,}~{sweet['range_max']:,}원으로 설정")
        else:
            strategies.append({
                "category": "가격 전략",
                "title": "가성비 포지셔닝",
                "detail": f"주력 가격대({sweet['range_min']:,}~{sweet['range_max']:,}원)에서 동일 품질 대비 10~15% 낮은 가격으로 진입하세요.",
                "priority": "medium",
            })
    if gap:
        strategies.append({
            "category": "가격 전략",
            "title": "미개척 가격대 선점",
            "detail": f"{gap['range_min']:,}~{gap['range_max']:,}원 구간에 경쟁 상품이 거의 없습니다. 이 가격대에 맞는 상품을 기획하면 선점 효과를 얻을 수 있습니다.",
            "priority": "medium",
        })

    # --- Competition strategy ---
    conc = competitor_analysis.get("concentration", {})
    if conc.get("level") == "high":
        strategies.append({
            "category": "경쟁 전략",
            "title": "니치 차별화 필수",
            "detail": "상위 셀러의 시장 지배력이 높습니다. 정면 경쟁 대신 특정 타겟(예: 특정 연령층, 용도)에 집중하세요.",
            "priority": "high",
        })
        risks.append("대형 셀러와의 가격 경쟁 → 마진 하락 위험")
        action_items.append("경쟁사 약점(높은 가격, 낮은 리뷰) 분석 후 차별화 포인트 도출")
    elif conc.get("level") == "low":
        strategies.append({
            "category": "경쟁 전략",
            "title": "빠른 리뷰 확보로 시장 선점",
            "detail": "시장이 분산되어 있어 초기 리뷰 확보가 순위 상승의 핵심입니다. 체험단/시딩으로 첫 100개 리뷰를 빠르게 확보하세요.",
            "priority": "high",
        })
        action_items.append("출시 첫 2주 내 100개 리뷰 확보 계획 수립")

    # --- Content strategy ---
    if avg_review < 3000:
        strategies.append({
            "category": "콘텐츠 전략",
            "title": "상세페이지 차별화로 전환율 확보",
            "detail": "경쟁 상품의 평균 리뷰가 적어 상세페이지 품질이 구매 결정에 큰 영향을 줍니다. 비교 테이블, 사용 시나리오 중심으로 제작하세요.",
            "priority": "medium",
        })
        action_items.append("경쟁사 상세페이지 3~5개 벤치마킹 분석")
    else:
        strategies.append({
            "category": "콘텐츠 전략",
            "title": "영상 리뷰 + UGC 콘텐츠 집중",
            "detail": "리뷰가 많은 시장에서는 텍스트 리뷰보다 영상 콘텐츠가 차별화 요소입니다. 인플루언서 협업과 UGC 콘텐츠를 활용하세요.",
            "priority": "high",
        })
        action_items.append("마이크로 인플루언서 10명 리스트 확보 및 협업 제안")

    # --- Marketing strategy ---
    if scores.demand >= 60:
        strategies.append({
            "category": "마케팅 전략",
            "title": "검색광고 + 오가닉 SEO 병행",
            "detail": "수요가 높은 시장이므로 초기 검색광고로 노출을 확보하면서 동시에 키워드 SEO를 최적화하세요.",
            "priority": "high",
        })
        action_items.append(f"'{keyword}' 관련 롱테일 키워드 20개 발굴 및 상품명 최적화")
    else:
        strategies.append({
            "category": "마케팅 전략",
            "title": "SNS 바이럴 → 검색 수요 창출",
            "detail": "검색 수요가 아직 적으므로 인스타/틱톡을 통해 제품 인지도를 먼저 만들고, 검색 수요를 유도하세요.",
            "priority": "medium",
        })
        action_items.append("틱톡/릴스 숏폼 콘텐츠 10개 기획")

    # --- Risk assessment ---
    if scores.margin < 40:
        risks.append("마진율이 낮아 광고비 투자 여력 제한 → 오가닉 성장 전략 필요")
    if scores.competition < 30:
        risks.append("경쟁 과열 시장 → 초기 투자비 회수에 6개월 이상 소요 가능")
    if avg_price < 20000:
        risks.append("저가 시장 → 개당 순이익이 낮아 대량 판매 필요")

    # Overall recommendation
    total = scores.total
    if total >= 75:
        overall = "적극 진입"
        overall_detail = "높은 수요와 적절한 경쟁 수준. 빠른 진입이 유리합니다."
        timeline = "2~4주"
    elif total >= 55:
        overall = "전략적 진입"
        overall_detail = "진입 가능하지만 차별화 준비가 필요합니다. 1~2개월 준비 후 진입을 권장합니다."
        timeline = "1~2개월"
    elif total >= 35:
        overall = "신중한 접근"
        overall_detail = "리스크가 있는 시장입니다. 소량 테스트로 시장 반응을 확인 후 본격 진입하세요."
        timeline = "2~3개월"
    else:
        overall = "재검토 필요"
        overall_detail = "현재 조건으로는 진입이 어렵습니다. 다른 키워드나 니치를 탐색하세요."
        timeline = "-"

    return {
        "overall": overall,
        "overall_detail": overall_detail,
        "timeline": timeline,
        "strategies": strategies,
        "action_items": action_items,
        "risks": risks,
        "recommended_initial_investment": _estimate_investment(avg_price, scores),
    }


def _estimate_investment(avg_price: float, scores: ScoreBreakdown) -> dict:
    """Estimate initial investment needed."""
    # Inventory (minimum 50~200 units based on competition)
    units = 100 if scores.competition >= 50 else 200
    sourcing = avg_price * 0.35 * units

    # Marketing budget (first month)
    if scores.demand >= 60:
        marketing = 500_000  # 검색광고 중심
    else:
        marketing = 1_000_000  # SNS/인플루언서 필요

    # Content creation
    content = 300_000  # 상세페이지 + 썸네일

    # Review seeding
    review = 200_000  # 체험단 운영

    total = sourcing + marketing + content + review
    return {
        "total": int(total),
        "breakdown": {
            "초기 재고 ({}개)".format(units): int(sourcing),
            "마케팅 (1개월)": int(marketing),
            "콘텐츠 제작": int(content),
            "리뷰 시딩": int(review),
        },
    }


def suggest_related_keywords(keyword: str, products: list[dict]) -> list[dict]:
    """Extract related keywords from product names."""
    words: dict[str, int] = {}
    base_words = set(keyword.lower().split())

    for p in products:
        name = p.get("name", "")
        tokens = name.replace(",", " ").replace("/", " ").replace("(", " ").replace(")", " ").split()
        for token in tokens:
            t = token.strip().lower()
            if len(t) < 2 or t in base_words or t.isdigit():
                continue
            # skip common noise
            if t in {"무선", "유선", "블루투스", "이어폰", "헤드폰", "세대", "정품", "국내", "해외", "당일", "발송", "배송"}:
                words[t] = words.get(t, 0) + 1
                continue
            words[t] = words.get(t, 0) + 1

    # Sort by frequency, return top suggestions
    sorted_words = sorted(words.items(), key=lambda x: x[1], reverse=True)
    suggestions = []
    for word, count in sorted_words[:15]:
        if count >= 2:
            suggestions.append({
                "keyword": f"{keyword} {word}",
                "modifier": word,
                "frequency": count,
                "type": "long_tail",
            })

    return suggestions[:10]
