"""Competitor analysis API endpoints."""

from fastapi import APIRouter, HTTPException

from app.services.competitor_scraper import scrape_competitor, search_competitor, analyze_competitor, enrich_with_shopping_api

router = APIRouter(prefix="/competitor", tags=["competitor"])


@router.post("/analyze")
async def analyze_competitor_url(data: dict):
    """Analyze a competitor by URL or product name."""
    url = data.get("url", "").strip()
    if not url:
        raise HTTPException(400, "URL 또는 제품명을 입력해주세요.")

    # Detect if input is a URL or a product name
    is_url = url.startswith("http") or "." in url.split("/")[0]
    if is_url:
        if not url.startswith("http"):
            url = "https://" + url
        product = await scrape_competitor(url)
        # If scraping failed, try searching by URL path segments as keywords
        if not product.product_name:
            product = await search_competitor(url.split("/")[-1].replace("-", " "))
    else:
        # Input is a product name — search directly
        product = await search_competitor(url)

    if not product.product_name:
        raise HTTPException(400, "제품 정보를 가져올 수 없습니다. 제품명을 직접 입력해보세요.")

    # Enrich with Naver Shopping API data for comparison
    competitors = await enrich_with_shopping_api(product.product_name)

    result = analyze_competitor(product)
    if competitors:
        result["competitors"] = competitors[:5]
        avg_price = sum(c["price"] for c in competitors if c["price"]) / max(len([c for c in competitors if c["price"]]), 1)
        result["market"] = {
            "avg_price": round(avg_price),
            "competitor_count": len(competitors),
            "price_range": {
                "min": min((c["price"] for c in competitors if c["price"]), default=0),
                "max": max((c["price"] for c in competitors if c["price"]), default=0),
            },
        }
    return result
