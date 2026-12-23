"""Crawl scheduler: periodic data collection by region and platform."""

from dataclasses import dataclass
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from app.core.config import settings

scheduler = AsyncIOScheduler(timezone=settings.timezone)


@dataclass
class ScheduleConfig:
    job_id: str
    description: str
    cron: str  # cron expression
    region: str
    platform: str
    job_type: str


SCHEDULES: list[ScheduleConfig] = [
    # Every 6 hours: category TOP 100 ranking + price changes
    ScheduleConfig("kr_ranking_6h", "국내 카테고리 TOP100 랭킹", "0 */6 * * *", "kr", "smartstore", "category_ranking"),
    ScheduleConfig("kr_coupang_6h", "쿠팡 카테고리 TOP100 랭킹", "0 */6 * * *", "kr", "coupang", "category_ranking"),
    ScheduleConfig("us_ranking_6h", "미국 Amazon TOP100 (현지IP)", "0 */6 * * *", "us", "amazon", "category_ranking"),
    ScheduleConfig("jp_ranking_6h", "일본 Amazon TOP100 (현지IP)", "0 */6 * * *", "jp", "amazon", "category_ranking"),

    # Daily: best-seller list, new entrants, review changes
    ScheduleConfig("kr_daily", "국내 베스트셀러 + 신규상품", "0 2 * * *", "kr", "smartstore", "bestseller"),
    ScheduleConfig("us_daily", "미국 베스트셀러 (현지IP/현지언어)", "0 10 * * *", "us", "amazon", "bestseller"),
    ScheduleConfig("jp_daily", "일본 베스트셀러 (현지IP/현지언어)", "0 1 * * *", "jp", "amazon", "bestseller"),
    ScheduleConfig("cn_daily", "중국 1688 인기상품", "0 3 * * *", "cn", "1688", "bestseller"),

    # Twice weekly: competitor detail pages
    ScheduleConfig("kr_competitor", "국내 경쟁사 상세페이지 분석", "0 3 * * 1,4", "kr", "smartstore", "competitor_detail"),
    ScheduleConfig("us_competitor", "미국 경쟁사 상세페이지 (현지IP)", "0 11 * * 2,5", "us", "amazon", "competitor_detail"),

    # Weekly: keyword ad exposure + CPC
    ScheduleConfig("kr_keyword", "국내 키워드 광고현황", "0 4 * * 1", "kr", "smartstore", "keyword_ads"),
    ScheduleConfig("us_keyword", "미국 키워드 광고현황 (현지IP)", "0 12 * * 2", "us", "amazon", "keyword_ads"),

    # Monthly: full seller map
    ScheduleConfig("kr_seller_map", "국내 셀러 전체 맵", "0 1 1 * *", "kr", "smartstore", "seller_map"),
    ScheduleConfig("us_seller_map", "미국 셀러 전체 맵 (현지IP)", "0 9 1 * *", "us", "amazon", "seller_map"),
]


async def _run_crawl_job(config: ScheduleConfig):
    """Execute a scheduled crawl job."""
    from app.crawlers.smartstore import SmartStoreCrawler, CoupangCrawler
    from app.crawlers.amazon import AmazonCrawler
    from app.crawlers.alibaba_1688 import Alibaba1688Crawler

    crawlers = {
        ("smartstore", "kr"): SmartStoreCrawler,
        ("coupang", "kr"): CoupangCrawler,
        ("amazon", "us"): lambda: AmazonCrawler("us"),
        ("amazon", "jp"): lambda: AmazonCrawler("jp"),
        ("amazon", "de"): lambda: AmazonCrawler("de"),
        ("1688", "cn"): Alibaba1688Crawler,
    }
    key = (config.platform, config.region)
    factory = crawlers.get(key)
    if not factory:
        return
    crawler = factory() if callable(factory) else factory
    # In production, this triggers a Celery task with the job parameters
    # For now, log the scheduled execution
    print(f"[Scheduler] Running {config.job_id}: {config.description} ({config.region}/{config.platform})")


def init_scheduler():
    for cfg in SCHEDULES:
        trigger = CronTrigger.from_crontab(cfg.cron, timezone=settings.timezone)
        scheduler.add_job(
            _run_crawl_job,
            trigger=trigger,
            args=[cfg],
            id=cfg.job_id,
            name=cfg.description,
            replace_existing=True,
        )
    scheduler.start()
