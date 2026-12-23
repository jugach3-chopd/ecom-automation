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
  const [price, setPrice] = useState(29900);
  const [cost, setCost] = useState(8000);
  const [platform, setPlatform] = useState("smartstore");
  const [sims, setSims] = useState<Simulation[]>([]);

  const fees: Record<string, [string, number]> = {
    smartstore: ["스마트스토어", 0.055],
    coupang: ["쿠팡", 0.108],
    "11st": ["11번가", 0.12],
  };

  const simulate = () => {
    const rate = fees[platform]?.[1] || 0.1;
    const logistics = 3000;
    const adRatio = 0.1;
    const scenarios: [string, number, number][] = [
      ["conservative", 0.85, 1.1],
      ["base", 1.0, 1.0],
      ["optimistic", 1.15, 0.9],
    ];
    setSims(
      scenarios.map(([name, sm, cm]) => {
        const p = price * sm;
        const s = cost * cm;
        const pf = p * rate;
        const l = logistics * cm;
        const a = p * adRatio;
        const net = p - s - pf - l - a;
        return {
          selling_price_krw: Math.round(p),
          sourcing_cost_krw: Math.round(s),
          platform_fee_krw: Math.round(pf),
          logistics_cost_krw: Math.round(l),
          ad_cost_krw: Math.round(a),
          net_profit_krw: Math.round(net),
          margin_pct: +((net / p) * 100).toFixed(1),
          scenario: name,
        };
      })
    );
  };

  // Auto-calculate on first render feeling
  const quickMargin = () => {
    const rate = fees[platform]?.[1] || 0.1;
    const net = price - cost - price * rate - 3000 - price * 0.1;
    return +((net / price) * 100).toFixed(1);
  };

  const qm = quickMargin();
  const scenarioLabel: Record<string, [string, string]> = {
    conservative: ["보수적", "판매가 낮고 원가 높은 경우"],
    base: ["기본", "현재 조건 그대로"],
    optimistic: ["낙관적", "판매가 높고 원가 낮은 경우"],
  };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 8 }}>마진 시뮬레이션</h2>
      <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
        판매가와 원가만 입력하면 3가지 시나리오로 예상 순이익을 계산합니다.
      </p>

      <div style={{ display: "flex", gap: 12, marginBottom: 20, alignItems: "flex-end" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13, flex: 1 }}>
          <span style={{ color: "var(--text-secondary)" }}>판매가 (원)</span>
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(+e.target.value)}
            style={{ fontSize: 16, padding: "10px 14px" }}
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13, flex: 1 }}>
          <span style={{ color: "var(--text-secondary)" }}>소싱 원가 (원)</span>
          <input
            type="number"
            value={cost}
            onChange={(e) => setCost(+e.target.value)}
            style={{ fontSize: 16, padding: "10px 14px" }}
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
          <span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            style={{ padding: "10px 14px" }}
          >
            {Object.entries(fees).map(([k, [label, rate]]) => (
              <option key={k} value={k}>
                {label} ({(rate * 100).toFixed(1)}%)
              </option>
            ))}
          </select>
        </label>
        <button onClick={simulate} style={{ padding: "10px 24px", fontSize: 15 }}>
          시뮬레이션
        </button>
      </div>

      {/* Quick preview */}
      {!sims.length && price > 0 && cost > 0 && (
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>예상 마진율 (기본)</div>
            <div
              style={{
                fontSize: 36,
                fontWeight: 700,
                color: qm >= 30 ? "var(--green)" : qm >= 15 ? "var(--yellow)" : "var(--red)",
              }}
            >
              {qm}%
            </div>
          </div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            수수료 {((fees[platform]?.[1] || 0.1) * 100).toFixed(1)}% + 물류비 3,000원 + 광고비 10% 반영
          </div>
        </div>
      )}

      {sims.length > 0 && (
        <div className="grid grid-3">
          {sims.map((s) => {
            const [label, desc] = scenarioLabel[s.scenario] || [s.scenario, ""];
            return (
              <div
                className="card"
                key={s.scenario}
                style={{
                  border:
                    s.scenario === "base"
                      ? "2px solid var(--accent)"
                      : "1px solid var(--border)",
                }}
              >
                <h2>
                  {label}
                  {s.scenario === "base" && (
                    <span className="badge badge-green" style={{ marginLeft: 8, verticalAlign: "middle" }}>
                      기준
                    </span>
                  )}
                </h2>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 12 }}>
                  {desc}
                </div>
                <div
                  className="value"
                  style={{
                    color:
                      s.margin_pct >= 30
                        ? "var(--green)"
                        : s.margin_pct >= 15
                        ? "var(--yellow)"
                        : "var(--red)",
                    marginBottom: 16,
                  }}
                >
                  {s.margin_pct}%
                </div>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--text-secondary)" }}>판매가</span>
                    <span>{s.selling_price_krw.toLocaleString()}원</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--text-secondary)" }}>소싱원가</span>
                    <span>-{s.sourcing_cost_krw.toLocaleString()}원</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--text-secondary)" }}>수수료</span>
                    <span>-{s.platform_fee_krw.toLocaleString()}원</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--text-secondary)" }}>물류비</span>
                    <span>-{s.logistics_cost_krw.toLocaleString()}원</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "var(--text-secondary)" }}>광고비 (10%)</span>
                    <span>-{s.ad_cost_krw.toLocaleString()}원</span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontWeight: 700,
                      borderTop: "1px solid var(--border)",
                      paddingTop: 8,
                      marginTop: 4,
                      fontSize: 15,
                    }}
                  >
                    <span>순이익</span>
                    <span style={{ color: s.net_profit_krw >= 0 ? "var(--green)" : "var(--red)" }}>
                      {s.net_profit_krw.toLocaleString()}원
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
