"""Market analysis API endpoints — advanced version."""

import csv
import io
import json
from datetime import datetime
from urllib.parse import quote

from fastapi import APIRouter, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import select, desc

from pydantic import BaseModel

from app.core.database import async_session
from app.models.analysis_history import AnalysisHistory
from app.services.market_analysis import (
    CategoryMetrics,
    score_category,
    ScoreBreakdown,
    analyze_price_distribution,
    analyze_competitors,
    generate_entry_strategy,
    suggest_related_keywords,
)
from app.crawlers.smartstore import SmartStoreCrawler, CoupangCrawler
from app.crawlers.amazon import AmazonCrawler
from app.crawlers.alibaba_1688 import Alibaba1688Crawler, AlibabaCrawler

router = APIRouter(prefix="/market", tags=["market-analysis"])


PLATFORM_FEES = {
    "smartstore": 0.055,
    "coupang": 0.108,
    "amazon": 0.15,
}


def _is_demo(products: list[dict]) -> bool:
    """Crawlers fall back to made-up sample products when a site blocks them."""
    return any(p.get("source") == "demo" for p in products)


def _attachment(filename: str) -> dict[str, str]:
    # Headers are Latin-1 only, so a Korean name goes in the RFC 5987 form.
    return {"Content-Disposition": f"attachment; filename=\"export\"; filename*=UTF-8''{quote(filename, safe='')}"}


@router.get("/analyze")
async def analyze_keyword(
    keyword: str = Query(..., description="분석할 키워드"),
    platform: str = Query("smartstore", description="플랫폼"),
    region: str = Query("kr", description="지역"),
):
    """Full market analysis: scores + price distribution + competitors + entry strategy."""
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

    # --- Derive metrics from actual data (no random) ---
    prices = [p.get("price", 0) for p in products if p.get("price", 0) > 0]
    reviews = [p.get("review_count", 0) for p in products]
    avg_price = sum(prices) / len(prices) if prices else 0
    avg_review = sum(reviews) / len(reviews) if reviews else 0
    max_review = max(reviews) if reviews else 0
    min_price = min(prices) if prices else 0
    max_price = max(prices) if prices else 0
    total_reviews = sum(reviews)
    seller_names = set(p.get("seller_name", "") for p in products)
    seller_count = len([s for s in seller_names if s])

    low_review_top10 = sum(1 for p in products[:10] if p.get("review_count", 0) < 300)

    # Estimate search volume from review density (more reliable than random)
    # Logic: high review count = high search volume (conversion rate ~2-5%)
    est_search_vol = int(total_reviews * 15)  # ~15x total reviews as monthly search
    est_search_growth = _estimate_growth_from_reviews(products)

    # Estimate sourcing cost from median price
    median_price = sorted(prices)[len(prices) // 2] if prices else 0
    fee_rate = PLATFORM_FEES.get(platform, 0.1)
    est_sourcing = median_price * 0.35  # Typical 35% of selling price

    # Ad ratio from price distribution
    premium_count = sum(1 for p in prices if p > avg_price * 1.3)
    ad_ratio = premium_count / len(products) if products else 0

    # Trend: derive from review distribution (newer products = growing market)
    low_review_pct = sum(1 for r in reviews if r < 100) / len(reviews) if reviews else 0
    trend_slope = low_review_pct * 0.5 - 0.1  # Many new products = growing

    metrics = CategoryMetrics(
        monthly_search_volume=est_search_vol,
        search_volume_growth_pct=est_search_growth,
        avg_review_count=int(avg_review),
        seller_count=seller_count,
        ad_ratio=ad_ratio,
        low_review_in_top10=low_review_top10,
        avg_price=avg_price,
        sourcing_cost=est_sourcing,
        platform_fee_pct=fee_rate,
        logistics_cost=3000,
        trend_slope_6m=trend_slope,
        sns_mention_growth_pct=min(est_search_growth * 2, 50),
    )
    scores = score_category(metrics)

    # --- Advanced analyses ---
    price_dist = analyze_price_distribution(products)
    competitors = analyze_competitors(products)
    entry_strategy = generate_entry_strategy(
        products, scores, price_dist, competitors, keyword, platform
    )
    related_keywords = suggest_related_keywords(keyword, products)

    # Recommendation
    if scores.total >= 70:
        rec, rec_detail = "강력 추천", "높은 수요와 적절한 경쟁 수준으로 진입하기 좋은 시장입니다."
    elif scores.total >= 50:
        rec, rec_detail = "추천", "진입 가능하나 차별화 전략이 필요합니다."
    elif scores.total >= 30:
        rec, rec_detail = "조건부 추천", "특정 니치를 공략하거나 강한 차별화가 필수입니다."
    else:
        rec, rec_detail = "비추천", "경쟁이 과열되었거나 마진이 부족합니다."

    margin_pct = (avg_price - est_sourcing - avg_price * fee_rate - 3000) / avg_price * 100 if avg_price > 0 else 0

    # Save to history
    try:
        result_data = {
            "scores": {"demand": scores.demand, "competition": scores.competition, "margin": scores.margin, "trend": scores.trend, "total": scores.total},
            "recommendation": rec,
            "market_summary": {"avg_price": int(avg_price), "median_price": int(median_price), "seller_count": seller_count, "avg_review": int(avg_review), "est_margin_pct": round(margin_pct, 1)},
        }
        async with async_session() as session:
            history = AnalysisHistory(
                keyword=keyword, platform=platform, region=region,
                total_score=scores.total, demand_score=scores.demand,
                competition_score=scores.competition, margin_score=scores.margin,
                trend_score=scores.trend, recommendation=rec,
                avg_price=int(avg_price), median_price=int(median_price),
                product_count=len(products), seller_count=seller_count,
                avg_review=int(avg_review), est_margin_pct=round(margin_pct, 1),
                result_json=json.dumps(result_data, ensure_ascii=False),
            )
            session.add(history)
            await session.commit()
    except Exception:
        pass

    return {
        "keyword": keyword,
        "platform": platform,
        "product_count": len(products),
        "is_demo": _is_demo(products),
        "products": products[:20],
        "market_summary": {
            "avg_price": int(avg_price),
            "median_price": int(median_price),
            "min_price": int(min_price),
            "max_price": int(max_price),
            "avg_review": int(avg_review),
            "max_review": max_review,
            "total_reviews": total_reviews,
            "seller_count": seller_count,
            "low_review_top10": low_review_top10,
            "est_margin_pct": round(margin_pct, 1),
            "est_monthly_search": est_search_vol,
            "platform_fee_pct": round(fee_rate * 100, 1),
        },
        "scores": {
            "demand": scores.demand,
            "competition": scores.competition,
            "margin": scores.margin,
            "trend": scores.trend,
            "total": scores.total,
        },
        "recommendation": rec,
        "recommendation_detail": rec_detail,
        "price_distribution": price_dist,
        "competitor_analysis": competitors,
        "entry_strategy": entry_strategy,
        "related_keywords": related_keywords,
    }


def _estimate_growth_from_reviews(products: list[dict]) -> float:
    """Estimate growth from review distribution pattern."""
    reviews = [p.get("review_count", 0) for p in products]
    if not reviews:
        return 0
    # Many products with low reviews = new entrants = growing market
    low_count = sum(1 for r in reviews if r < 500)
    ratio = low_count / len(reviews)
    return round(ratio * 30, 1)  # 0~30% growth estimate


# --- Legacy endpoints preserved ---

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
        rec = "강력 추천"
    elif result.total >= 50:
        rec = "추천"
    elif result.total >= 30:
        rec = "조건부 추천"
    else:
        rec = "비추천"
    return CategoryScoreResponse(
        demand=result.demand, competition=result.competition,
        margin=result.margin, trend=result.trend,
        total=result.total, recommendation=rec,
    )


class SearchProductsResponse(BaseModel):
    products: list[dict]
    platform: str
    region: str
    count: int


@router.get("/search", response_model=SearchProductsResponse)
async def search_products(
    keyword: str = Query(...),
    platform: str = Query("smartstore"),
    region: str = Query("kr"),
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
    keyword: str = Query(...),
    platform: str = Query("1688"),
):
    crawlers = {"1688": Alibaba1688Crawler, "alibaba": AlibabaCrawler}
    cls = crawlers.get(platform)
    if not cls:
        return SearchProductsResponse(products=[], platform=platform, region="cn", count=0)
    crawler = cls()
    products = await crawler.crawl(keyword)
    return SearchProductsResponse(products=products, platform=platform, region=crawler.region, count=len(products))


@router.get("/history")
async def get_analysis_history(
    keyword: str = Query(None, description="키워드 필터"),
    limit: int = Query(20, ge=1, le=100),
):
    """Get past analysis history."""
    async with async_session() as session:
        query = select(AnalysisHistory).order_by(desc(AnalysisHistory.created_at)).limit(limit)
        if keyword:
            query = select(AnalysisHistory).where(
                AnalysisHistory.keyword.contains(keyword)
            ).order_by(desc(AnalysisHistory.created_at)).limit(limit)
        result = await session.execute(query)
        rows = result.scalars().all()
        return [
            {
                "id": r.id,
                "keyword": r.keyword,
                "platform": r.platform,
                "total_score": r.total_score,
                "recommendation": r.recommendation,
                "avg_price": r.avg_price,
                "product_count": r.product_count,
                "seller_count": r.seller_count,
                "est_margin_pct": r.est_margin_pct,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]


@router.delete("/history/{history_id}")
async def delete_history(history_id: int):
    async with async_session() as session:
        result = await session.execute(select(AnalysisHistory).where(AnalysisHistory.id == history_id))
        row = result.scalar_one_or_none()
        if row:
            await session.delete(row)
            await session.commit()
            return {"deleted": True}
        return {"deleted": False}


@router.get("/export")
async def export_analysis(
    keyword: str = Query(...),
    platform: str = Query("smartstore"),
    region: str = Query("kr"),
    format: str = Query("csv", description="csv or json"),
):
    """Export a full analysis result as CSV or JSON."""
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
    median_price = sorted(prices)[len(prices) // 2] if prices else 0
    seller_names = set(p.get("seller_name", "") for p in products)
    seller_count = len([s for s in seller_names if s])
    fee_rate = PLATFORM_FEES.get(platform, 0.1)
    est_sourcing = median_price * 0.35
    margin_pct = (avg_price - est_sourcing - avg_price * fee_rate - 3000) / avg_price * 100 if avg_price > 0 else 0

    if format == "json":
        export_data = {
            "keyword": keyword,
            "platform": platform,
            "is_demo": _is_demo(products),
            "exported_at": datetime.utcnow().isoformat(),
            "summary": {
                "avg_price": int(avg_price),
                "median_price": int(median_price),
                "seller_count": seller_count,
                "product_count": len(products),
                "est_margin_pct": round(margin_pct, 1),
            },
            "products": [
                {
                    "rank": i + 1,
                    "name": p.get("name", ""),
                    "price": p.get("price", 0),
                    "review_count": p.get("review_count", 0),
                    "seller_name": p.get("seller_name", ""),
                    "link": p.get("link", ""),
                }
                for i, p in enumerate(products)
            ],
        }
        json_bytes = json.dumps(export_data, ensure_ascii=False, indent=2).encode("utf-8")
        return StreamingResponse(
            io.BytesIO(json_bytes),
            media_type="application/json",
            headers=_attachment(f"{keyword}_{platform}_analysis.json"),
        )

    buf = io.StringIO()
    writer = csv.writer(buf)
    if _is_demo(products):
        writer.writerow(["※ 실제 판매 데이터가 아닌 예시 데이터입니다"])
    writer.writerow(["순위", "상품명", "가격", "리뷰수", "셀러", "링크"])
    for i, p in enumerate(products):
        writer.writerow([
            i + 1,
            p.get("name", ""),
            p.get("price", 0),
            p.get("review_count", 0),
            p.get("seller_name", ""),
            p.get("link", ""),
        ])
    writer.writerow([])
    writer.writerow(["요약"])
    writer.writerow(["키워드", keyword])
    writer.writerow(["플랫폼", platform])
    writer.writerow(["평균가", int(avg_price)])
    writer.writerow(["중간가", int(median_price)])
    writer.writerow(["셀러수", seller_count])
    writer.writerow(["추정마진율", f"{round(margin_pct, 1)}%"])

    csv_bytes = buf.getvalue().encode("utf-8-sig")
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers=_attachment(f"{keyword}_{platform}_analysis.csv"),
    )


@router.get("/compare")
async def compare_keywords(
    keywords: str = Query(..., description="쉼표로 구분된 키워드 목록"),
    platform: str = Query("smartstore"),
    region: str = Query("kr"),
):
    """Compare multiple keywords side by side."""
    keyword_list = [k.strip() for k in keywords.split(",") if k.strip()][:5]
    if len(keyword_list) < 2:
        return {"error": "2개 이상의 키워드를 입력해주세요"}

    crawlers = {
        "smartstore": lambda: SmartStoreCrawler(),
        "coupang": lambda: CoupangCrawler(),
        "amazon": lambda: AmazonCrawler(region=region),
    }
    factory = crawlers.get(platform)
    if not factory:
        return {"error": "지원하지 않는 플랫폼"}

    results = []
    for kw in keyword_list:
        crawler = factory()
        products = await crawler.crawl(kw, page=1)
        if not products:
            results.append({"keyword": kw, "error": "검색 결과 없음"})
            continue

        prices = [p.get("price", 0) for p in products if p.get("price", 0) > 0]
        reviews = [p.get("review_count", 0) for p in products]
        avg_price = sum(prices) / len(prices) if prices else 0
        avg_review = sum(reviews) / len(reviews) if reviews else 0
        median_price = sorted(prices)[len(prices) // 2] if prices else 0
        seller_names = set(p.get("seller_name", "") for p in products)
        seller_count = len([s for s in seller_names if s])
        fee_rate = PLATFORM_FEES.get(platform, 0.1)
        est_sourcing = median_price * 0.35
        low_review_top10 = sum(1 for p in products[:10] if p.get("review_count", 0) < 300)
        total_reviews = sum(reviews)
        est_search_vol = int(total_reviews * 15)
        est_search_growth = _estimate_growth_from_reviews(products)
        ad_ratio = sum(1 for p in prices if p > avg_price * 1.3) / len(products) if products else 0
        low_review_pct = sum(1 for r in reviews if r < 100) / len(reviews) if reviews else 0
        trend_slope = low_review_pct * 0.5 - 0.1

        metrics = CategoryMetrics(
            monthly_search_volume=est_search_vol,
            search_volume_growth_pct=est_search_growth,
            avg_review_count=int(avg_review),
            seller_count=seller_count,
            ad_ratio=ad_ratio,
            low_review_in_top10=low_review_top10,
            avg_price=avg_price,
            sourcing_cost=est_sourcing,
            platform_fee_pct=fee_rate,
            logistics_cost=3000,
            trend_slope_6m=trend_slope,
            sns_mention_growth_pct=min(est_search_growth * 2, 50),
        )
        scores = score_category(metrics)
        margin_pct = (avg_price - est_sourcing - avg_price * fee_rate - 3000) / avg_price * 100 if avg_price > 0 else 0

        if scores.total >= 70:
            rec = "강력 추천"
        elif scores.total >= 50:
            rec = "추천"
        elif scores.total >= 30:
            rec = "조건부 추천"
        else:
            rec = "비추천"

        results.append({
            "keyword": kw,
            "scores": {"demand": scores.demand, "competition": scores.competition, "margin": scores.margin, "trend": scores.trend, "total": scores.total},
            "recommendation": rec,
            "avg_price": int(avg_price),
            "median_price": int(median_price),
            "product_count": len(products),
            "seller_count": seller_count,
            "avg_review": int(avg_review),
            "est_margin_pct": round(margin_pct, 1),
            "est_monthly_search": est_search_vol,
            "is_demo": _is_demo(products),
        })

    best = max((r for r in results if "error" not in r), key=lambda r: r["scores"]["total"], default=None)
    return {
        "keywords": keyword_list,
        "platform": platform,
        "results": results,
        "best_keyword": best["keyword"] if best else None,
        "best_score": best["scores"]["total"] if best else 0,
    }
