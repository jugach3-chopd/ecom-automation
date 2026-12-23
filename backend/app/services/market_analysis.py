"""Market analysis engine: category scoring algorithm."""

from dataclasses import dataclass


@dataclass
class CategoryMetrics:
    monthly_search_volume: int = 0
    search_volume_growth_pct: float = 0.0  # month-over-month %
    avg_review_count: int = 0
    seller_count: int = 0
    ad_ratio: float = 0.0  # fraction of top-50 that are ads
    low_review_in_top10: int = 0  # products with <300 reviews in top 10
    avg_price: float = 0.0
    sourcing_cost: float = 0.0
    platform_fee_pct: float = 0.10
    logistics_cost: float = 0.0
    trend_slope_6m: float = 0.0  # 6-month search volume linear slope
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
    base = (review_score * 0.4 + seller_score * 0.3 + ad_score * 0.3)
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
    slope_norm = min(max(m.trend_slope_6m / 0.5, -1), 1)  # normalise to [-1, 1]
    slope_score = (slope_norm + 1) / 2 * 70
    sns_score = min(m.sns_mention_growth_pct / 100, 1.0) * 30
    return min(slope_score + sns_score, 100)
