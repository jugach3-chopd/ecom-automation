"""Sourcing API endpoints."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.services.sourcing import (
    SourcingCandidate,
    simulate_margin,
    compare_sources,
    to_krw,
    MarginSimulation,
)

router = APIRouter(prefix="/sourcing", tags=["sourcing"])


class MarginRequest(BaseModel):
    selling_price_krw: float
    sourcing_cost_krw: float
    platform: str = "smartstore"
    logistics_cost_krw: float = 3000
    ad_cost_ratio: float = 0.10


class MarginResponse(BaseModel):
    simulations: list[dict]


@router.post("/margin", response_model=MarginResponse)
async def calc_margin(req: MarginRequest):
    sims = simulate_margin(
        selling_price_krw=req.selling_price_krw,
        sourcing_cost_krw=req.sourcing_cost_krw,
        platform=req.platform,
        logistics_cost_krw=req.logistics_cost_krw,
        ad_cost_ratio=req.ad_cost_ratio,
    )
    return MarginResponse(simulations=[s.__dict__ for s in sims])


class CompareRequest(BaseModel):
    selling_price_krw: float
    candidates: list[dict]


@router.post("/compare")
async def compare(req: CompareRequest):
    cands = []
    for c in req.candidates:
        cands.append(SourcingCandidate(
            product_name=c.get("product_name", ""),
            source_platform=c.get("source_platform", ""),
            unit_price=c.get("unit_price", 0),
            unit_price_currency=c.get("unit_price_currency", "CNY"),
            moq=c.get("moq", 1),
            lead_time_days=c.get("lead_time_days", 7),
            shipping_cost_krw=c.get("shipping_cost_krw", 0),
            supplier_name=c.get("supplier_name", ""),
            supplier_trust_score=c.get("supplier_trust_score", 50),
        ))
    ranked = compare_sources(cands, req.selling_price_krw)
    # Serialize
    for r in ranked:
        r["candidate"] = r["candidate"].__dict__
        r["simulations"] = [s.__dict__ for s in r["simulations"]]
    return {"ranked": ranked}
