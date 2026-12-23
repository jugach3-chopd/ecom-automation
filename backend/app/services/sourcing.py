"""Sourcing module: price comparison, margin simulation, breakeven analysis."""

from dataclasses import dataclass
import math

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
    scenario: str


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
        ("conservative", 0.85, 1.1),
        ("base", 1.0, 1.0),
        ("optimistic", 1.15, 0.9),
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


# --- Advanced functions ---

def full_margin_analysis(
    selling_price: float,
    sourcing_cost: float,
    platform: str,
    logistics: float = 3000,
    ad_ratio: float = 0.10,
    monthly_sales: int = 100,
    initial_inventory: int = 100,
) -> dict:
    """Comprehensive margin analysis with breakeven, volume, and cost structure."""
    fee_rate = PLATFORM_FEES.get(platform, 0.1)

    # Base simulation
    sims = simulate_margin(selling_price, sourcing_cost, platform, logistics, ad_ratio)
    base = next(s for s in sims if s.scenario == "base")

    # Cost structure breakdown
    total_cost = sourcing_cost + selling_price * fee_rate + logistics + selling_price * ad_ratio
    cost_structure = {
        "sourcing": {"amount": round(sourcing_cost), "pct": round(sourcing_cost / selling_price * 100, 1)},
        "platform_fee": {"amount": round(selling_price * fee_rate), "pct": round(fee_rate * 100, 1)},
        "logistics": {"amount": round(logistics), "pct": round(logistics / selling_price * 100, 1)},
        "ad_cost": {"amount": round(selling_price * ad_ratio), "pct": round(ad_ratio * 100, 1)},
        "total_cost": {"amount": round(total_cost), "pct": round(total_cost / selling_price * 100, 1)},
        "net_profit": {"amount": round(selling_price - total_cost), "pct": round((selling_price - total_cost) / selling_price * 100, 1)},
    }

    # Breakeven analysis
    fixed_costs = initial_inventory * sourcing_cost  # Initial inventory purchase
    variable_cost_per_unit = selling_price * fee_rate + logistics + selling_price * ad_ratio
    contribution_per_unit = selling_price - sourcing_cost - variable_cost_per_unit
    breakeven_units = math.ceil(fixed_costs / contribution_per_unit) if contribution_per_unit > 0 else 0
    breakeven_days = math.ceil(breakeven_units / (monthly_sales / 30)) if monthly_sales > 0 else 0
    breakeven_revenue = breakeven_units * selling_price

    breakeven = {
        "units": breakeven_units,
        "days": breakeven_days,
        "revenue": round(breakeven_revenue),
        "initial_investment": round(fixed_costs),
        "contribution_per_unit": round(contribution_per_unit),
    }

    # Volume pricing simulation
    volumes = [50, 100, 200, 500, 1000]
    volume_analysis = []
    for vol in volumes:
        # Bulk discount: more volume → lower unit cost
        discount = min(vol / 1000 * 0.15, 0.15)  # up to 15% discount
        adj_sourcing = sourcing_cost * (1 - discount)
        adj_logistics = logistics * (1 - min(discount * 0.5, 0.05))  # slight logistics discount
        total = selling_price - adj_sourcing - selling_price * fee_rate - adj_logistics - selling_price * ad_ratio
        margin = total / selling_price * 100 if selling_price > 0 else 0
        volume_analysis.append({
            "quantity": vol,
            "unit_sourcing": round(adj_sourcing),
            "discount_pct": round(discount * 100, 1),
            "net_profit_per_unit": round(total),
            "margin_pct": round(margin, 1),
            "total_profit": round(total * vol),
            "total_investment": round(adj_sourcing * vol),
        })

    # Target margin reverse calculation
    target_margins = [20, 30, 40, 50]
    target_prices = []
    for tm in target_margins:
        # selling_price - sourcing - selling_price*fee - logistics - selling_price*ad = selling_price * tm/100
        # selling_price * (1 - fee - ad - tm/100) = sourcing + logistics
        denom = 1 - fee_rate - ad_ratio - tm / 100
        if denom > 0:
            needed_price = (sourcing_cost + logistics) / denom
            target_prices.append({
                "target_margin_pct": tm,
                "required_selling_price": round(needed_price),
                "feasible": needed_price < selling_price * 2,
            })
        # Also: given selling price, what's max sourcing cost?
        max_sourcing = selling_price * (1 - fee_rate - ad_ratio - tm / 100) - logistics
        target_prices[-1]["max_sourcing_cost"] = round(max(max_sourcing, 0))

    # Monthly/annual projections
    monthly_revenue = selling_price * monthly_sales
    monthly_profit = base.net_profit_krw * monthly_sales
    projections = {
        "monthly": {
            "sales_count": monthly_sales,
            "revenue": round(monthly_revenue),
            "cost": round((total_cost) * monthly_sales),
            "profit": round(monthly_profit),
        },
        "quarterly": {
            "sales_count": monthly_sales * 3,
            "revenue": round(monthly_revenue * 3),
            "profit": round(monthly_profit * 3),
        },
        "annual": {
            "sales_count": monthly_sales * 12,
            "revenue": round(monthly_revenue * 12),
            "profit": round(monthly_profit * 12),
        },
    }

    # Competitive pricing analysis
    pricing_tiers = []
    for name, multiplier in [("저가 공격", 0.8), ("시장 평균", 1.0), ("프리미엄", 1.3), ("하이엔드", 1.6)]:
        p = selling_price * multiplier
        net = p - sourcing_cost - p * fee_rate - logistics - p * ad_ratio
        m = net / p * 100 if p > 0 else 0
        pricing_tiers.append({
            "strategy": name,
            "price": round(p),
            "margin_pct": round(m, 1),
            "net_profit": round(net),
            "viable": m >= 15,
        })

    return {
        "simulations": [s.__dict__ for s in sims],
        "cost_structure": cost_structure,
        "breakeven": breakeven,
        "volume_analysis": volume_analysis,
        "target_prices": target_prices,
        "projections": projections,
        "pricing_tiers": pricing_tiers,
    }
