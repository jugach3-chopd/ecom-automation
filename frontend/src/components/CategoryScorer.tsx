"use client";

import { useState } from "react";

interface MarketSummary {
  avg_price: number;
  min_price: number;
  max_price: number;
  avg_review: number;
  max_review: number;
  seller_count: number;
  low_review_top10: number;
  est_margin_pct: number;
  est_monthly_search: number;
}

interface Scores {
  demand: number;
  competition: number;
  margin: number;
  trend: number;
  total: number;
}

interface AnalyzeResult {
  keyword: string;
  platform: string;
  product_count: number;
  products: any[];
  market_summary: MarketSummary;
  scores: Scores;
  recommendation: string;
  recommendation_detail: string;
}

export default function CategoryScorer() {
  const [keyword, setKeyword] = useState("");
  const [platform, setPlatform] = useState("smartstore");
  const [region, setRegion] = useState("kr");
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [loading, setLoading] = useState(false);

  const analyze = async () => {
    if (!keyword.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/v1/market/analyze?keyword=${encodeURIComponent(keyword)}&platform=${platform}&region=${region}`
      );
      const data = await res.json();
      if (!data.error) setResult(data);
    } catch {}
    setLoading(false);
  };

  const scoreColor = (v: number) =>
    v >= 70 ? "score-high" : v >= 40 ? "score-mid" : "score-low";
  const badgeClass = (v: number) =>
    v >= 70 ? "badge-green" : v >= 40 ? "badge-yellow" : "badge-red";
  const recEmoji = (r: string) =>
    r === "강력 추천" ? "🟢" : r === "추천" ? "🔵" : r === "조건부 추천" ? "🟡" : "🔴";

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 8 }}>시장 분석</h2>
      <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
        키워드를 입력하면 실시간 시장 데이터를 수집하고 진입 가능성을 자동 분석합니다.
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input
          placeholder="분석할 키워드 입력 (예: 블루투스 이어폰)"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && analyze()}
          style={{ flex: 1, fontSize: 15, padding: "10px 14px" }}
        />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          <option value="smartstore">스마트스토어</option>
          <option value="coupang">쿠팡</option>
          <option value="amazon">Amazon</option>
        </select>
        <select value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="kr">한국</option>
          <option value="us">미국</option>
          <option value="jp">일본</option>
        </select>
        <button onClick={analyze} disabled={loading} style={{ padding: "10px 24px", fontSize: 15 }}>
          {loading ? "분석 중..." : "분석하기"}
        </button>
      </div>

      {result && (
        <>
          {/* 종합 판정 */}
          <div
            className="card"
            style={{
              marginBottom: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 4 }}>
                "{result.keyword}" 시장 종합 판정
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 42, fontWeight: 700 }}>{result.scores.total}</span>
                <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>/ 100</span>
                <span
                  className={`badge ${badgeClass(result.scores.total)}`}
                  style={{ fontSize: 15, padding: "4px 14px" }}
                >
                  {recEmoji(result.recommendation)} {result.recommendation}
                </span>
              </div>
              <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6 }}>
                {result.recommendation_detail}
              </div>
            </div>
            <div style={{ textAlign: "right", fontSize: 13, color: "var(--text-secondary)" }}>
              <div>검색된 상품: {result.product_count}개</div>
              <div>플랫폼: {result.platform}</div>
            </div>
          </div>

          {/* 4개 점수 카드 */}
          <div className="grid grid-4" style={{ marginBottom: 20 }}>
            {([
              { key: "demand" as const, label: "수요", icon: "📈", desc: "검색량과 성장률 기반" },
              { key: "competition" as const, label: "경쟁", icon: "⚔️", desc: "셀러 수, 리뷰 밀도 기반" },
              { key: "margin" as const, label: "마진", icon: "💰", desc: "판매가 대비 예상 순이익" },
              { key: "trend" as const, label: "트렌드", icon: "🔥", desc: "성장 추세, SNS 반응" },
            ]).map((s) => (
              <div className="card" key={s.key}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2 style={{ margin: 0 }}>{s.icon} {s.label}</h2>
                  <span style={{ fontSize: 24, fontWeight: 700 }}>{result.scores[s.key]}</span>
                </div>
                <div className="score-bar" style={{ marginTop: 10 }}>
                  <div
                    className={`fill ${scoreColor(result.scores[s.key])}`}
                    style={{ width: `${result.scores[s.key]}%`, transition: "width 0.5s" }}
                  />
                </div>
                <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 6 }}>{s.desc}</div>
              </div>
            ))}
          </div>

          {/* 시장 요약 */}
          <div className="grid grid-3" style={{ marginBottom: 20 }}>
            <div className="card">
              <h2>평균 판매가</h2>
              <div className="value">{result.market_summary.avg_price.toLocaleString()}원</div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                {result.market_summary.min_price.toLocaleString()} ~ {result.market_summary.max_price.toLocaleString()}원
              </div>
            </div>
            <div className="card">
              <h2>예상 마진율</h2>
              <div className="value" style={{ color: result.market_summary.est_margin_pct >= 30 ? "var(--green)" : result.market_summary.est_margin_pct >= 15 ? "var(--yellow)" : "var(--red)" }}>
                {result.market_summary.est_margin_pct}%
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                수수료 5.5% + 물류비 3,000원 반영
              </div>
            </div>
            <div className="card">
              <h2>경쟁 셀러 수</h2>
              <div className="value">{result.market_summary.seller_count}개</div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                TOP10 중 리뷰 300 미만: {result.market_summary.low_review_top10}개 (진입 기회)
              </div>
            </div>
          </div>

          {/* 상품 목록 */}
          <div className="card" style={{ overflow: "auto" }}>
            <h2>TOP 10 상품</h2>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>상품명</th>
                  <th style={{ textAlign: "right" }}>가격</th>
                  <th style={{ textAlign: "right" }}>리뷰 수</th>
                  <th>셀러</th>
                </tr>
              </thead>
              <tbody>
                {result.products.map((p: any, i: number) => (
                  <tr key={i}>
                    <td style={{ color: "var(--text-secondary)" }}>{i + 1}</td>
                    <td style={{ maxWidth: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {p.name}
                    </td>
                    <td style={{ textAlign: "right" }}>{(p.price || 0).toLocaleString()}원</td>
                    <td style={{ textAlign: "right" }}>{(p.review_count || 0).toLocaleString()}</td>
                    <td>{p.seller_name || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
