"""Proxy health monitoring API."""

from fastapi import APIRouter

from app.services.proxy_manager import proxy_manager

router = APIRouter(prefix="/proxy", tags=["proxy"])


@router.get("/health")
async def proxy_health(region: str | None = None):
    report = proxy_manager.get_health_report(region)
    alerts = [ip for ip, r in report.items() if r.get("alert")]
    return {
        "total_ips": len(report),
        "available": sum(1 for r in report.values() if r["available"]),
        "alerts": alerts,
        "details": report,
    }
