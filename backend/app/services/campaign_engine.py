"""Marketing campaign execution engine."""

from dataclasses import dataclass, field
from datetime import datetime, timedelta


CHANNEL_SPECS = {
    "youtube_shorts": {"api": "YouTube Data API v3", "post_type": "shorts", "max_daily": 3, "cost_model": "organic"},
    "tiktok": {"api": "TikTok Marketing API", "post_type": "video", "max_daily": 5, "cost_model": "organic"},
    "instagram_reels": {"api": "Instagram Graph API", "post_type": "reels", "max_daily": 3, "cost_model": "organic"},
    "instagram_post": {"api": "Instagram Graph API", "post_type": "carousel/image", "max_daily": 2, "cost_model": "organic"},
    "instagram_story": {"api": "Instagram Graph API", "post_type": "story", "max_daily": 5, "cost_model": "organic"},
    "facebook_post": {"api": "Facebook Graph API", "post_type": "post", "max_daily": 2, "cost_model": "organic"},
    "facebook_ad": {"api": "Facebook Marketing API", "post_type": "ad", "max_daily": 10, "cost_model": "cpc/cpm"},
    "naver_blog": {"api": "Naver Blog API", "post_type": "blog", "max_daily": 1, "cost_model": "organic"},
    "naver_shopping_ad": {"api": "Naver Search Ad API", "post_type": "shopping_ad", "max_daily": 50, "cost_model": "cpc"},
    "google_ads": {"api": "Google Ads API", "post_type": "search/display", "max_daily": 50, "cost_model": "cpc/cpm"},
    "kakao_moment": {"api": "Kakao Moment API", "post_type": "ad", "max_daily": 20, "cost_model": "cpc/cpm"},
}

OPTIMAL_POST_TIMES = {
    "youtube_shorts": {"weekday": ["12:00", "18:00", "21:00"], "weekend": ["10:00", "15:00", "20:00"]},
    "tiktok": {"weekday": ["07:00", "12:00", "19:00", "22:00"], "weekend": ["10:00", "14:00", "19:00"]},
    "instagram_reels": {"weekday": ["11:00", "13:00", "19:00"], "weekend": ["10:00", "14:00", "20:00"]},
    "instagram_post": {"weekday": ["11:00", "13:00", "17:00"], "weekend": ["10:00", "14:00"]},
    "facebook_post": {"weekday": ["09:00", "13:00", "16:00"], "weekend": ["10:00", "13:00"]},
}


@dataclass
class PostingSchedule:
    channel: str
    times: list[str]
    days: list[str]  # mon, tue, ...
    frequency: str = "daily"  # daily, 2x_daily, 3x_week, weekly


@dataclass
class CampaignPlan:
    name: str
    channels: list[str]
    daily_budget_krw: int = 0
    total_budget_krw: int = 0
    duration_days: int = 30
    goal: str = "sales"
    schedules: list[PostingSchedule] = field(default_factory=list)
    content_mix: dict = field(default_factory=dict)  # {video: 0.6, image: 0.3, story: 0.1}


def generate_campaign_plan(
    product_name: str,
    channels: list[str],
    budget_krw: int,
    duration_days: int = 30,
    goal: str = "sales",
) -> CampaignPlan:
    """Auto-generate optimal campaign plan."""
    daily_budget = budget_krw // duration_days if duration_days > 0 else 0

    schedules = []
    for ch in channels:
        times_data = OPTIMAL_POST_TIMES.get(ch, {"weekday": ["12:00", "19:00"], "weekend": ["11:00"]})
        spec = CHANNEL_SPECS.get(ch, {})
        max_daily = spec.get("max_daily", 1)

        if goal == "brand_awareness":
            freq = "daily" if max_daily >= 2 else "3x_week"
            times = times_data["weekday"][:min(2, max_daily)]
        elif goal == "engagement":
            freq = "daily"
            times = times_data["weekday"][:min(3, max_daily)]
        else:  # sales, traffic
            freq = "daily"
            times = times_data["weekday"][:min(2, max_daily)]

        schedules.append(PostingSchedule(
            channel=ch,
            times=times,
            days=["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
            frequency=freq,
        ))

    # Content mix based on goal
    if goal == "sales":
        content_mix = {"video_review": 0.4, "carousel": 0.3, "story": 0.2, "ad": 0.1}
    elif goal == "brand_awareness":
        content_mix = {"video_lifestyle": 0.5, "carousel": 0.2, "story": 0.3}
    elif goal == "engagement":
        content_mix = {"video_ugc": 0.4, "carousel_tips": 0.3, "story": 0.2, "video_review": 0.1}
    else:
        content_mix = {"video": 0.4, "image": 0.4, "story": 0.2}

    return CampaignPlan(
        name=f"{product_name} - {goal} 캠페인",
        channels=channels,
        daily_budget_krw=daily_budget,
        total_budget_krw=budget_krw,
        duration_days=duration_days,
        goal=goal,
        schedules=schedules,
        content_mix=content_mix,
    )


def calculate_budget_allocation(channels: list[str], total_budget: int, goal: str) -> dict[str, dict]:
    """Allocate budget across channels based on goal and channel efficiency."""
    CHANNEL_EFFICIENCY = {
        "sales": {
            "naver_shopping_ad": 0.30, "google_ads": 0.20, "facebook_ad": 0.15,
            "instagram_post": 0.10, "instagram_reels": 0.10, "tiktok": 0.08,
            "youtube_shorts": 0.05, "kakao_moment": 0.02,
        },
        "brand_awareness": {
            "youtube_shorts": 0.25, "tiktok": 0.25, "instagram_reels": 0.20,
            "facebook_post": 0.10, "instagram_story": 0.10, "instagram_post": 0.10,
        },
        "engagement": {
            "instagram_reels": 0.25, "tiktok": 0.25, "instagram_post": 0.15,
            "youtube_shorts": 0.15, "instagram_story": 0.10, "facebook_post": 0.10,
        },
        "traffic": {
            "google_ads": 0.25, "naver_shopping_ad": 0.20, "facebook_ad": 0.20,
            "instagram_post": 0.15, "tiktok": 0.10, "kakao_moment": 0.10,
        },
    }

    weights = CHANNEL_EFFICIENCY.get(goal, CHANNEL_EFFICIENCY["sales"])

    active_weights = {ch: weights.get(ch, 0.05) for ch in channels}
    total_weight = sum(active_weights.values()) or 1
    normalized = {ch: w / total_weight for ch, w in active_weights.items()}

    allocation = {}
    for ch in channels:
        share = normalized.get(ch, 0)
        budget = round(total_budget * share)
        spec = CHANNEL_SPECS.get(ch, {})
        allocation[ch] = {
            "budget_krw": budget,
            "share_pct": round(share * 100, 1),
            "cost_model": spec.get("cost_model", "organic"),
            "api": spec.get("api", "N/A"),
        }

    return allocation


def generate_posting_calendar(
    plan: CampaignPlan,
    start_date: datetime,
) -> list[dict]:
    """Generate a detailed posting calendar for the campaign."""
    calendar = []
    current = start_date

    for day_offset in range(plan.duration_days):
        date = current + timedelta(days=day_offset)
        day_name = date.strftime("%a").lower()[:3]
        is_weekend = day_name in ("sat", "sun")

        for schedule in plan.schedules:
            if day_name not in schedule.days:
                continue

            times_key = "weekend" if is_weekend else "weekday"
            times_data = OPTIMAL_POST_TIMES.get(schedule.channel, {"weekday": ["12:00"], "weekend": ["12:00"]})
            times = times_data.get(times_key, times_data.get("weekday", ["12:00"]))

            for time_str in schedule.times:
                if time_str not in times and len(calendar) % 3 != 0:
                    continue
                h, m = map(int, time_str.split(":"))
                post_time = date.replace(hour=h, minute=m, second=0)

                calendar.append({
                    "date": date.strftime("%Y-%m-%d"),
                    "time": time_str,
                    "datetime": post_time.isoformat(),
                    "channel": schedule.channel,
                    "day": day_name,
                    "is_weekend": is_weekend,
                })

    return calendar
