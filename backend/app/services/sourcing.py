"""Sourcing module: price comparison and margin simulation."""

from dataclasses import dataclass

EXCHANGE_RATES = {"CNY": 185.0, "USD": 1380.0, "JPY": 9.2, "EUR": 1500.0, "VND": 0.057, "KRW": 1.0}
PLATFORM_FEES = {"smartstore": 0.055, "coupang": 0.108, "11st": 0.12, "amazon_us": 0.15}


@dataclass
class SourcingCandidate:
    product_name: str
    source_platform: str
    unit_price: float
    unit_price_currency: str
    moq: int
    lead_time_days: int
    shipping_cost_krw: float
    supplier_name: str
    supplier_trust_score: float


@dataclass
class MarginSimulation:
    selling_price_krw: float
    sourcing_cost_krw: float
    platform_fee_krw: float
    logistics_cost_krw: float
    ad_cost_krw: float
    net_profit_krw: float
    margin_pct: float
    scenario: str  # conservative, base, optimistic


def to_krw(amount: float, currency: str) -> float:
    return amount * EXCHANGE_RATES.get(currency, 1.0)


def simulate_margin(
    selling_price_krw: float,
    sourcing_cost_krw: float,
    platform: str = "smartstore",
    logistics_cost_krw: float = 3000,
    ad_cost_ratio: float = 0.10,
) -> list[MarginSimulation]:
    fee_rate = PLATFORM_FEES.get(platform, 0.10)
    scenarios = [
        ("conservative", 0.8, 1.15),  # 80% of expected sales, 15% higher costs
        ("base", 1.0, 1.0),
        ("optimistic", 1.2, 0.90),
    ]
    results = []
    for name, sales_mult, cost_mult in scenarios:
        actual_price = selling_price_krw * sales_mult
        actual_sourcing = sourcing_cost_krw * cost_mult
        platform_fee = actual_price * fee_rate
        ad_cost = actual_price * ad_cost_ratio
        logistics = logistics_cost_krw * cost_mult
        net = actual_price - actual_sourcing - platform_fee - logistics - ad_cost
        margin = net / actual_price if actual_price > 0 else 0
        results.append(MarginSimulation(
            selling_price_krw=round(actual_price),
            sourcing_cost_krw=round(actual_sourcing),
            platform_fee_krw=round(platform_fee),
            logistics_cost_krw=round(logistics),
            ad_cost_krw=round(ad_cost),
            net_profit_krw=round(net),
            margin_pct=round(margin * 100, 1),
            scenario=name,
        ))
    return results


def compare_sources(candidates: list[SourcingCandidate], selling_price_krw: float) -> list[dict]:
    """Compare sourcing candidates and rank by margin."""
    ranked = []
    for c in candidates:
        cost_krw = to_krw(c.unit_price, c.unit_price_currency) + c.shipping_cost_krw
        sims = simulate_margin(selling_price_krw, cost_krw)
        base = next(s for s in sims if s.scenario == "base")
        ranked.append({
            "candidate": c,
            "cost_krw": round(cost_krw),
            "margin_pct": base.margin_pct,
            "net_profit_krw": base.net_profit_krw,
            "simulations": sims,
        })
    ranked.sort(key=lambda x: x["margin_pct"], reverse=True)
    return ranked
