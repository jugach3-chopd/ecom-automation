"""Marketing campaign execution & optimization API endpoints."""

from datetime import datetime
from fastapi import APIRouter

from app.api.promotion import promo_request
from app.services.marketing_writer import economics, four_weeks, write_ads, write_blog
from app.services.campaign_engine import generate_campaign_plan, calculate_budget_allocation, generate_posting_calendar
from app.services.performance_optimizer import (
    ChannelPerformance, analyze_channel_performance, generate_optimization_actions, recommend_next_iteration,
    calculate_ab_test_significance,
)
from app.services.ab_testing import ABVariant, ABTestConfig, evaluate_test, suggest_ab_tests, calculate_required_sample_size

router = APIRouter(prefix="/marketing", tags=["marketing"])


@router.post("/campaign/plan")
async def create_campaign_plan(data: dict):
    """Auto-generate a campaign plan."""
    plan = generate_campaign_plan(
        product_name=data["product_name"],
        channels=data.get("channels", ["instagram_reels", "tiktok"]),
        budget_krw=data.get("budget_krw", 1000000),
        duration_days=data.get("duration_days", 30),
        goal=data.get("goal", "sales"),
    )
    allocation = calculate_budget_allocation(plan.channels, plan.total_budget_krw, plan.goal)
    calendar = generate_posting_calendar(plan, datetime.now())

    return {
        "plan": {
            "name": plan.name,
            "channels": plan.channels,
            "daily_budget_krw": plan.daily_budget_krw,
            "total_budget_krw": plan.total_budget_krw,
            "duration_days": plan.duration_days,
            "goal": plan.goal,
            "content_mix": plan.content_mix,
            "schedules": [
                {"channel": s.channel, "times": s.times, "days": s.days, "frequency": s.frequency}
                for s in plan.schedules
            ],
        },
        "budget_allocation": allocation,
        "calendar_preview": calendar[:21],  # first 3 weeks
        "total_posts": len(calendar),
    }


@router.post("/performance/analyze")
async def analyze_performance(data: dict):
    """Analyze campaign performance across channels."""
    metrics = [
        ChannelPerformance(
            channel=m["channel"],
            impressions=m.get("impressions", 0),
            clicks=m.get("clicks", 0),
            conversions=m.get("conversions", 0),
            revenue_krw=m.get("revenue_krw", 0),
            cost_krw=m.get("cost_krw", 0),
            engagement=m.get("engagement", 0),
            views=m.get("views", 0),
        )
        for m in data.get("metrics", [])
    ]
    analysis = analyze_channel_performance(metrics)
    actions = generate_optimization_actions(metrics, min_roas=data.get("min_roas", 2.0))

    return {
        "analysis": analysis,
        "optimization_actions": [
            {"type": a.action_type, "channel": a.channel, "reason": a.reason, "priority": a.priority, "details": a.details}
            for a in actions
        ],
    }


@router.post("/optimize/recommend")
async def get_optimization_recommendation(data: dict):
    """Get AI-powered next iteration recommendation."""
    metrics = [
        ChannelPerformance(
            channel=m["channel"], impressions=m.get("impressions", 0), clicks=m.get("clicks", 0),
            conversions=m.get("conversions", 0), revenue_krw=m.get("revenue_krw", 0),
            cost_krw=m.get("cost_krw", 0), engagement=m.get("engagement", 0),
        )
        for m in data.get("metrics", [])
    ]
    performance = analyze_channel_performance(metrics)
    actions = generate_optimization_actions(metrics, min_roas=data.get("min_roas", 2.0))
    recommendation = recommend_next_iteration(performance, actions, data.get("ab_results", []))
    return recommendation


@router.post("/ab-test/evaluate")
async def evaluate_ab_test(data: dict):
    """Evaluate an A/B test."""
    variants = [
        ABVariant(
            id=v["id"], name=v["name"], description=v.get("description", ""),
            impressions=v.get("impressions", 0), clicks=v.get("clicks", 0),
            conversions=v.get("conversions", 0), revenue_krw=v.get("revenue_krw", 0),
            engagement=v.get("engagement", 0),
        )
        for v in data.get("variants", [])
    ]
    config = ABTestConfig(
        name=data.get("name", "Test"),
        test_type=data.get("test_type", "creative"),
        variants=variants,
        primary_metric=data.get("primary_metric", "ctr"),
        confidence_level=data.get("confidence_level", 0.95),
        min_sample_per_variant=data.get("min_sample", 500),
    )
    return evaluate_test(config)


@router.post("/ab-test/sample-size")
async def calc_sample_size(data: dict):
    """Calculate required sample size for A/B test."""
    n = calculate_required_sample_size(
        baseline_rate=data.get("baseline_rate", 0.03),
        minimum_detectable_effect=data.get("mde", 0.1),
        confidence=data.get("confidence", 0.95),
        power=data.get("power", 0.8),
    )
    return {"required_per_variant": n, "total_required": n * data.get("num_variants", 2)}


@router.post("/ab-test/suggest")
async def suggest_tests(data: dict):
    """Suggest next A/B tests."""
    suggestions = suggest_ab_tests(
        campaign_channels=data.get("channels", []),
        existing_tests=data.get("existing_tests", []),
    )
    return {"suggestions": suggestions}


@router.post("/playbook")
async def make_playbook(data: dict):
    """Ads, a four-week plan and break-even numbers for one product."""
    req = promo_request(data)
    budget = max(0, int(data.get("budget_krw") or 0))
    money = economics(req.price, max(0, int(data.get("unit_cost") or 0)), min(max(float(data.get("fee_pct") or 0), 0), 100), budget)
    return {"ads": await write_ads(req), "weeks": four_weeks(req, budget, money), "economics": money}


@router.post("/blog")
async def make_blog(data: dict):
    """An information post for a blog, written openly as the seller."""
    return await write_blog(promo_request(data))
