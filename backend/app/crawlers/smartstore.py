"""Naver SmartStore / Coupang crawlers with fallback demo data."""

import hashlib
import random
import re
from app.crawlers.base import BaseCrawler

CATEGORY_DEMO_DATA: dict[str, list[dict]] = {
    "이어폰": [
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
    ],
    "액정보호필름": [
        {"name": "스코코 3D 풀커버 강화유리 액정보호필름 2매", "price": 12900, "review_count": 34521, "seller_name": "스코코공식"},
        {"name": "ESR 아이폰15 프로 맥스 강화유리 필름", "price": 15900, "review_count": 18234, "seller_name": "ESR공식"},
        {"name": "슈피겐 갤럭시S24 울트라 네오플렉스 필름", "price": 18900, "review_count": 12456, "seller_name": "슈피겐코리아"},
        {"name": "벨킨 아이폰 울트라글라스 항균 보호필름", "price": 24900, "review_count": 6723, "seller_name": "벨킨공식"},
        {"name": "로랜텍 사생활보호 프라이버시 필름 2매", "price": 8900, "review_count": 28934, "seller_name": "로랜텍공식"},
        {"name": "고부기 갤럭시S24 하이드로겔 풀커버 필름", "price": 6900, "review_count": 42315, "seller_name": "고부기공식"},
        {"name": "일레클 아이폰15 프로 카메라 렌즈 필름", "price": 9900, "review_count": 15678, "seller_name": "일레클공식"},
        {"name": "ZIFRIEND 아이폰 간편부착 가이드 필름", "price": 11900, "review_count": 21345, "seller_name": "지프렌드"},
        {"name": "아이엠듀 갤럭시 지문인식 강화유리 2매", "price": 7900, "review_count": 38912, "seller_name": "아이엠듀"},
        {"name": "블루몬스터 맥북프로 16인치 화면보호필름", "price": 19900, "review_count": 5432, "seller_name": "블루몬스터"},
    ],
    "텀블러": [
        {"name": "스탠리 어드벤처 쿠엔처 텀블러 1.18L", "price": 55000, "review_count": 28456, "seller_name": "스탠리코리아"},
        {"name": "스타벅스 SS 콜드컵 텀블러 710ml", "price": 35000, "review_count": 15234, "seller_name": "스타벅스공식"},
        {"name": "써모스 진공단열 보온보냉 텀블러 500ml", "price": 29000, "review_count": 32456, "seller_name": "써모스코리아"},
        {"name": "락앤락 메트로 텀블러 475ml", "price": 18900, "review_count": 45123, "seller_name": "락앤락공식"},
        {"name": "예티 램블러 20oz 스테인리스 텀블러", "price": 42000, "review_count": 8765, "seller_name": "예티코리아"},
        {"name": "모슈 보온보냉 스텐 텀블러 500ml", "price": 12900, "review_count": 56234, "seller_name": "모슈공식"},
        {"name": "코멧 대용량 보냉 빨대 텀블러 900ml", "price": 9900, "review_count": 67234, "seller_name": "코멧"},
        {"name": "타이거 스테인리스 보온컵 480ml", "price": 32000, "review_count": 11234, "seller_name": "타이거코리아"},
    ],
    "가습기": [
        {"name": "다이슨 Purifier Humidify+Cool PH04", "price": 1190000, "review_count": 3245, "seller_name": "다이슨공식"},
        {"name": "샤오미 스마트미 가습기 2S", "price": 69000, "review_count": 18923, "seller_name": "샤오미코리아"},
        {"name": "발뮤다 레인 기화식 가습기 ERN-1100SD", "price": 549000, "review_count": 4532, "seller_name": "발뮤다코리아"},
        {"name": "쿠쿠 7L 자연기화식 가습기 CH-7312", "price": 89000, "review_count": 12345, "seller_name": "쿠쿠공식"},
        {"name": "미로 완벽세척 가습기 NR08M", "price": 129000, "review_count": 25678, "seller_name": "미로공식"},
        {"name": "듀플렉스 초음파 가습기 3L", "price": 19900, "review_count": 34567, "seller_name": "듀플렉스"},
        {"name": "보네이도 에너지스마트 기화식 가습기", "price": 199000, "review_count": 6789, "seller_name": "보네이도코리아"},
        {"name": "오아 클라우드 대용량 가습기 5L", "price": 29900, "review_count": 48234, "seller_name": "오아공식"},
    ],
}

SELLER_TEMPLATES = [
    "{keyword} 프리미엄 고급형", "{keyword} 가성비 베스트", "{keyword} 신형 업그레이드",
    "{keyword} 2024 신제품", "{keyword} 인기 추천", "{keyword} 대용량 특가",
    "{keyword} 세트 패키지", "{keyword} 프로 에디션",
]
SELLER_NAMES = ["탑셀러", "베스트마켓", "프라임샵", "굿딜스토어", "트렌드몰", "스마트마켓", "올웨이즈", "다이렉트샵"]


def _find_matching_category(keyword: str) -> list[dict] | None:
    for cat_key, products in CATEGORY_DEMO_DATA.items():
        if cat_key in keyword or keyword in cat_key:
            return products
    return None


def _generate_keyword_products(keyword: str, platform: str, region: str) -> list[dict]:
    seed = _keyword_seed(keyword)
    rng = random.Random(seed)
    base_price = (seed % 50 + 1) * 1000
    results = []
    for i in range(10):
        name = SELLER_TEMPLATES[i % len(SELLER_TEMPLATES)].format(keyword=keyword)
        price = int(base_price * rng.uniform(0.5, 3.0))
        review = int(rng.uniform(100, 50000))
        seller = SELLER_NAMES[i % len(SELLER_NAMES)]
        results.append({
            "name": name,
            "price": price,
            "review_count": review,
            "seller_name": seller,
            "platform": platform,
            "region": region,
            "source": "demo",
        })
    return results


def _keyword_seed(keyword: str) -> int:
    return int(hashlib.md5(keyword.encode()).hexdigest()[:8], 16)


def _generate_demo(keyword: str, _templates: list[dict] | None, platform: str, region: str) -> list[dict]:
    matched = _find_matching_category(keyword)
    templates = matched if matched else None

    if templates:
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

    return _generate_keyword_products(keyword, platform, region)


class SmartStoreCrawler(BaseCrawler):
    BASE_URL = "https://search.shopping.naver.com/search/all"
    NAVER_API_URL = "https://openapi.naver.com/v1/search/shop.json"

    def __init__(self):
        super().__init__(region="kr")

    async def crawl(self, target: str, **kwargs) -> list[dict]:
        from app.core.config import settings
        page = kwargs.get("page", 1)

        # Try Naver Shopping API first (if keys configured)
        if settings.naver_api_client_id and settings.naver_api_client_secret:
            try:
                api_results = await self._crawl_naver_api(target, page, settings)
                if api_results:
                    return api_results
            except Exception:
                pass

        # Fallback: scrape directly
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
        return _generate_demo(target, None, "smartstore", "kr")

    async def _crawl_naver_api(self, keyword: str, page: int, settings) -> list[dict]:
        import httpx
        start = (page - 1) * 40 + 1
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                self.NAVER_API_URL,
                params={"query": keyword, "display": 40, "start": start, "sort": "sim"},
                headers={
                    "X-Naver-Client-Id": settings.naver_api_client_id,
                    "X-Naver-Client-Secret": settings.naver_api_client_secret,
                },
            )
            if resp.status_code != 200:
                return []
            data = resp.json()
            items = data.get("items", [])
            results = []
            for item in items:
                name = item.get("title", "").replace("<b>", "").replace("</b>", "")
                price = int(item.get("lprice", 0))
                results.append({
                    "name": name,
                    "price": price,
                    "review_count": 0,
                    "seller_name": item.get("mallName", ""),
                    "platform": "smartstore",
                    "region": "kr",
                    "source": "naver_api",
                    "link": item.get("link", ""),
                    "image": item.get("image", ""),
                    "category": f"{item.get('category1', '')} > {item.get('category2', '')} > {item.get('category3', '')}",
                })
            return results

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
        return _generate_demo(target, None, "coupang", "kr")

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
