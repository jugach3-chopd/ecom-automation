"""Performance analysis + auto-optimization engine."""

from dataclasses import dataclass, field
import math


@dataclass
class ChannelPerformance:
    channel: str
    impressions: int = 0
    clicks: int = 0
    conversions: int = 0
    revenue_krw: int = 0
    cost_krw: int = 0
    engagement: int = 0
    views: int = 0

    @property
    def ctr(self) -> float:
        return self.clicks / self.impressions if self.impressions else 0

    @property
    def cvr(self) -> float:
        return self.conversions / self.clicks if self.clicks else 0

    @property
    def roas(self) -> float:
        return self.revenue_krw / self.cost_krw if self.cost_krw else 0

    @property
    def cpc(self) -> float:
        return self.cost_krw / self.clicks if self.clicks else 0

    @property
    def cpa(self) -> float:
        return self.cost_krw / self.conversions if self.conversions else 0

    @property
    def engagement_rate(self) -> float:
        return self.engagement / self.impressions if self.impressions else 0


@dataclass
class OptimizationAction:
    action_type: str  # increase_budget, decrease_budget, pause, shift_time, change_content, scale_winner
    channel: str
    reason: str
    priority: int  # 1=urgent, 2=important, 3=nice-to-have
    details: dict = field(default_factory=dict)


BENCHMARKS = {
    "youtube_shorts": {"ctr": 0.045, "engagement_rate": 0.05, "avg_watch_pct": 0.6},
    "tiktok": {"ctr": 0.035, "engagement_rate": 0.08, "avg_watch_pct": 0.5},
    "instagram_reels": {"ctr": 0.04, "engagement_rate": 0.06, "avg_watch_pct": 0.55},
    "instagram_post": {"ctr": 0.025, "engagement_rate": 0.035, "avg_watch_pct": 0},
    "facebook_post": {"ctr": 0.02, "engagement_rate": 0.025, "avg_watch_pct": 0},
    "facebook_ad": {"ctr": 0.015, "cvr": 0.02, "cpc_krw": 500},
    "naver_shopping_ad": {"ctr": 0.03, "cvr": 0.025, "cpc_krw": 300},
    "google_ads": {"ctr": 0.02, "cvr": 0.03, "cpc_krw": 400},
}


def analyze_channel_performance(metrics: list[ChannelPerformance]) -> dict:
    """Analyze performance across all channels."""
    total_impressions = sum(m.impressions for m in metrics)
    total_clicks = sum(m.clicks for m in metrics)
    total_conversions = sum(m.conversions for m in metrics)
    total_revenue = sum(m.revenue_krw for m in metrics)
    total_cost = sum(m.cost_krw for m in metrics)

    return {
        "summary": {
            "total_impressions": total_impressions,
            "total_clicks": total_clicks,
            "total_conversions": total_conversions,
            "total_revenue_krw": total_revenue,
            "total_cost_krw": total_cost,
            "overall_ctr": total_clicks / total_impressions if total_impressions else 0,
            "overall_cvr": total_conversions / total_clicks if total_clicks else 0,
            "overall_roas": total_revenue / total_cost if total_cost else 0,
        },
        "by_channel": {
            m.channel: {
                "impressions": m.impressions,
                "clicks": m.clicks,
                "conversions": m.conversions,
                "revenue_krw": m.revenue_krw,
                "cost_krw": m.cost_krw,
                "ctr": round(m.ctr, 4),
                "cvr": round(m.cvr, 4),
                "roas": round(m.roas, 2),
                "cpc_krw": round(m.cpc),
                "cpa_krw": round(m.cpa),
                "engagement_rate": round(m.engagement_rate, 4),
            }
            for m in metrics
        },
    }


def generate_optimization_actions(
    metrics: list[ChannelPerformance],
    min_roas: float = 2.0,
    budget_flexibility: float = 0.3,
) -> list[OptimizationAction]:
    """Generate auto-optimization recommendations."""
    actions = []

    for m in metrics:
        bench = BENCHMARKS.get(m.channel, {})

        # ROAS too low → reduce budget or pause
        if m.cost_krw > 0 and m.roas < 1.0:
            actions.append(OptimizationAction(
                action_type="pause",
                channel=m.channel,
                reason=f"ROAS {m.roas:.1f}x < 1.0x — 적자 채널",
                priority=1,
                details={"current_roas": m.roas, "action": "pause_and_reallocate"},
            ))
        elif m.cost_krw > 0 and m.roas < min_roas:
            actions.append(OptimizationAction(
                action_type="decrease_budget",
                channel=m.channel,
                reason=f"ROAS {m.roas:.1f}x < 목표 {min_roas}x",
                priority=2,
                details={"current_roas": m.roas, "target_roas": min_roas, "reduce_pct": 0.3},
            ))

        # ROAS high → scale up
        if m.cost_krw > 0 and m.roas > min_roas * 2:
            actions.append(OptimizationAction(
                action_type="increase_budget",
                channel=m.channel,
                reason=f"ROAS {m.roas:.1f}x — 고성과 채널, 예산 증액 추천",
                priority=1,
                details={"current_roas": m.roas, "increase_pct": min(0.5, budget_flexibility)},
            ))

        # CTR below benchmark
        bench_ctr = bench.get("ctr", 0.02)
        if m.impressions > 500 and m.ctr < bench_ctr * 0.5:
            actions.append(OptimizationAction(
                action_type="change_content",
                channel=m.channel,
                reason=f"CTR {m.ctr:.2%} < 벤치마크 {bench_ctr:.2%}의 50% — 크리에이티브 변경 필요",
                priority=2,
                details={"current_ctr": m.ctr, "benchmark_ctr": bench_ctr},
            ))

        # Engagement below benchmark (organic channels)
        bench_eng = bench.get("engagement_rate", 0)
        if bench_eng and m.impressions > 500 and m.engagement_rate < bench_eng * 0.5:
            actions.append(OptimizationAction(
                action_type="change_content",
                channel=m.channel,
                reason=f"참여율 {m.engagement_rate:.2%} < 벤치마크 {bench_eng:.2%}의 50%",
                priority=3,
                details={"current_eng": m.engagement_rate, "benchmark_eng": bench_eng},
            ))

    actions.sort(key=lambda a: a.priority)
    return actions


def calculate_ab_test_significance(
    control_conversions: int,
    control_total: int,
    variant_conversions: int,
    variant_total: int,
    confidence_level: float = 0.95,
) -> dict:
    """Calculate statistical significance of A/B test."""
    if control_total == 0 or variant_total == 0:
        return {"significant": False, "confidence": 0, "lift_pct": 0, "winner": None}

    p_control = control_conversions / control_total
    p_variant = variant_conversions / variant_total

    se_control = math.sqrt(p_control * (1 - p_control) / control_total) if p_control > 0 else 0.001
    se_variant = math.sqrt(p_variant * (1 - p_variant) / variant_total) if p_variant > 0 else 0.001
    se_diff = math.sqrt(se_control ** 2 + se_variant ** 2)

    if se_diff == 0:
        return {"significant": False, "confidence": 0, "lift_pct": 0, "winner": None}

    z_score = abs(p_variant - p_control) / se_diff

    # Approximate p-value from z-score
    confidence = 1 - 2 * (1 - 0.5 * (1 + math.erf(z_score / math.sqrt(2))))
    confidence = min(confidence, 0.9999)

    lift = ((p_variant - p_control) / p_control * 100) if p_control > 0 else 0

    z_thresholds = {0.90: 1.645, 0.95: 1.96, 0.99: 2.576}
    z_required = z_thresholds.get(confidence_level, 1.96)

    return {
        "significant": z_score >= z_required,
        "confidence": round(confidence, 4),
        "z_score": round(z_score, 3),
        "control_rate": round(p_control, 4),
        "variant_rate": round(p_variant, 4),
        "lift_pct": round(lift, 2),
        "winner": "variant" if p_variant > p_control and z_score >= z_required else "control" if z_score >= z_required else None,
        "sample_size": {"control": control_total, "variant": variant_total},
    }


def recommend_next_iteration(
    current_performance: dict,
    optimization_actions: list[OptimizationAction],
    ab_results: list[dict],
) -> dict:
    """AI-powered recommendation for next campaign iteration."""
    roas = current_performance.get("summary", {}).get("overall_roas", 0)
    cvr = current_performance.get("summary", {}).get("overall_cvr", 0)

    # Find winning patterns from A/B tests
    winning_patterns = []
    for result in ab_results:
        if result.get("winner"):
            winning_patterns.append({
                "type": result.get("test_type", "unknown"),
                "winner": result["winner"],
                "lift": result.get("lift_pct", 0),
            })

    # Build recommendation
    budget_actions = [a for a in optimization_actions if "budget" in a.action_type]
    content_actions = [a for a in optimization_actions if a.action_type == "change_content"]
    pause_actions = [a for a in optimization_actions if a.action_type == "pause"]

    recommendation = {
        "overall_grade": "A" if roas >= 4 else "B" if roas >= 2 else "C" if roas >= 1 else "D",
        "roas": round(roas, 2),
        "actions": {
            "budget_changes": [
                {"channel": a.channel, "type": a.action_type, "reason": a.reason, **a.details}
                for a in budget_actions
            ],
            "content_changes": [
                {"channel": a.channel, "reason": a.reason, **a.details}
                for a in content_actions
            ],
            "channels_to_pause": [a.channel for a in pause_actions],
        },
        "winning_patterns": winning_patterns,
        "next_tests": [],
    }

    # Suggest next A/B tests
    if not any(r.get("test_type") == "creative" for r in ab_results):
        recommendation["next_tests"].append({"type": "creative", "desc": "영상 스타일 테스트 (리뷰 vs UGC vs 라이프스타일)"})
    if not any(r.get("test_type") == "copy" for r in ab_results):
        recommendation["next_tests"].append({"type": "copy", "desc": "훅 유형 테스트 (혜택형 vs 질문형 vs 충격형)"})
    if not any(r.get("test_type") == "schedule" for r in ab_results):
        recommendation["next_tests"].append({"type": "schedule", "desc": "게시 시간대 테스트 (오전 vs 오후 vs 저녁)"})

    return recommendation
