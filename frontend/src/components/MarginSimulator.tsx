"use client";

import { useState } from "react";

interface Simulation {
  selling_price_krw: number;
  sourcing_cost_krw: number;
  platform_fee_krw: number;
  logistics_cost_krw: number;
  ad_cost_krw: number;
  net_profit_krw: number;
  margin_pct: number;
  scenario: string;
}

export default function MarginSimulator() {
  const [form, setForm] = useState({
    selling_price_krw: 29900,
    sourcing_cost_krw: 8000,
    platform: "smartstore",
    logistics_cost_krw: 3000,
    ad_cost_ratio: 0.1,
  });
  const [sims, setSims] = useState<Simulation[]>([]);

  const submit = async () => {
    try {
      const res = await fetch("/api/v1/sourcing/margin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      setSims(data.simulations);
    } catch {
      // offline fallback
      const fees: Record<string, number> = { smartstore: 0.055, coupang: 0.108, "11st": 0.12 };
      const rate = fees[form.platform] || 0.1;
      const scenarios: [string, number, number][] = [["conservative", 0.8, 1.15], ["base", 1.0, 1.0], ["optimistic", 1.2, 0.9]];
      setSims(scenarios.map(([name, sm, cm]) => {
        const p = form.selling_price_krw * sm;
        const s = form.sourcing_cost_krw * cm;
        const pf = p * rate;
        const l = form.logistics_cost_krw * cm;
        const a = p * form.ad_cost_ratio;
        const net = p - s - pf - l - a;
        return { selling_price_krw: Math.round(p), sourcing_cost_krw: Math.round(s), platform_fee_krw: Math.round(pf), logistics_cost_krw: Math.round(l), ad_cost_krw: Math.round(a), net_profit_krw: Math.round(net), margin_pct: +((net / p) * 100).toFixed(1), scenario: name };
      }));
    }
  };

  const scenarioLabel: Record<string, string> = { conservative: "보수적", base: "기본", optimistic: "낙관적" };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 16 }}>마진 시뮬레이션</h2>
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
          <span style={{ color: "var(--text-secondary)" }}>판매가 (원)</span>
          <input type="number" value={form.selling_price_krw} onChange={(e) => setForm({ ...form, selling_price_krw: +e.target.value })} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
          <span style={{ color: "var(--text-secondary)" }}>소싱 원가 (원)</span>
          <input type="number" value={form.sourcing_cost_krw} onChange={(e) => setForm({ ...form, sourcing_cost_krw: +e.target.value })} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
          <span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
          <select value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
            <option value="smartstore">스마트스토어 (5.5%)</option>
            <option value="coupang">쿠팡 (10.8%)</option>
            <option value="11st">11번가 (12%)</option>
          </select>
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
          <span style={{ color: "var(--text-secondary)" }}>물류비 (원)</span>
          <input type="number" value={form.logistics_cost_krw} onChange={(e) => setForm({ ...form, logistics_cost_krw: +e.target.value })} />
        </label>
      </div>
      <button onClick={submit}>마진 시뮬레이션</button>

      {sims.length > 0 && (
        <div className="grid grid-3" style={{ marginTop: 20 }}>
          {sims.map((s) => (
            <div className="card" key={s.scenario}>
              <h2>{scenarioLabel[s.scenario] || s.scenario} 시나리오</h2>
              <div className="value" style={{ color: s.margin_pct >= 30 ? "var(--green)" : s.margin_pct >= 15 ? "var(--yellow)" : "var(--red)" }}>
                {s.margin_pct}%
              </div>
              <div style={{ marginTop: 12, fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-secondary)" }}>판매가</span><span>{s.selling_price_krw.toLocaleString()}원</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-secondary)" }}>소싱원가</span><span>-{s.sourcing_cost_krw.toLocaleString()}원</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-secondary)" }}>플랫폼 수수료</span><span>-{s.platform_fee_krw.toLocaleString()}원</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-secondary)" }}>물류비</span><span>-{s.logistics_cost_krw.toLocaleString()}원</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-secondary)" }}>광고비</span><span>-{s.ad_cost_krw.toLocaleString()}원</span></div>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, borderTop: "1px solid var(--border)", paddingTop: 4, marginTop: 4 }}>
                  <span>순이익</span>
                  <span style={{ color: s.net_profit_krw >= 0 ? "var(--green)" : "var(--red)" }}>{s.net_profit_krw.toLocaleString()}원</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
