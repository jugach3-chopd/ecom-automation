"""Naver SmartStore / Coupang crawlers with fallback demo data."""

import hashlib
import random
import re
from app.crawlers.base import BaseCrawler

SMARTSTORE_DEMO_PRODUCTS = [
    {"name": "삼성 갤럭시 버즈3 프로 무선 블루투스 이어폰", "price": 229000, "review_count": 12847, "seller_name": "삼성공식스토어"},
    {"name": "에어팟 프로 2세대 MagSafe USB-C", "price": 289000, "review_count": 8932, "seller_name": "Apple공식"},
    {"name": "소니 WF-1000XM5 노이즈캔슬링 이어폰", "price": 279000, "review_count": 6521, "seller_name": "소니스토어"},
    {"name": "JBL TUNE BEAM 무선 블루투스 이어폰", "price": 89000, "review_count": 3245, "seller_name": "JBL공식"},
    {"name": "QCY T13 ANC 블루투스 5.3 무선이어폰", "price": 19900, "review_count": 45231, "seller_name": "QCY공식스토어"},
    {"name": "보스 QuietComfort Ultra Earbuds", "price": 359000, "review_count": 2134, "seller_name": "보스공식"},
    {"name": "샤오미 Redmi Buds 5 Pro ANC", "price": 49900, "review_count": 8765, "seller_name": "샤오미코리아"},
    {"name": "앱코 BEATONIC EF10 무선이어폰", "price": 15900, "review_count": 23456, "seller_name": "앱코공식"},
    {"name": "젠하이저 MOMENTUM True Wireless 4", "price": 299000, "review_count": 1823, "seller_name": "젠하이저코리아"},
    {"name": "1MORE EVO ANC 하이레졸루션 이어폰", "price": 129000, "review_count": 4532, "seller_name": "1MORE공식"},
]

COUPANG_DEMO_PRODUCTS = [
    {"name": "삼성전자 갤럭시 버즈3 프로 SM-R630", "price": 215000, "review_count": 15432, "seller_name": "쿠팡로켓"},
    {"name": "Apple 에어팟 프로 2세대 USB-C", "price": 269000, "review_count": 11234, "seller_name": "쿠팡로켓"},
    {"name": "QCY T13 ANC 무선 블루투스 이어폰", "price": 17900, "review_count": 52341, "seller_name": "쿠팡로켓"},
    {"name": "소니 WF-1000XM5 블루투스 이어폰", "price": 259000, "review_count": 7823, "seller_name": "쿠팡로켓"},
    {"name": "JBL WAVE BEAM 무선이어폰 IP54", "price": 59900, "review_count": 6234, "seller_name": "쿠팡로켓"},
    {"name": "샤오미 Buds 5 Pro 노이즈캔슬링", "price": 44900, "review_count": 9876, "seller_name": "쿠팡로켓"},
    {"name": "앱코 BEATONIC GT10 ANC 이어폰", "price": 29900, "review_count": 18234, "seller_name": "쿠팡로켓"},
    {"name": "보스 QuietComfort Earbuds II", "price": 329000, "review_count": 3421, "seller_name": "쿠팡로켓"},
]


def _keyword_seed(keyword: str) -> int:
    return int(hashlib.md5(keyword.encode()).hexdigest()[:8], 16)


def _generate_demo(keyword: str, templates: list[dict], platform: str, region: str) -> list[dict]:
    seed = _keyword_seed(keyword)
    rng = random.Random(seed)
    results = []
    for t in templates:
        price_var = rng.uniform(0.85, 1.15)
        review_var = rng.uniform(0.7, 1.3)
        results.append({
            "name": t["name"],
            "price": int(t["price"] * price_var),
            "review_count": int(t["review_count"] * review_var),
            "seller_name": t["seller_name"],
            "platform": platform,
            "region": region,
            "source": "demo",
        })
    rng.shuffle(results)
    return results


class SmartStoreCrawler(BaseCrawler):
    BASE_URL = "https://search.shopping.naver.com/search/all"

    def __init__(self):
        super().__init__(region="kr")

    async def crawl(self, target: str, **kwargs) -> list[dict]:
        page = kwargs.get("page", 1)
        sort = kwargs.get("sort", "rel")
        params = {
            "query": target,
            "pagingIndex": page,
            "pagingSize": 40,
            "sort": sort,
            "productSet": "total",
        }
        try:
            resp = await self._request(self.BASE_URL, params=params)
            if resp.status_code == 200:
                parsed = self._parse(resp.text)
                if parsed:
                    return parsed
        except Exception:
            pass
        return _generate_demo(target, SMARTSTORE_DEMO_PRODUCTS, "smartstore", "kr")

    def _parse(self, html: str) -> list[dict]:
        products = []
        pattern = re.compile(
            r'"productTitle"\s*:\s*"([^"]+)".*?'
            r'"price"\s*:\s*"?(\d+)"?.*?'
            r'"reviewCount"\s*:\s*"?(\d+)"?.*?'
            r'"mallName"\s*:\s*"([^"]*)"',
            re.DOTALL,
        )
        for match in pattern.finditer(html):
            products.append({
                "name": match.group(1),
                "price": int(match.group(2)),
                "review_count": int(match.group(3)),
                "seller_name": match.group(4),
                "platform": "smartstore",
                "region": "kr",
                "source": "live",
            })
        return products


class CoupangCrawler(BaseCrawler):
    BASE_URL = "https://www.coupang.com/np/search"

    def __init__(self):
        super().__init__(region="kr")

    async def crawl(self, target: str, **kwargs) -> list[dict]:
        page = kwargs.get("page", 1)
        params = {"q": target, "page": page, "sorter": "scoreDesc"}
        try:
            resp = await self._request(self.BASE_URL, params=params)
            if resp.status_code == 200:
                parsed = self._parse(resp.text)
                if parsed:
                    return parsed
        except Exception:
            pass
        return _generate_demo(target, COUPANG_DEMO_PRODUCTS, "coupang", "kr")

    def _parse(self, html: str) -> list[dict]:
        products = []
        pattern = re.compile(
            r'class="name"\s*>([^<]+)<.*?'
            r'class="price-value"\s*>([^<]+)<.*?'
            r'class="rating-total-count"\s*>\((\d+)\)',
            re.DOTALL,
        )
        for match in pattern.finditer(html):
            price_str = match.group(2).replace(",", "").strip()
            products.append({
                "name": match.group(1).strip(),
                "price": int(price_str) if price_str.isdigit() else 0,
                "review_count": int(match.group(3)),
                "seller_name": "",
                "platform": "coupang",
                "region": "kr",
                "source": "live",
            })
        return products
