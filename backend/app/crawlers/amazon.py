"""Amazon Best Sellers crawler with regional IP support and fallback demo."""

import hashlib
import random
import re
from app.crawlers.base import BaseCrawler

AMAZON_DOMAINS = {
    "us": "www.amazon.com",
    "jp": "www.amazon.co.jp",
    "de": "www.amazon.de",
}

AMAZON_DEMO_US = [
    {"name": "Samsung Galaxy Buds3 Pro Wireless Bluetooth Earbuds", "price": 249, "review_count": 15432, "rating": 4.5},
    {"name": "Apple AirPods Pro 2nd Gen with USB-C MagSafe", "price": 189, "review_count": 89234, "rating": 4.7},
    {"name": "Sony WF-1000XM5 Noise Cancelling Earbuds", "price": 278, "review_count": 12345, "rating": 4.4},
    {"name": "JBL Tune Beam True Wireless ANC Earbuds", "price": 49, "review_count": 23456, "rating": 4.3},
    {"name": "Bose QuietComfort Ultra Earbuds", "price": 299, "review_count": 8765, "rating": 4.6},
    {"name": "Jabra Elite 10 Gen 2 Wireless ANC", "price": 279, "review_count": 5432, "rating": 4.4},
    {"name": "Sennheiser MOMENTUM True Wireless 4", "price": 299, "review_count": 3245, "rating": 4.5},
    {"name": "Anker Soundcore Liberty 4 NC Earbuds", "price": 79, "review_count": 34567, "rating": 4.4},
]

AMAZON_DEMO_JP = [
    {"name": "ソニー WF-1000XM5 ワイヤレスイヤホン ノイキャン", "price": 36000, "review_count": 8234, "rating": 4.5},
    {"name": "Apple AirPods Pro 第2世代 USB-C MagSafe", "price": 35800, "review_count": 45678, "rating": 4.7},
    {"name": "Samsung Galaxy Buds3 Pro ワイヤレスイヤホン", "price": 29800, "review_count": 6543, "rating": 4.4},
    {"name": "JBL TUNE BEAM 完全ワイヤレスイヤホン ANC", "price": 8900, "review_count": 12345, "rating": 4.3},
    {"name": "Anker Soundcore Liberty 4 NC ノイキャン", "price": 9980, "review_count": 23456, "rating": 4.4},
]


def _generate_amazon_demo(keyword: str, templates: list[dict], region: str) -> list[dict]:
    seed = int(hashlib.md5(keyword.encode()).hexdigest()[:8], 16)
    rng = random.Random(seed)
    results = []
    for t in templates:
        price_var = rng.uniform(0.9, 1.1)
        review_var = rng.uniform(0.8, 1.2)
        results.append({
            "name": t["name"],
            "price": int(t["price"] * price_var),
            "review_count": int(t["review_count"] * review_var),
            "rating": round(t["rating"] + rng.uniform(-0.2, 0.2), 1),
            "external_id": f"B0{rng.randint(10000000, 99999999)}",
            "platform": "amazon",
            "region": region,
            "source": "demo",
        })
    rng.shuffle(results)
    return results


class AmazonCrawler(BaseCrawler):
    def __init__(self, region: str = "us"):
        super().__init__(region=region)
        self.domain = AMAZON_DOMAINS.get(region, "www.amazon.com")

    async def crawl(self, target: str, **kwargs) -> list[dict]:
        if target.startswith("/"):
            url = f"https://{self.domain}{target}"
            try:
                resp = await self._request(url)
                if resp.status_code == 200:
                    parsed = self._parse_bestseller(resp.text)
                    if parsed:
                        return parsed
            except Exception:
                pass
        else:
            url = f"https://{self.domain}/s"
            params = {"k": target}
            try:
                resp = await self._request(url, params=params)
                if resp.status_code == 200:
                    parsed = self._parse_search(resp.text)
                    if parsed:
                        return parsed
            except Exception:
                pass

        demos = {"us": AMAZON_DEMO_US, "jp": AMAZON_DEMO_JP}
        templates = demos.get(self.region, AMAZON_DEMO_US)
        return _generate_amazon_demo(target, templates, self.region)

    def _parse_search(self, html: str) -> list[dict]:
        products = []
        blocks = re.split(r'data-component-type="s-search-result"', html)
        for block in blocks[1:51]:
            title_m = re.search(r'<span[^>]*class="a-text-normal"[^>]*>\s*<span[^>]*>([^<]+)', block)
            price_m = re.search(r'class="a-price-whole">([^<]+)', block)
            review_m = re.search(r'aria-label="([0-9,]+) ratings?"', block)
            rating_m = re.search(r'aria-label="(\d+\.?\d*) out of 5', block)
            asin_m = re.search(r'data-asin="(\w{10})"', block)
            if title_m:
                price_str = (price_m.group(1) if price_m else "0").replace(",", "").replace(".", "").strip()
                products.append({
                    "name": title_m.group(1).strip(),
                    "price": int(price_str) if price_str.isdigit() else 0,
                    "review_count": int(review_m.group(1).replace(",", "")) if review_m else 0,
                    "rating": float(rating_m.group(1)) if rating_m else 0,
                    "external_id": asin_m.group(1) if asin_m else "",
                    "platform": "amazon",
                    "region": self.region,
                    "source": "live",
                })
        return products

    def _parse_bestseller(self, html: str) -> list[dict]:
        products = []
        items = re.findall(r'id="p13n-asin-index-(\d+)"(.*?)(?=id="p13n-asin-index-|\Z)', html, re.DOTALL)
        for rank, block in items[:100]:
            title_m = re.search(r'class="_cDEzb_p13n-sc-css-line-clamp[^"]*">([^<]+)', block)
            price_m = re.search(r'class="p13n-sc-price">\$?([\d,.]+)', block)
            review_m = re.search(r'aria-label="([0-9,]+)"', block)
            if title_m:
                products.append({
                    "name": title_m.group(1).strip(),
                    "price": float(price_m.group(1).replace(",", "")) if price_m else 0,
                    "review_count": int(review_m.group(1).replace(",", "")) if review_m else 0,
                    "sales_rank": int(rank) + 1,
                    "platform": "amazon",
                    "region": self.region,
                    "source": "live",
                })
        return products
