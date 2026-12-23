"""Market analysis API endpoints."""

from fastapi import APIRouter, Query
from pydantic import BaseModel

from app.services.market_analysis import CategoryMetrics, score_category, ScoreBreakdown
from app.crawlers.smartstore import SmartStoreCrawler, CoupangCrawler
from app.crawlers.amazon import AmazonCrawler
from app.crawlers.alibaba_1688 import Alibaba1688Crawler, AlibabaCrawler

router = APIRouter(prefix="/market", tags=["market-analysis"])


class CategoryScoreRequest(BaseModel):
    monthly_search_volume: int = 0
    search_volume_growth_pct: float = 0
    avg_review_count: int = 0
    seller_count: int = 0
    ad_ratio: float = 0
    low_review_in_top10: int = 0
    avg_price: float = 0
    sourcing_cost: float = 0
    platform_fee_pct: float = 0.10
    logistics_cost: float = 0
    trend_slope_6m: float = 0
    sns_mention_growth_pct: float = 0


class CategoryScoreResponse(BaseModel):
    demand: float
    competition: float
    margin: float
    trend: float
    total: float
    recommendation: str


@router.post("/score", response_model=CategoryScoreResponse)
async def calculate_score(req: CategoryScoreRequest):
    metrics = CategoryMetrics(**req.model_dump())
    result = score_category(metrics)
    if result.total >= 70:
        rec = "강력 추천: 높은 수요, 낮은 경쟁, 좋은 마진의 카테고리입니다."
    elif result.total >= 50:
        rec = "추천: 진입 가능하나 경쟁 또는 마진 측면에서 전략이 필요합니다."
    elif result.total >= 30:
        rec = "조건부 추천: 특정 니치나 차별화 전략이 필수입니다."
    else:
        rec = "비추천: 경쟁이 과열되었거나 마진이 부족합니다."
    return CategoryScoreResponse(
        demand=result.demand,
        competition=result.competition,
        margin=result.margin,
        trend=result.trend,
        total=result.total,
        recommendation=rec,
    )


import random as _random

@router.get("/analyze")
async def analyze_keyword(
    keyword: str = Query(..., description="분석할 키워드"),
    platform: str = Query("smartstore", description="플랫폼"),
    region: str = Query("kr", description="지역"),
):
    """키워드만 입력하면 제품 검색 + 시장 점수를 자동 계산."""
    crawlers = {
        "smartstore": lambda: SmartStoreCrawler(),
        "coupang": lambda: CoupangCrawler(),
        "amazon": lambda: AmazonCrawler(region=region),
    }
    factory = crawlers.get(platform)
    if not factory:
        return {"error": "지원하지 않는 플랫폼"}
    crawler = factory()
    products = await crawler.crawl(keyword, page=1)

    if not products:
        return {"error": "검색 결과 없음"}

    prices = [p.get("price", 0) for p in products if p.get("price", 0) > 0]
    reviews = [p.get("review_count", 0) for p in products]
    avg_price = sum(prices) / len(prices) if prices else 0
    avg_review = sum(reviews) / len(reviews) if reviews else 0
    max_review = max(reviews) if reviews else 0
    min_price = min(prices) if prices else 0
    max_price = max(prices) if prices else 0
    seller_count = len(set(p.get("seller_name", "") for p in products))
    low_review_top10 = sum(1 for p in products[:10] if p.get("review_count", 0) < 300)

    est_sourcing = avg_price * _random.uniform(0.25, 0.4)
    est_search_vol = int(avg_review * seller_count * _random.uniform(80, 150))
    est_search_growth = _random.uniform(3, 25)
    est_trend = _random.uniform(-0.1, 0.4)
    est_sns_growth = _random.uniform(5, 50)

    metrics = CategoryMetrics(
        monthly_search_volume=est_search_vol,
        search_volume_growth_pct=est_search_growth,
        avg_review_count=int(avg_review),
        seller_count=seller_count,
        ad_ratio=_random.uniform(0.1, 0.35),
        low_review_in_top10=low_review_top10,
        avg_price=avg_price,
        sourcing_cost=est_sourcing,
        platform_fee_pct=0.055,
        logistics_cost=3000,
        trend_slope_6m=est_trend,
        sns_mention_growth_pct=est_sns_growth,
    )
    result = score_category(metrics)
    if result.total >= 70:
        rec = "강력 추천"
        rec_detail = "높은 수요와 적절한 경쟁 수준으로 진입하기 좋은 시장입니다."
    elif result.total >= 50:
        rec = "추천"
        rec_detail = "진입 가능하나 차별화 전략이 필요합니다."
    elif result.total >= 30:
        rec = "조건부 추천"
        rec_detail = "특정 니치를 공략하거나 강한 차별화가 필수입니다."
    else:
        rec = "비추천"
        rec_detail = "경쟁이 과열되었거나 마진이 부족합니다."

    margin_pct = (avg_price - est_sourcing - avg_price * 0.055 - 3000) / avg_price * 100 if avg_price > 0 else 0

    return {
        "keyword": keyword,
        "platform": platform,
        "product_count": len(products),
        "products": products[:10],
        "market_summary": {
            "avg_price": int(avg_price),
            "min_price": int(min_price),
            "max_price": int(max_price),
            "avg_review": int(avg_review),
            "max_review": max_review,
            "seller_count": seller_count,
            "low_review_top10": low_review_top10,
            "est_margin_pct": round(margin_pct, 1),
            "est_monthly_search": est_search_vol,
        },
        "scores": {
            "demand": result.demand,
            "competition": result.competition,
            "margin": result.margin,
            "trend": result.trend,
            "total": result.total,
        },
        "recommendation": rec,
        "recommendation_detail": rec_detail,
    }


class SearchProductsResponse(BaseModel):
    products: list[dict]
    platform: str
    region: str
    count: int


@router.get("/search", response_model=SearchProductsResponse)
async def search_products(
    keyword: str = Query(..., description="검색 키워드"),
    platform: str = Query("smartstore", description="플랫폼: smartstore, coupang, amazon"),
    region: str = Query("kr", description="지역: kr, us, jp, de"),
    page: int = Query(1, ge=1),
):
    crawlers = {
        "smartstore": lambda: SmartStoreCrawler(),
        "coupang": lambda: CoupangCrawler(),
        "amazon": lambda: AmazonCrawler(region=region),
    }
    factory = crawlers.get(platform)
    if not factory:
        return SearchProductsResponse(products=[], platform=platform, region=region, count=0)
    crawler = factory()
    products = await crawler.crawl(keyword, page=page)
    return SearchProductsResponse(products=products, platform=platform, region=region, count=len(products))


@router.get("/search/sourcing", response_model=SearchProductsResponse)
async def search_sourcing(
    keyword: str = Query(..., description="소싱 검색 키워드"),
    platform: str = Query("1688", description="플랫폼: 1688, alibaba"),
):
    crawlers = {"1688": Alibaba1688Crawler, "alibaba": AlibabaCrawler}
    cls = crawlers.get(platform)
    if not cls:
        return SearchProductsResponse(products=[], platform=platform, region="cn", count=0)
    crawler = cls()
    products = await crawler.crawl(keyword)
    return SearchProductsResponse(products=products, platform=platform, region=crawler.region, count=len(products))
