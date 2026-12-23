"""Base crawler with proxy rotation and locale emulation."""

import random
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field

import httpx

from app.core.config import settings

LOCALE_CONFIG: dict[str, dict] = {
    "us": {
        "accept_language": "en-US,en;q=0.9",
        "currency": "USD",
        "timezone": "America/New_York",
        "user_agents": [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ],
    },
    "jp": {
        "accept_language": "ja-JP,ja;q=0.9",
        "currency": "JPY",
        "timezone": "Asia/Tokyo",
        "user_agents": [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ],
    },
    "cn": {
        "accept_language": "zh-CN,zh;q=0.9",
        "currency": "CNY",
        "timezone": "Asia/Shanghai",
        "user_agents": [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ],
    },
    "vn": {
        "accept_language": "vi-VN,vi;q=0.9",
        "currency": "VND",
        "timezone": "Asia/Ho_Chi_Minh",
        "user_agents": [
            "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
        ],
    },
    "de": {
        "accept_language": "de-DE,de;q=0.9",
        "currency": "EUR",
        "timezone": "Europe/Berlin",
        "user_agents": [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ],
    },
    "kr": {
        "accept_language": "ko-KR,ko;q=0.9",
        "currency": "KRW",
        "timezone": "Asia/Seoul",
        "user_agents": [
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ],
    },
}


@dataclass
class CrawlStats:
    requests: int = 0
    successes: int = 0
    blocks: int = 0
    captchas: int = 0
    errors: int = 0
    total_time_ms: int = 0


@dataclass
class ProxyConfig:
    region: str
    provider: str = settings.proxy_provider
    _current_ip: str | None = field(default=None, repr=False)
    _cooldown_ips: set[str] = field(default_factory=set, repr=False)

    def get_proxy_url(self) -> str | None:
        zone = settings.proxy_zones.get(self.region)
        if not zone or not settings.proxy_api_key:
            return None
        if self.provider == "brightdata":
            return f"http://brd-customer-{settings.proxy_api_key}-zone-{zone}:@brd.superproxy.io:22225"
        if self.provider == "oxylabs":
            return f"http://customer-{settings.proxy_api_key}-cc-{self.region}:@pr.oxylabs.io:7777"
        return None

    def mark_blocked(self, ip: str) -> None:
        self._cooldown_ips.add(ip)


class BaseCrawler(ABC):
    def __init__(self, region: str = "kr"):
        self.region = region
        self.locale = LOCALE_CONFIG.get(region, LOCALE_CONFIG["kr"])
        self.proxy = ProxyConfig(region=region)
        self.stats = CrawlStats()

    def _headers(self) -> dict[str, str]:
        return {
            "Accept-Language": self.locale["accept_language"],
            "User-Agent": random.choice(self.locale["user_agents"]),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        }

    async def _request(self, url: str, method: str = "GET", **kwargs) -> httpx.Response:
        delay = random.uniform(settings.crawl_request_delay_min, settings.crawl_request_delay_max)
        time.sleep(delay)

        proxy_url = self.proxy.get_proxy_url()
        self.stats.requests += 1
        start = time.monotonic()

        async with httpx.AsyncClient(
            proxy=proxy_url,
            headers=self._headers(),
            timeout=30,
            follow_redirects=True,
        ) as client:
            resp = await client.request(method, url, **kwargs)

        elapsed_ms = int((time.monotonic() - start) * 1000)
        self.stats.total_time_ms += elapsed_ms

        if resp.status_code == 200:
            self.stats.successes += 1
        elif resp.status_code in (403, 429, 503):
            self.stats.blocks += 1
            if proxy_url:
                self.proxy.mark_blocked(proxy_url)
        else:
            self.stats.errors += 1

        return resp

    @abstractmethod
    async def crawl(self, target: str, **kwargs) -> list[dict]:
        ...
