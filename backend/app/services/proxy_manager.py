"""Proxy manager: IP rotation, cooldown, and health monitoring."""

import time
from dataclasses import dataclass, field
from collections import defaultdict

from app.core.config import settings


@dataclass
class IPStats:
    requests_today: int = 0
    last_used: float = 0
    blocks: int = 0
    captchas: int = 0
    cooldown_until: float = 0

    @property
    def is_available(self) -> bool:
        return time.time() > self.cooldown_until and self.requests_today < settings.crawl_max_requests_per_ip_per_day


class ProxyManager:
    def __init__(self):
        self._ip_stats: dict[str, IPStats] = defaultdict(IPStats)
        self._region_pool: dict[str, list[str]] = defaultdict(list)

    def get_proxy(self, region: str) -> str | None:
        zone = settings.proxy_zones.get(region)
        if not zone or not settings.proxy_api_key:
            return None
        if settings.proxy_provider == "brightdata":
            return f"http://brd-customer-{settings.proxy_api_key}-zone-{zone}:@brd.superproxy.io:22225"
        return None

    def record_request(self, ip: str, success: bool, blocked: bool = False, captcha: bool = False) -> None:
        stats = self._ip_stats[ip]
        stats.requests_today += 1
        stats.last_used = time.time()
        if blocked:
            stats.blocks += 1
            stats.cooldown_until = time.time() + 86400  # 24h cooldown
        if captcha:
            stats.captchas += 1

    def get_health_report(self, region: str | None = None) -> dict:
        report: dict[str, dict] = {}
        for ip, stats in self._ip_stats.items():
            total = stats.requests_today
            if total == 0:
                continue
            block_rate = stats.blocks / total
            captcha_rate = stats.captchas / total
            report[ip] = {
                "requests": total,
                "block_rate": round(block_rate, 3),
                "captcha_rate": round(captcha_rate, 3),
                "available": stats.is_available,
                "alert": captcha_rate > settings.captcha_alert_threshold,
            }
        return report

    def reset_daily_counts(self) -> None:
        for stats in self._ip_stats.values():
            stats.requests_today = 0
            stats.blocks = 0
            stats.captchas = 0


proxy_manager = ProxyManager()
