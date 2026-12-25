"use client";

import { useState, useEffect } from "react";
import type { SharedMarketData } from "@/app/page";

interface CostItem {
  amount: number;
  pct: number;
}

interface AnalysisResult {
  simulations: any[];
  cost_structure: Record<string, CostItem>;
  breakeven: { units: number; days: number; revenue: number; initial_investment: number; contribution_per_unit: number };
  volume_analysis: { quantity: number; unit_sourcing: number; discount_pct: number; net_profit_per_unit: number; margin_pct: number; total_profit: number; total_investment: number }[];
  target_prices: { target_margin_pct: number; required_selling_price: number; feasible: boolean; max_sourcing_cost: number }[];
  projections: {
    monthly: { sales_count: number; revenue: number; cost: number; profit: number };
    quarterly: { sales_count: number; revenue: number; profit: number };
    annual: { sales_count: number; revenue: number; profit: number };
  };
  pricing_tiers: { strategy: string; price: number; margin_pct: number; net_profit: number; viable: boolean }[];
  exchange_rates: Record<string, number>;
}

interface MarginSimulatorProps {
  sharedData?: SharedMarketData | null;
}

export default function MarginSimulator({ sharedData }: MarginSimulatorProps) {
  const [price, setPrice] = useState(29900);
  const [cost, setCost] = useState(8000);
  const [platform, setPlatform] = useState("smartstore");
  const [appliedKeyword, setAppliedKeyword] = useState("");

  useEffect(() => {
    if (sharedData && sharedData.keyword !== appliedKeyword) {
      setPrice(Math.round(sharedData.avgPrice));
      setPlatform(sharedData.platform === "coupang" ? "coupang" : "smartstore");
      setAppliedKeyword(sharedData.keyword);
    }
  }, [sharedData, appliedKeyword]);
  const [logistics, setLogistics] = useState(3000);
  const [adRatio, setAdRatio] = useState(10);
  const [monthlySales, setMonthlySales] = useState(100);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeSection, setActiveSection] = useState("overview");

  const fees: Record<string, [string, number]> = {
    smartstore: ["스마트스토어", 5.5],
    coupang: ["쿠팡", 10.8],
    "11st": ["11번가", 12.0],
  };

  const analyze = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/sourcing/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selling_price_krw: price,
          sourcing_cost_krw: cost,
          platform,
          logistics_cost_krw: logistics,
          ad_cost_ratio: adRatio / 100,
          monthly_sales: monthlySales,
          initial_inventory: monthlySales,
        }),
      });
      setResult(await res.json());
      setActiveSection("overview");
    } catch {
      // Fallback: calculate locally
      const feeRate = (fees[platform]?.[1] || 10) / 100;
      const ar = adRatio / 100;
      const totalCost = cost + price * feeRate + logistics + price * ar;
      const net = price - totalCost;
      const margin = net / price * 100;
      setResult({
        simulations: [
          { scenario: "conservative", selling_price_krw: Math.round(price * 0.85), sourcing_cost_krw: Math.round(cost * 1.1), platform_fee_krw: Math.round(price * 0.85 * feeRate), logistics_cost_krw: Math.round(logistics * 1.1), ad_cost_krw: Math.round(price * 0.85 * ar), net_profit_krw: Math.round((price * 0.85) - (cost * 1.1) - (price * 0.85 * feeRate) - (logistics * 1.1) - (price * 0.85 * ar)), margin_pct: 0 },
          { scenario: "base", selling_price_krw: price, sourcing_cost_krw: cost, platform_fee_krw: Math.round(price * feeRate), logistics_cost_krw: logistics, ad_cost_krw: Math.round(price * ar), net_profit_krw: Math.round(net), margin_pct: +margin.toFixed(1) },
          { scenario: "optimistic", selling_price_krw: Math.round(price * 1.15), sourcing_cost_krw: Math.round(cost * 0.9), platform_fee_krw: Math.round(price * 1.15 * feeRate), logistics_cost_krw: Math.round(logistics * 0.9), ad_cost_krw: Math.round(price * 1.15 * ar), net_profit_krw: Math.round((price * 1.15) - (cost * 0.9) - (price * 1.15 * feeRate) - (logistics * 0.9) - (price * 1.15 * ar)), margin_pct: 0 },
        ],
        cost_structure: {
          sourcing: { amount: cost, pct: +(cost / price * 100).toFixed(1) },
          platform_fee: { amount: Math.round(price * feeRate), pct: +(feeRate * 100).toFixed(1) },
          logistics: { amount: logistics, pct: +(logistics / price * 100).toFixed(1) },
          ad_cost: { amount: Math.round(price * ar), pct: +(ar * 100).toFixed(1) },
          total_cost: { amount: Math.round(totalCost), pct: +(totalCost / price * 100).toFixed(1) },
          net_profit: { amount: Math.round(net), pct: +margin.toFixed(1) },
        },
        breakeven: { units: Math.ceil(cost * monthlySales / Math.max(net, 1)), days: Math.ceil(cost * monthlySales / Math.max(net, 1) / (monthlySales / 30)), revenue: 0, initial_investment: cost * monthlySales, contribution_per_unit: Math.round(net) },
        volume_analysis: [],
        target_prices: [],
        projections: { monthly: { sales_count: monthlySales, revenue: price * monthlySales, cost: Math.round(totalCost * monthlySales), profit: Math.round(net * monthlySales) }, quarterly: { sales_count: monthlySales * 3, revenue: price * monthlySales * 3, profit: Math.round(net * monthlySales * 3) }, annual: { sales_count: monthlySales * 12, revenue: price * monthlySales * 12, profit: Math.round(net * monthlySales * 12) } },
        pricing_tiers: [],
        exchange_rates: { CNY: 185, USD: 1380 },
      });
    }
    setLoading(false);
  };

  const marginColor = (v: number) => (v >= 30 ? "var(--green)" : v >= 15 ? "var(--yellow)" : "var(--red)");
  const scenarioLabel: Record<string, string> = { conservative: "보수적", base: "기본", optimistic: "낙관적" };

  const sections = [
    { key: "overview", label: "마진 분석" },
    { key: "cost", label: "원가 구조" },
    { key: "breakeven", label: "손익분기" },
    { key: "volume", label: "물량별 분석" },
    { key: "pricing", label: "가격 전략" },
  ];

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Sourcing & Margin</div>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700, letterSpacing: "-0.03em" }}>소싱 & 마진 분석</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 0 }}>
          판매 조건을 입력하면 마진 시뮬레이션, 원가 구조, 손익분기, 물량별 수익, 가격 전략을 종합 분석합니다.
        </p>
      </div>

      {sharedData && (
        <div style={{ display: "flex", gap: 10, marginBottom: 16, padding: "10px 16px", background: "var(--accent-soft)", border: "1px solid rgba(99,102,241,0.15)", borderRadius: 12, alignItems: "center", fontSize: 13 }}>
          <span style={{ color: "var(--accent)", fontWeight: 600, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.06em" }}>연동</span>
          <span>시장분석 &ldquo;<strong>{sharedData.keyword}</strong>&rdquo; 평균가 {sharedData.avgPrice.toLocaleString()}원이 판매가에 반영됨</span>
        </div>
      )}

      {/* Input area */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>판매가 (원)</span>
            <input type="number" value={price} onChange={(e) => setPrice(+e.target.value)} style={{ fontSize: 16, padding: "10px 14px" }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>소싱 원가 (원)</span>
            <input type="number" value={cost} onChange={(e) => setCost(+e.target.value)} style={{ fontSize: 16, padding: "10px 14px" }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ padding: "10px 14px" }}>
              {Object.entries(fees).map(([k, [label, rate]]) => (
                <option key={k} value={k}>{label} ({rate}%)</option>
              ))}
            </select>
          </label>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12, alignItems: "flex-end" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>물류비 (원)</span>
            <input type="number" value={logistics} onChange={(e) => setLogistics(+e.target.value)} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>광고비 (%)</span>
            <input type="number" value={adRatio} onChange={(e) => setAdRatio(+e.target.value)} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>월 판매량 (개)</span>
            <input type="number" value={monthlySales} onChange={(e) => setMonthlySales(+e.target.value)} />
          </label>
          <button onClick={analyze} disabled={loading} style={{ padding: "10px 24px", fontSize: 15 }}>
            {loading ? "분석 중..." : "종합 분석"}
          </button>
        </div>
      </div>

      {result && (
        <>
          {/* Section tabs */}
          <div style={{ display: "flex", gap: 2, marginBottom: 24, padding: 4, background: "var(--surface)", borderRadius: 12, border: "1px solid var(--border)" }}>
            {sections.map((s) => (
              <button key={s.key} onClick={() => setActiveSection(s.key)} style={{
                background: activeSection === s.key ? "var(--accent-gradient)" : "transparent",
                color: activeSection === s.key ? "#fff" : "var(--text-secondary)",
                fontSize: 12, padding: "8px 14px", border: "none", borderRadius: 8, cursor: "pointer",
                fontWeight: activeSection === s.key ? 600 : 500, boxShadow: activeSection === s.key ? "0 2px 8px rgba(99,102,241,0.25)" : "none", transition: "all 0.2s ease", transform: "none",
              }}>
                {s.label}
              </button>
            ))}
          </div>

          {/* === OVERVIEW === */}
          {activeSection === "overview" && (
            <>
              <div className="grid grid-3" style={{ marginBottom: 20 }}>
                {result.simulations.map((s: any) => (
                  <div className="card" key={s.scenario} style={{ border: s.scenario === "base" ? "2px solid var(--accent)" : undefined }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h2>{scenarioLabel[s.scenario] || s.scenario}{s.scenario === "base" && <span className="badge badge-green" style={{ marginLeft: 8 }}>기준</span>}</h2>
                    </div>
                    <div className="value" style={{ color: marginColor(s.margin_pct), marginBottom: 12 }}>
                      {s.margin_pct}%
                    </div>
                    <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
                      {[
                        ["판매가", s.selling_price_krw, false],
                        ["소싱원가", s.sourcing_cost_krw, true],
                        ["수수료", s.platform_fee_krw, true],
                        ["물류비", s.logistics_cost_krw, true],
                        ["광고비", s.ad_cost_krw, true],
                      ].map(([label, val, neg]) => (
                        <div key={label as string} style={{ display: "flex", justifyContent: "space-between" }}>
                          <span style={{ color: "var(--text-secondary)" }}>{label as string}</span>
                          <span>{neg ? "-" : ""}{(val as number).toLocaleString()}원</span>
                        </div>
                      ))}
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, borderTop: "1px solid var(--border)", paddingTop: 6, marginTop: 2, fontSize: 15 }}>
                        <span>순이익</span>
                        <span style={{ color: s.net_profit_krw >= 0 ? "var(--green)" : "var(--red)" }}>
                          {s.net_profit_krw.toLocaleString()}원
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 내보내기 */}
              <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                <button onClick={() => {
                  const base = result.simulations.find((s: any) => s.scenario === "base") || result.simulations[0];
                  const proj = result.projections;
                  const rows = [
                    ["마진 분석 결과"],
                    ["판매가", price.toLocaleString() + "원"],
                    ["소싱원가", cost.toLocaleString() + "원"],
                    ["플랫폼", fees[platform]?.[0] || platform],
                    ["물류비", logistics.toLocaleString() + "원"],
                    ["광고비", adRatio + "%"],
                    ["월 판매량", monthlySales + "개"],
                    [""],
                    ["시나리오", "판매가", "순이익", "마진율"],
                    ...result.simulations.map((s: any) => [scenarioLabel[s.scenario] || s.scenario, s.selling_price_krw, s.net_profit_krw, s.margin_pct + "%"]),
                    [""],
                    ["예상 수익"],
                    ["월간 매출", proj.monthly.revenue.toLocaleString() + "원", "순이익", proj.monthly.profit.toLocaleString() + "원"],
                    ["연간 매출", proj.annual.revenue.toLocaleString() + "원", "순이익", proj.annual.profit.toLocaleString() + "원"],
                  ];
                  const csv = rows.map(r => r.join(",")).join("\n");
                  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
                  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "margin_analysis.csv"; a.click();
                }} style={{ padding: "6px 16px", fontSize: 13, background: "var(--surface)", border: "1px solid var(--border)" }}>
                  📊 CSV 다운로드
                </button>
                <button onClick={() => {
                  const data = { price, cost, platform, logistics, adRatio, monthlySales, simulations: result.simulations, projections: result.projections, cost_structure: result.cost_structure, breakeven: result.breakeven };
                  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "margin_analysis.json"; a.click();
                }} style={{ padding: "6px 16px", fontSize: 13, background: "var(--surface)", border: "1px solid var(--border)" }}>
                  📋 JSON 다운로드
                </button>
              </div>

              {/* Projections */}
              <div className="card">
                <h2>예상 수익 (월 {monthlySales}개 판매 기준)</h2>
                <div className="grid grid-3" style={{ marginTop: 12 }}>
                  {(["monthly", "quarterly", "annual"] as const).map((period) => {
                    const p = result.projections[period];
                    const label = period === "monthly" ? "월간" : period === "quarterly" ? "분기" : "연간";
                    return (
                      <div key={period} style={{ textAlign: "center" }}>
                        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{label} 매출</div>
                        <div style={{ fontSize: 18, fontWeight: 700 }}>{p.revenue.toLocaleString()}원</div>
                        <div style={{ fontSize: 20, fontWeight: 700, color: p.profit >= 0 ? "var(--green)" : "var(--red)", marginTop: 4 }}>
                          +{p.profit.toLocaleString()}원
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{p.sales_count}개 판매</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* === COST STRUCTURE === */}
          {activeSection === "cost" && result.cost_structure && (
            <>
              <div className="card" style={{ marginBottom: 20 }}>
                <h2>원가 구조 (판매가 대비)</h2>
                {/* Stacked bar */}
                <div style={{ display: "flex", height: 40, borderRadius: 8, overflow: "hidden", marginBottom: 16 }}>
                  {[
                    { key: "sourcing", label: "소싱", color: "#ef4444" },
                    { key: "platform_fee", label: "수수료", color: "#f59e0b" },
                    { key: "logistics", label: "물류", color: "#3b82f6" },
                    { key: "ad_cost", label: "광고", color: "#8b5cf6" },
                    { key: "net_profit", label: "순이익", color: "#22c55e" },
                  ].map(({ key, label, color }) => {
                    const item = result.cost_structure[key];
                    if (!item || item.pct <= 0) return null;
                    return (
                      <div key={key} style={{ width: `${Math.max(item.pct, 3)}%`, background: color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#fff", fontWeight: 600 }}>
                        {item.pct >= 8 ? `${label} ${item.pct}%` : ""}
                      </div>
                    );
                  })}
                </div>
                {/* Detail rows */}
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {[
                    { key: "sourcing", label: "소싱 원가", color: "#ef4444" },
                    { key: "platform_fee", label: "플랫폼 수수료", color: "#f59e0b" },
                    { key: "logistics", label: "물류비", color: "#3b82f6" },
                    { key: "ad_cost", label: "광고비", color: "#8b5cf6" },
                    { key: "net_profit", label: "순이익", color: "#22c55e" },
                  ].map(({ key, label, color }) => {
                    const item = result.cost_structure[key];
                    if (!item) return null;
                    return (
                      <div key={key} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13 }}>
                        <div style={{ width: 12, height: 12, borderRadius: 2, background: color, flexShrink: 0 }} />
                        <span style={{ flex: 1 }}>{label}</span>
                        <span style={{ fontWeight: 600 }}>{item.amount.toLocaleString()}원</span>
                        <span style={{ color: "var(--text-secondary)", width: 60, textAlign: "right" }}>{item.pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Exchange rate reference */}
              {result.exchange_rates && (
                <div className="card">
                  <h2>환율 참고</h2>
                  <div style={{ display: "flex", gap: 24, fontSize: 13 }}>
                    {Object.entries(result.exchange_rates).filter(([k]) => k !== "KRW").map(([currency, rate]) => (
                      <div key={currency}>
                        <span style={{ color: "var(--text-secondary)" }}>1 {currency} = </span>
                        <strong>{rate.toLocaleString()}원</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* === BREAKEVEN === */}
          {activeSection === "breakeven" && result.breakeven && (
            <div className="grid grid-2" style={{ marginBottom: 20 }}>
              <div className="card">
                <h2>손익분기점</h2>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>손익분기 판매량</div>
                    <div style={{ fontSize: 32, fontWeight: 700 }}>{result.breakeven.units}개</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>예상 소요기간</div>
                    <div style={{ fontSize: 32, fontWeight: 700, color: result.breakeven.days <= 90 ? "var(--green)" : result.breakeven.days <= 180 ? "var(--yellow)" : "var(--red)" }}>
                      {result.breakeven.days}일
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>초기 투자금</div>
                    <div style={{ fontSize: 18, fontWeight: 700 }}>{result.breakeven.initial_investment.toLocaleString()}원</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>개당 공헌이익</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: result.breakeven.contribution_per_unit > 0 ? "var(--green)" : "var(--red)" }}>
                      {result.breakeven.contribution_per_unit.toLocaleString()}원
                    </div>
                  </div>
                </div>
              </div>
              <div className="card">
                <h2>투자 회수 타임라인</h2>
                <div style={{ position: "relative", height: 120, background: "var(--surface-2)", borderRadius: 8, padding: 16 }}>
                  {/* Simple timeline */}
                  <div style={{ position: "absolute", left: 16, right: 16, top: "50%", height: 4, background: "var(--border)", borderRadius: 2 }} />
                  {[
                    { label: "투자", pos: 0, color: "var(--red)" },
                    { label: "손익분기", pos: Math.min(result.breakeven.days / 365 * 100, 50), color: "var(--yellow)" },
                    { label: "1년 수익", pos: 100, color: "var(--green)" },
                  ].map((p) => (
                    <div key={p.label} style={{ position: "absolute", left: `calc(${p.pos}% * 0.85 + 16px)`, top: "30%", textAlign: "center" }}>
                      <div style={{ width: 12, height: 12, borderRadius: "50%", background: p.color, margin: "0 auto" }} />
                      <div style={{ fontSize: 10, marginTop: 4, whiteSpace: "nowrap", color: "var(--text-secondary)" }}>{p.label}</div>
                      <div style={{ fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" }}>
                        {p.label === "투자" ? `-${result.breakeven.initial_investment.toLocaleString()}원` :
                         p.label === "손익분기" ? `${result.breakeven.days}일` :
                         `+${result.projections.annual.profit.toLocaleString()}원`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* === VOLUME ANALYSIS === */}
          {activeSection === "volume" && result.volume_analysis?.length > 0 && (
            <div className="card">
              <h2>발주량별 수익 분석</h2>
              <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 16 }}>
                대량 발주 시 단가 할인을 적용한 마진 시뮬레이션
              </p>
              <table>
                <thead>
                  <tr>
                    <th>발주량</th>
                    <th style={{ textAlign: "right" }}>단가 (할인)</th>
                    <th style={{ textAlign: "right" }}>개당 순이익</th>
                    <th style={{ textAlign: "right" }}>마진율</th>
                    <th style={{ textAlign: "right" }}>총 순이익</th>
                    <th style={{ textAlign: "right" }}>투자금액</th>
                  </tr>
                </thead>
                <tbody>
                  {result.volume_analysis.map((v) => (
                    <tr key={v.quantity}>
                      <td><strong>{v.quantity}개</strong></td>
                      <td style={{ textAlign: "right" }}>
                        {v.unit_sourcing.toLocaleString()}원
                        {v.discount_pct > 0 && <span style={{ color: "var(--green)", fontSize: 11, marginLeft: 4 }}>-{v.discount_pct}%</span>}
                      </td>
                      <td style={{ textAlign: "right", color: marginColor(v.margin_pct) }}>
                        {v.net_profit_per_unit.toLocaleString()}원
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <span className={`badge ${v.margin_pct >= 30 ? "badge-green" : v.margin_pct >= 15 ? "badge-yellow" : "badge-red"}`}>
                          {v.margin_pct}%
                        </span>
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 600, color: "var(--green)" }}>
                        {v.total_profit.toLocaleString()}원
                      </td>
                      <td style={{ textAlign: "right", color: "var(--text-secondary)" }}>
                        {v.total_investment.toLocaleString()}원
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* === PRICING STRATEGY === */}
          {activeSection === "pricing" && (
            <>
              {/* Pricing tiers */}
              {result.pricing_tiers?.length > 0 && (
                <div className="card" style={{ marginBottom: 20 }}>
                  <h2>가격 전략별 시뮬레이션</h2>
                  <div className="grid grid-4">
                    {result.pricing_tiers.map((t) => (
                      <div key={t.strategy} style={{
                        background: "var(--surface-2)", borderRadius: 8, padding: 16, textAlign: "center",
                        border: t.viable ? "1px solid var(--border)" : "1px solid var(--red)",
                        opacity: t.viable ? 1 : 0.6,
                      }}>
                        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{t.strategy}</div>
                        <div style={{ fontSize: 20, fontWeight: 700 }}>{t.price.toLocaleString()}원</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: marginColor(t.margin_pct), margin: "8px 0" }}>
                          {t.margin_pct}%
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                          순이익 {t.net_profit.toLocaleString()}원
                        </div>
                        <span className={`badge ${t.viable ? "badge-green" : "badge-red"}`} style={{ marginTop: 8, display: "inline-block", fontSize: 10 }}>
                          {t.viable ? "실행 가능" : "마진 부족"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Target margin reverse calculation */}
              {result.target_prices?.length > 0 && (
                <div className="card">
                  <h2>목표 마진별 필요 판매가 & 최대 소싱가</h2>
                  <table>
                    <thead>
                      <tr>
                        <th>목표 마진</th>
                        <th style={{ textAlign: "right" }}>필요 판매가</th>
                        <th style={{ textAlign: "right" }}>최대 소싱 원가</th>
                        <th>실현 가능성</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.target_prices.map((t) => (
                        <tr key={t.target_margin_pct}>
                          <td><strong>{t.target_margin_pct}%</strong></td>
                          <td style={{ textAlign: "right" }}>{t.required_selling_price.toLocaleString()}원</td>
                          <td style={{ textAlign: "right" }}>{t.max_sourcing_cost.toLocaleString()}원</td>
                          <td>
                            <span className={`badge ${t.feasible ? "badge-green" : "badge-red"}`}>
                              {t.feasible ? "가능" : "어려움"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
