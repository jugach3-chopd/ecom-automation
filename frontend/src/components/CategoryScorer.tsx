"use client";

import { useState } from "react";

interface ScoreResult {
  demand: number;
  competition: number;
  margin: number;
  trend: number;
  total: number;
  recommendation: string;
}

export default function CategoryScorer() {
  const [form, setForm] = useState({
    monthly_search_volume: 150000,
    search_volume_growth_pct: 12,
    avg_review_count: 180,
    seller_count: 45,
    ad_ratio: 0.25,
    low_review_in_top10: 4,
    avg_price: 29900,
    sourcing_cost: 8000,
    platform_fee_pct: 0.055,
    logistics_cost: 3000,
    trend_slope_6m: 0.2,
    sns_mention_growth_pct: 35,
  });
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/market/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setResult(await res.json());
    } catch {
      // offline demo fallback
      const d = Math.min((form.monthly_search_volume / 500000) * 70 + (form.search_volume_growth_pct >= 15 ? 30 : 10), 100);
      const c = Math.min(Math.max(0, 100 - form.avg_review_count / 50) * 0.4 + Math.max(0, 100 - form.seller_count / 20) * 0.3 + Math.max(0, 100 - form.ad_ratio * 200) * 0.3 + form.low_review_in_top10 * 10, 100);
      const net = form.avg_price - form.sourcing_cost - form.avg_price * form.platform_fee_pct - form.logistics_cost;
      const mp = net / form.avg_price;
      const m = mp >= 0.5 ? 100 : mp >= 0.3 ? 70 + ((mp - 0.3) / 0.2) * 30 : mp >= 0.15 ? 30 + ((mp - 0.15) / 0.15) * 40 : Math.max((mp / 0.15) * 30, 0);
      const t = Math.min(((form.trend_slope_6m / 0.5 + 1) / 2) * 70 + Math.min(form.sns_mention_growth_pct / 100, 1) * 30, 100);
      const total = d * 0.3 + c * 0.25 + m * 0.25 + t * 0.2;
      const rec = total >= 70 ? "강력 추천" : total >= 50 ? "추천" : total >= 30 ? "조건부 추천" : "비추천";
      setResult({ demand: +d.toFixed(1), competition: +c.toFixed(1), margin: +m.toFixed(1), trend: +t.toFixed(1), total: +total.toFixed(1), recommendation: rec });
    }
    setLoading(false);
  };

  const fields: { key: keyof typeof form; label: string; step?: number }[] = [
    { key: "monthly_search_volume", label: "월간 검색량" },
    { key: "search_volume_growth_pct", label: "검색량 증가율 (%)" },
    { key: "avg_review_count", label: "상위50 평균 리뷰수" },
    { key: "seller_count", label: "셀러 수" },
    { key: "ad_ratio", label: "광고 비율 (0~1)", step: 0.05 },
    { key: "low_review_in_top10", label: "TOP10 중 리뷰<300 수" },
    { key: "avg_price", label: "평균 판매가 (원)" },
    { key: "sourcing_cost", label: "소싱 원가 (원)" },
    { key: "platform_fee_pct", label: "플랫폼 수수료율", step: 0.01 },
    { key: "logistics_cost", label: "물류비 (원)" },
    { key: "trend_slope_6m", label: "6개월 트렌드 기울기", step: 0.1 },
    { key: "sns_mention_growth_pct", label: "SNS 언급량 증가율 (%)" },
  ];

  const scoreColor = (v: number) => (v >= 70 ? "score-high" : v >= 40 ? "score-mid" : "score-low");

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 16 }}>카테고리 스코어링</h2>
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        {fields.map((f) => (
          <label key={f.key} style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>{f.label}</span>
            <input
              type="number"
              step={f.step || 1}
              value={form[f.key]}
              onChange={(e) => setForm({ ...form, [f.key]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <button onClick={submit} disabled={loading}>
        {loading ? "분석 중..." : "카테고리 분석"}
      </button>

      {result && (
        <div className="grid grid-4" style={{ marginTop: 20 }}>
          {(["demand", "competition", "margin", "trend"] as const).map((k) => (
            <div className="card" key={k}>
              <h2>{{ demand: "수요 점수", competition: "경쟁 점수", margin: "마진 점수", trend: "트렌드 점수" }[k]}</h2>
              <div className="value">{result[k]}</div>
              <div className="score-bar" style={{ marginTop: 8 }}>
                <div className={`fill ${scoreColor(result[k])}`} style={{ width: `${result[k]}%` }} />
              </div>
            </div>
          ))}
          <div className="card" style={{ gridColumn: "span 4" }}>
            <h2>종합 점수</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span className="value">{result.total}</span>
              <span className={`badge ${result.total >= 70 ? "badge-green" : result.total >= 40 ? "badge-yellow" : "badge-red"}`}>
                {result.recommendation}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
