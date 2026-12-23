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
