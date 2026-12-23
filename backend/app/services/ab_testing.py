"""A/B testing automation service."""

from dataclasses import dataclass, field
import math


@dataclass
class ABVariant:
    id: str
    name: str
    description: str
    post_ids: list[int] = field(default_factory=list)
    impressions: int = 0
    clicks: int = 0
    conversions: int = 0
    revenue_krw: int = 0
    engagement: int = 0


@dataclass
class ABTestConfig:
    name: str
    test_type: str  # creative, copy, audience, schedule, channel
    variants: list[ABVariant]
    primary_metric: str = "ctr"  # ctr, cvr, roas, engagement_rate
    confidence_level: float = 0.95
    min_sample_per_variant: int = 500
    max_duration_days: int = 14
    auto_apply_winner: bool = True


def calculate_required_sample_size(
    baseline_rate: float,
    minimum_detectable_effect: float = 0.1,
    confidence: float = 0.95,
    power: float = 0.8,
) -> int:
    """Calculate minimum sample size per variant."""
    if baseline_rate <= 0 or baseline_rate >= 1:
        return 1000

    z_alpha = {0.90: 1.645, 0.95: 1.96, 0.99: 2.576}.get(confidence, 1.96)
    z_beta = {0.80: 0.84, 0.90: 1.28}.get(power, 0.84)

    p1 = baseline_rate
    p2 = baseline_rate * (1 + minimum_detectable_effect)
    p_avg = (p1 + p2) / 2

    n = ((z_alpha * math.sqrt(2 * p_avg * (1 - p_avg)) + z_beta * math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2) / ((p2 - p1) ** 2)

    return max(int(math.ceil(n)), 100)


def evaluate_test(config: ABTestConfig) -> dict:
    """Evaluate current A/B test status and determine winner."""
    if len(config.variants) < 2:
        return {"status": "invalid", "reason": "최소 2개 변형 필요"}

    metric_fn = {
        "ctr": lambda v: v.clicks / v.impressions if v.impressions else 0,
        "cvr": lambda v: v.conversions / v.clicks if v.clicks else 0,
        "roas": lambda v: v.revenue_krw / max(1, v.impressions) * 1000,
        "engagement_rate": lambda v: v.engagement / v.impressions if v.impressions else 0,
    }

    get_metric = metric_fn.get(config.primary_metric, metric_fn["ctr"])

    # Check sample size
    min_impressions = min(v.impressions for v in config.variants)
    if min_impressions < config.min_sample_per_variant:
        return {
            "status": "collecting",
            "progress_pct": round(min_impressions / config.min_sample_per_variant * 100, 1),
            "variants": [
                {"id": v.id, "name": v.name, "impressions": v.impressions, "metric_value": round(get_metric(v), 4)}
                for v in config.variants
            ],
        }

    # Find best and worst
    variant_scores = [(v, get_metric(v)) for v in config.variants]
    variant_scores.sort(key=lambda x: -x[1])
    best, best_score = variant_scores[0]
    control = config.variants[0]  # first variant is control

    # Pairwise significance tests
    comparisons = []
    for v, score in variant_scores[1:]:
        if config.primary_metric in ("ctr", "cvr", "engagement_rate"):
            c_num = {"ctr": control.clicks, "cvr": control.conversions, "engagement_rate": control.engagement}[config.primary_metric]
            v_num = {"ctr": v.clicks, "cvr": v.conversions, "engagement_rate": v.engagement}[config.primary_metric]
            c_total = control.impressions if config.primary_metric != "cvr" else control.clicks
            v_total = v.impressions if config.primary_metric != "cvr" else v.clicks

            from app.services.performance_optimizer import calculate_ab_test_significance
            sig = calculate_ab_test_significance(c_num, c_total, v_num, v_total, config.confidence_level)
        else:
            sig = {"significant": False, "confidence": 0, "lift_pct": 0, "winner": None}

        comparisons.append({
            "variant_id": v.id,
            "variant_name": v.name,
            "metric_value": round(score, 4),
            **sig,
        })

    # Determine overall winner
    winner = None
    winner_confidence = 0
    for comp in comparisons:
        if comp.get("significant") and comp.get("winner") == "variant":
            if comp["confidence"] > winner_confidence:
                winner = comp["variant_id"]
                winner_confidence = comp["confidence"]

    if not winner and best.id != control.id:
        # Check if best beats control
        if config.primary_metric in ("ctr", "cvr", "engagement_rate"):
            b_num = {"ctr": best.clicks, "cvr": best.conversions, "engagement_rate": best.engagement}[config.primary_metric]
            c_num = {"ctr": control.clicks, "cvr": control.conversions, "engagement_rate": control.engagement}[config.primary_metric]
            b_total = best.impressions if config.primary_metric != "cvr" else best.clicks
            c_total = control.impressions if config.primary_metric != "cvr" else control.clicks

            from app.services.performance_optimizer import calculate_ab_test_significance
            sig = calculate_ab_test_significance(c_num, c_total, b_num, b_total, config.confidence_level)
            if sig.get("significant"):
                winner = best.id
                winner_confidence = sig["confidence"]

    if not winner:
        winner = control.id  # default to control

    lift_pct = 0
    if get_metric(control) > 0 and winner != control.id:
        winner_variant = next((v for v in config.variants if v.id == winner), best)
        lift_pct = (get_metric(winner_variant) - get_metric(control)) / get_metric(control) * 100

    return {
        "status": "concluded" if winner_confidence >= config.confidence_level else "running",
        "winner": winner,
        "winner_confidence": round(winner_confidence, 4),
        "lift_pct": round(lift_pct, 2),
        "variants": [
            {"id": v.id, "name": v.name, "impressions": v.impressions, "metric_value": round(get_metric(v), 4), "is_winner": v.id == winner}
            for v in config.variants
        ],
        "comparisons": comparisons,
        "auto_apply": config.auto_apply_winner and winner_confidence >= config.confidence_level,
    }


def suggest_ab_tests(campaign_channels: list[str], existing_tests: list[str]) -> list[dict]:
    """Suggest next A/B tests based on campaign setup."""
    all_tests = [
        {"type": "creative", "name": "크리에이티브 스타일 테스트", "desc": "영상/이미지 스타일 비교 (리뷰 vs UGC vs 라이프스타일)", "priority": 1},
        {"type": "hook", "name": "훅 유형 테스트", "desc": "첫 3초 훅 비교 (혜택형 vs 질문형 vs 충격형 vs 스토리형)", "priority": 1},
        {"type": "copy", "name": "카피 톤 테스트", "desc": "캡션 톤 비교 (전문적 vs 캐주얼 vs 재미있는)", "priority": 2},
        {"type": "schedule", "name": "게시 시간 테스트", "desc": "시간대별 성과 비교 (오전 vs 오후 vs 저녁)", "priority": 2},
        {"type": "cta", "name": "CTA 테스트", "desc": "구매 유도 문구 비교 (직접형 vs 소프트 vs 긴급성)", "priority": 2},
        {"type": "thumbnail", "name": "썸네일 테스트", "desc": "썸네일 스타일 비교 (흰배경 vs 라이프스타일 vs 텍스트)", "priority": 3},
        {"type": "hashtag", "name": "해시태그 전략 테스트", "desc": "해시태그 수/유형 비교 (소수정확 vs 다수광범위)", "priority": 3},
        {"type": "carousel_length", "name": "캐러셀 길이 테스트", "desc": "슬라이드 수 비교 (5장 vs 7장 vs 10장)", "priority": 3},
    ]

    return [t for t in all_tests if t["type"] not in existing_tests]
