"""1688.com and Alibaba sourcing crawlers."""

import re
from app.crawlers.base import BaseCrawler


class Alibaba1688Crawler(BaseCrawler):
    """Crawler for 1688.com (Chinese domestic wholesale)."""

    BASE_URL = "https://s.1688.com/selloffer/offer_search.htm"

    def __init__(self):
        super().__init__(region="cn")

    async def crawl(self, target: str, **kwargs) -> list[dict]:
        params = {"keywords": target, "n": "y", "spm": "a26352.13672862.searchbox.input"}
        resp = await self._request(self.BASE_URL, params=params)
        if resp.status_code != 200:
            return []
        return self._parse(resp.text)

    def _parse(self, html: str) -> list[dict]:
        products = []
        # 1688 uses a mix of SSR and client-side rendering
        # Look for offer data in page JSON or structured patterns
        pattern = re.compile(
            r'"subject"\s*:\s*"([^"]+)".*?'
            r'"price"\s*:\s*"?([\d.]+)"?.*?'
            r'"quantityBegin"\s*:\s*"?(\d+)"?',
            re.DOTALL,
        )
        for match in pattern.finditer(html):
            products.append({
                "name": match.group(1),
                "unit_price_cny": float(match.group(2)),
                "moq": int(match.group(3)),
                "platform": "1688",
                "region": "cn",
            })
        return products


class AlibabaCrawler(BaseCrawler):
    """Crawler for Alibaba.com (international wholesale)."""

    BASE_URL = "https://www.alibaba.com/trade/search"

    def __init__(self):
        super().__init__(region="us")

    async def crawl(self, target: str, **kwargs) -> list[dict]:
        params = {"SearchText": target, "tab": "all"}
        resp = await self._request(self.BASE_URL, params=params)
        if resp.status_code != 200:
            return []
        return self._parse(resp.text)

    def _parse(self, html: str) -> list[dict]:
        products = []
        blocks = re.split(r'class="list-no-v2-outter', html)
        for block in blocks[1:51]:
            title_m = re.search(r'class="elements-title-normal[^"]*"[^>]*>.*?<a[^>]*>([^<]+)', block, re.DOTALL)
            price_m = re.search(r'\$\s*([\d.]+)\s*-?\s*\$?\s*([\d.]*)', block)
            moq_m = re.search(r'(\d+)\s*(?:Piece|Set|Unit|Pair)', block, re.IGNORECASE)
            supplier_m = re.search(r'class="supplier-name[^"]*"[^>]*>([^<]+)', block)
            if title_m:
                products.append({
                    "name": title_m.group(1).strip(),
                    "unit_price_usd": float(price_m.group(1)) if price_m else 0,
                    "moq": int(moq_m.group(1)) if moq_m else 1,
                    "supplier_name": supplier_m.group(1).strip() if supplier_m else "",
                    "platform": "alibaba",
                    "region": "global",
                })
        return products
