"use client";

import { useState, useEffect } from "react";
import DemoNotice from "@/components/DemoNotice";

interface MarketSummary {
  avg_price: number;
  median_price: number;
  min_price: number;
  max_price: number;
  avg_review: number;
  max_review: number;
  total_reviews: number;
  seller_count: number;
  low_review_top10: number;
  est_margin_pct: number;
  est_monthly_search: number;
  platform_fee_pct: number;
}

interface PriceBand {
  range_min: number;
  range_max: number;
  range_label: string;
  count: number;
  pct: number;
  avg_reviews: number;
  competition_level: string;
}

interface Competitor {
  seller_name: string;
  product_count: number;
  total_reviews: number;
  avg_price: number;
  avg_review: number;
  seller_type: string;
  price_strategy: string;
  strengths: string[];
  weaknesses: string[];
  market_share_pct: number;
}

interface Strategy {
  category: string;
  title: string;
  detail: string;
  priority: string;
}

interface AnalyzeResult {
  keyword: string;
  platform: string;
  product_count: number;
  is_demo: boolean;
  products: any[];
  market_summary: MarketSummary;
  scores: { demand: number; competition: number; margin: number; trend: number; total: number };
  recommendation: string;
  recommendation_detail: string;
  price_distribution: {
    bands: PriceBand[];
    sweet_spot: PriceBand | null;
    gap: PriceBand | null;
  };
  competitor_analysis: {
    total_sellers: number;
    top_sellers: Competitor[];
    concentration: { level: string; top3_share: number; hhi: number; detail: string };
  };
  entry_strategy: {
    overall: string;
    overall_detail: string;
    timeline: string;
    strategies: Strategy[];
    action_items: string[];
    risks: string[];
    recommended_initial_investment: { total: number; breakdown: Record<string, number> };
  };
  related_keywords: { keyword: string; modifier: string; frequency: number; type: string }[];
}

interface CategoryScorerProps {
  onAnalyzed?: (data: { keyword: string; platform: string; avgPrice: number; medianPrice: number; minPrice: number; maxPrice: number; avgReview: number; estMarginPct: number; competitionLevel: string; totalScore: number; isDemo: boolean }) => void;
}

export default function CategoryScorer({ onAnalyzed }: CategoryScorerProps) {
  const [keyword, setKeyword] = useState("");
  const [platform, setPlatform] = useState("smartstore");
  const [region, setRegion] = useState("kr");
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const [history, setHistory] = useState<any[]>([]);
  const [compareKeywords, setCompareKeywords] = useState("");
  const [compareResults, setCompareResults] = useState<any>(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/v1/market/history?limit=10")
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setHistory(data); })
      .catch(() => {});
  }, [result]);

  const analyze = async () => {
    if (!keyword.trim()) return;
    setLoading(true);
    setError("");
    setActiveSection("overview");
    try {
      const res = await fetch(
        `/api/v1/market/analyze?keyword=${encodeURIComponent(keyword)}&platform=${platform}&region=${region}`
      );
      const data = await res.json();
      if (!data.error) {
        setResult(data);
        onAnalyzed?.({
          keyword: data.keyword || keyword,
          platform,
          avgPrice: data.market_summary?.avg_price || 0,
          medianPrice: data.market_summary?.median_price || 0,
          minPrice: data.market_summary?.min_price || 0,
          maxPrice: data.market_summary?.max_price || 0,
          avgReview: data.market_summary?.avg_review || 0,
          estMarginPct: data.market_summary?.est_margin_pct || 0,
          competitionLevel: data.competitor_analysis?.concentration?.level || "medium",
          totalScore: data.scores?.total || 0,
          isDemo: !!data.is_demo,
        });
      } else {
        setError(data.error);
      }
    } catch {
      setError("분석하지 못했습니다. 서버가 켜져 있는지 확인하고 다시 시도하세요.");
    }
    setLoading(false);
  };

  const scoreColor = (v: number) => (v >= 70 ? "var(--green)" : v >= 40 ? "var(--yellow)" : "var(--red)");
  const badgeClass = (v: number) => (v >= 70 ? "badge-green" : v >= 40 ? "badge-yellow" : "badge-red");
  const compColor = (l: string) => (l === "low" ? "badge-green" : l === "medium" ? "badge-yellow" : "badge-red");
  const priColor = (p: string) => (p === "high" ? "badge-red" : p === "medium" ? "badge-yellow" : "badge-green");

  const sections = [
    { key: "overview", label: "종합 개요" },
    { key: "price", label: "가격 분석" },
    { key: "competitors", label: "경쟁사 분석" },
    { key: "strategy", label: "진입 전략" },
    { key: "products", label: "상품 목록" },
    { key: "history", label: "분석 이력" },
    { key: "compare", label: "키워드 비교" },
  ];

  const exportResult = (format: "csv" | "json") => {
    if (!result) return;
    window.open(`/api/v1/market/export?keyword=${encodeURIComponent(result.keyword)}&platform=${result.platform}&region=${region}&format=${format}`, "_blank");
  };

  const runCompare = async () => {
    if (!compareKeywords.trim()) return;
    setCompareLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/market/compare?keywords=${encodeURIComponent(compareKeywords)}&platform=${platform}&region=${region}`);
      const data = await res.json();
      if (data.error) setError(data.error);
      else setCompareResults(data);
    } catch {
      setError("비교하지 못했습니다. 서버가 켜져 있는지 확인하고 다시 시도하세요.");
    }
    setCompareLoading(false);
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Market Analysis</div>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700, letterSpacing: "-0.03em" }}>시장 분석</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 0 }}>
          키워드를 입력하면 시장 규모, 경쟁 강도, 가격 분포, 경쟁사 프로필, 진입 전략을 종합 분석합니다.
        </p>
      </div>

      <div className="card" style={{ display: "flex", gap: 10, marginBottom: 28, padding: 16, alignItems: "center" }}>
        <input
          placeholder="분석할 키워드 (예: 블루투스 이어폰)"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && analyze()}
          style={{ flex: 1, fontSize: 15, padding: "12px 16px", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 10 }}
        />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ width: "auto", padding: "12px 14px" }}>
          <option value="smartstore">스마트스토어</option>
          <option value="coupang">쿠팡</option>
          <option value="amazon">Amazon</option>
        </select>
        <select value={region} onChange={(e) => setRegion(e.target.value)} style={{ width: "auto", padding: "12px 14px" }}>
          <option value="kr">한국</option>
          <option value="us">미국</option>
          <option value="jp">일본</option>
        </select>
        <button onClick={analyze} disabled={loading} style={{ padding: "12px 28px", fontSize: 14, whiteSpace: "nowrap" }}>
          {loading ? "분석 중..." : "분석하기"}
        </button>
      </div>

      {error && <p role="alert" style={{ color: "var(--red)", fontSize: 13, marginBottom: 20 }}>{error}</p>}

      {/* Section navigation — always show when result exists or history tab selected */}
      {(result || activeSection === "history" || activeSection === "compare") && (
        <>
          <div style={{ display: "flex", gap: 2, marginBottom: 24, padding: 4, background: "var(--surface)", borderRadius: 12, border: "1px solid var(--border)" }}>
            {sections.map((s) => {
              const disabled = !result && s.key !== "history" && s.key !== "compare";
              return (
                <button
                  key={s.key}
                  onClick={() => !disabled && setActiveSection(s.key)}
                  style={{
                    background: activeSection === s.key ? "var(--accent-gradient)" : "transparent",
                    color: disabled ? "var(--text-tertiary)" : activeSection === s.key ? "#fff" : "var(--text-secondary)",
                    fontSize: 12,
                    padding: "8px 14px",
                    border: "none",
                    borderRadius: 8,
                    boxShadow: activeSection === s.key ? "0 2px 8px rgba(99,102,241,0.25)" : "none",
                    fontWeight: activeSection === s.key ? 600 : 500,
                    transition: "all 0.2s ease",
                    transform: "none",
                    cursor: disabled ? "not-allowed" : "pointer",
                    opacity: disabled ? 0.4 : 1,
                  }}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          {(activeSection === "compare" ? compareResults?.results.some((r: any) => r.is_demo) : activeSection !== "history" && result?.is_demo) && (
            <DemoNotice>
              쇼핑몰이 자동 접속을 막아 실제 상품을 가져오지 못했습니다. 아래 상품, 가격, 리뷰, 점수, 추천은 기능을 보여주는 예시이므로 사업 판단에 쓰지 마세요.
            </DemoNotice>
          )}

          {/* === OVERVIEW === */}
          {activeSection === "overview" && result && (
            <>
              {/* 종합 판정 */}
              <div className="card" style={{ marginBottom: 20, display: "flex", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 4 }}>
                    "{result.keyword}" 시장 종합 판정
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontSize: 48, fontWeight: 700, color: scoreColor(result.scores.total) }}>
                      {result.scores.total}
                    </span>
                    <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>/ 100</span>
                    <span className={`badge ${badgeClass(result.scores.total)}`} style={{ fontSize: 15, padding: "4px 14px" }}>
                      {result.recommendation}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 6, maxWidth: 500 }}>
                    {result.recommendation_detail}
                  </div>
                </div>
                <div style={{ textAlign: "right", fontSize: 13, color: "var(--text-secondary)" }}>
                  <div>검색 상품: {result.product_count}개</div>
                  <div>셀러 수: {result.market_summary.seller_count}개</div>
                  <div>수수료: {result.market_summary.platform_fee_pct}%</div>
                  <div style={{ marginTop: 8 }}>
                    <span className={`badge ${compColor(result.competitor_analysis.concentration.level)}`}>
                      시장 집중도: {result.competitor_analysis.concentration.level === "high" ? "과점" : result.competitor_analysis.concentration.level === "medium" ? "보통" : "분산"}
                    </span>
                  </div>
                </div>
              </div>

              {/* 내보내기 */}
              <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
                <button onClick={() => exportResult("csv")} style={{ padding: "6px 16px", fontSize: 13, background: "var(--surface)", border: "1px solid var(--border)" }}>
                  📊 CSV 다운로드
                </button>
                <button onClick={() => exportResult("json")} style={{ padding: "6px 16px", fontSize: 13, background: "var(--surface)", border: "1px solid var(--border)" }}>
                  📋 JSON 다운로드
                </button>
              </div>

              {/* 4 score cards */}
              <div className="grid grid-4" style={{ marginBottom: 20 }}>
                {([
                  { key: "demand" as const, label: "수요", desc: "추정 월간 검색량 기반" },
                  { key: "competition" as const, label: "경쟁", desc: "셀러 수, 리뷰 밀도 기반" },
                  { key: "margin" as const, label: "마진", desc: "소싱원가 대비 순이익" },
                  { key: "trend" as const, label: "트렌드", desc: "신규 진입자 비율 기반" },
                ]).map((s) => (
                  <div className="card" key={s.key}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h2 style={{ margin: 0 }}>{s.label}</h2>
                      <span style={{ fontSize: 28, fontWeight: 700, color: scoreColor(result.scores[s.key]) }}>
                        {result.scores[s.key]}
                      </span>
                    </div>
                    <div className="score-bar" style={{ marginTop: 10 }}>
                      <div
                        className={`fill ${result.scores[s.key] >= 70 ? "score-high" : result.scores[s.key] >= 40 ? "score-mid" : "score-low"}`}
                        style={{ width: `${result.scores[s.key]}%`, transition: "width 0.5s" }}
                      />
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 6 }}>{s.desc}</div>
                  </div>
                ))}
              </div>

              {/* Market summary + entry overview */}
              <div className="grid grid-2" style={{ marginBottom: 20 }}>
                <div className="card">
                  <h2>시장 규모</h2>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, fontSize: 13 }}>
                    <div>
                      <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>평균 판매가</div>
                      <div style={{ fontSize: 20, fontWeight: 700 }}>{result.market_summary.avg_price.toLocaleString()}원</div>
                    </div>
                    <div>
                      <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>중간 판매가</div>
                      <div style={{ fontSize: 20, fontWeight: 700 }}>{result.market_summary.median_price.toLocaleString()}원</div>
                    </div>
                    <div>
                      <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>예상 마진율</div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: scoreColor(result.market_summary.est_margin_pct >= 30 ? 70 : result.market_summary.est_margin_pct >= 15 ? 50 : 20) }}>
                        {result.market_summary.est_margin_pct}%
                      </div>
                    </div>
                    <div>
                      <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>추정 월간 검색량</div>
                      <div style={{ fontSize: 20, fontWeight: 700 }}>{result.market_summary.est_monthly_search.toLocaleString()}</div>
                    </div>
                    <div>
                      <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>가격 범위</div>
                      <div style={{ fontSize: 14 }}>{result.market_summary.min_price.toLocaleString()} ~ {result.market_summary.max_price.toLocaleString()}원</div>
                    </div>
                    <div>
                      <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>TOP10 진입 기회</div>
                      <div style={{ fontSize: 14 }}>
                        리뷰 300 미만: <strong>{result.market_summary.low_review_top10}개</strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="card">
                  <h2>진입 판단</h2>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                    <span style={{ fontSize: 24, fontWeight: 700, color: scoreColor(result.scores.total) }}>
                      {result.entry_strategy.overall}
                    </span>
                    <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      예상 준비기간: {result.entry_strategy.timeline}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, marginBottom: 16, color: "var(--text-secondary)" }}>
                    {result.entry_strategy.overall_detail}
                  </div>
                  {result.entry_strategy.recommended_initial_investment && (
                    <div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 4 }}>예상 초기 투자비</div>
                      <div style={{ fontSize: 22, fontWeight: 700 }}>
                        {result.entry_strategy.recommended_initial_investment.total.toLocaleString()}원
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 4 }}>
                        {Object.entries(result.entry_strategy.recommended_initial_investment.breakdown).map(([k, v]) => (
                          <span key={k} style={{ marginRight: 12 }}>{k}: {v.toLocaleString()}원</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Related keywords */}
              {result.related_keywords?.length > 0 && (
                <div className="card">
                  <h2>연관 키워드</h2>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {result.related_keywords.map((rk, i) => (
                      <button
                        key={i}
                        onClick={() => { setKeyword(rk.keyword); }}
                        style={{
                          fontSize: 12,
                          padding: "4px 10px",
                          background: "var(--surface-2)",
                          color: "var(--text-secondary)",
                          border: "1px solid var(--border)",
                          borderRadius: 16,
                          cursor: "pointer",
                        }}
                      >
                        {rk.keyword} <span style={{ opacity: 0.6 }}>({rk.frequency})</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* === PRICE DISTRIBUTION === */}
          {activeSection === "price" && result && (
            <>
              <div className="card" style={{ marginBottom: 20 }}>
                <h2>가격대별 분포</h2>
                <div style={{ display: "flex", gap: 2, alignItems: "flex-end", height: 200, marginBottom: 16 }}>
                  {result.price_distribution.bands.map((b, i) => {
                    const maxPct = Math.max(...result.price_distribution.bands.map((x) => x.pct), 1);
                    const height = (b.pct / maxPct) * 180;
                    const isSweetSpot = result.price_distribution.sweet_spot?.range_min === b.range_min;
                    const isGap = result.price_distribution.gap?.range_min === b.range_min;
                    return (
                      <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                        <div style={{ fontSize: 11, fontWeight: 600 }}>{b.count}개</div>
                        <div
                          style={{
                            width: "80%",
                            height,
                            background: isSweetSpot ? "var(--green)" : isGap ? "var(--yellow)" : "var(--accent)",
                            borderRadius: "4px 4px 0 0",
                            opacity: isSweetSpot || isGap ? 1 : 0.6,
                            position: "relative",
                          }}
                        >
                          {isSweetSpot && (
                            <div style={{ position: "absolute", top: -18, left: "50%", transform: "translateX(-50%)", fontSize: 10, color: "var(--green)", whiteSpace: "nowrap", fontWeight: 600 }}>
                              추천
                            </div>
                          )}
                          {isGap && (
                            <div style={{ position: "absolute", top: -18, left: "50%", transform: "translateX(-50%)", fontSize: 10, color: "var(--yellow)", whiteSpace: "nowrap", fontWeight: 600 }}>
                              기회
                            </div>
                          )}
                        </div>
                        <div style={{ fontSize: 10, color: "var(--text-secondary)", textAlign: "center" }}>
                          {(b.range_min / 1000).toFixed(0)}~{(b.range_max / 1000).toFixed(0)}K
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  단위: 천 원 (K) · <span style={{ color: "var(--green)" }}>■</span> 추천 가격대 · <span style={{ color: "var(--yellow)" }}>■</span> 미개척 기회
                </div>
              </div>

              <div className="grid grid-2" style={{ marginBottom: 20 }}>
                {result.price_distribution.sweet_spot && (
                  <div className="card" style={{ borderLeft: "3px solid var(--green)" }}>
                    <h2>추천 진입 가격대</h2>
                    <div style={{ fontSize: 22, fontWeight: 700, color: "var(--green)" }}>
                      {result.price_distribution.sweet_spot.range_min.toLocaleString()} ~ {result.price_distribution.sweet_spot.range_max.toLocaleString()}원
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 8 }}>
                      상품 {result.price_distribution.sweet_spot.count}개 · 평균 리뷰 {result.price_distribution.sweet_spot.avg_reviews.toLocaleString()}개 ·
                      경쟁 <span className={`badge ${compColor(result.price_distribution.sweet_spot.competition_level)}`}>
                        {result.price_distribution.sweet_spot.competition_level === "low" ? "낮음" : result.price_distribution.sweet_spot.competition_level === "medium" ? "보통" : "높음"}
                      </span>
                    </div>
                  </div>
                )}
                {result.price_distribution.gap && (
                  <div className="card" style={{ borderLeft: "3px solid var(--yellow)" }}>
                    <h2>미개척 가격대</h2>
                    <div style={{ fontSize: 22, fontWeight: 700, color: "var(--yellow)" }}>
                      {result.price_distribution.gap.range_min.toLocaleString()} ~ {result.price_distribution.gap.range_max.toLocaleString()}원
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 8 }}>
                      상품 {result.price_distribution.gap.count}개 · 이 가격대는 경쟁 상품이 거의 없어 선점 기회가 있습니다.
                    </div>
                  </div>
                )}
              </div>

              {/* Price band detail table */}
              <div className="card">
                <h2>가격대별 경쟁 상세</h2>
                <table>
                  <thead>
                    <tr>
                      <th>가격대</th>
                      <th style={{ textAlign: "right" }}>상품 수</th>
                      <th style={{ textAlign: "right" }}>비중</th>
                      <th style={{ textAlign: "right" }}>평균 리뷰</th>
                      <th>경쟁 강도</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.price_distribution.bands.map((b, i) => (
                      <tr key={i}>
                        <td>{b.range_min.toLocaleString()} ~ {b.range_max.toLocaleString()}원</td>
                        <td style={{ textAlign: "right" }}>{b.count}개</td>
                        <td style={{ textAlign: "right" }}>{b.pct}%</td>
                        <td style={{ textAlign: "right" }}>{b.avg_reviews.toLocaleString()}</td>
                        <td><span className={`badge ${compColor(b.competition_level)}`}>
                          {b.competition_level === "low" ? "낮음" : b.competition_level === "medium" ? "보통" : "높음"}
                        </span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* === COMPETITORS === */}
          {activeSection === "competitors" && result && (
            <>
              <div className="card" style={{ marginBottom: 20 }}>
                <h2>시장 집중도</h2>
                <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
                  <div>
                    <span
                      className={`badge ${compColor(result.competitor_analysis.concentration.level)}`}
                      style={{ fontSize: 16, padding: "6px 16px" }}
                    >
                      {result.competitor_analysis.concentration.level === "high" ? "과점 시장" : result.competitor_analysis.concentration.level === "medium" ? "적정 경쟁" : "분산 시장"}
                    </span>
                  </div>
                  <div style={{ fontSize: 13 }}>
                    <div>총 셀러: <strong>{result.competitor_analysis.total_sellers}개</strong></div>
                    <div>상위 3개 점유율: <strong>{result.competitor_analysis.concentration.top3_share}%</strong></div>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", flex: 1 }}>
                    {result.competitor_analysis.concentration.detail}
                  </div>
                </div>
              </div>

              {/* Top sellers */}
              <div className="card">
                <h2>주요 경쟁사 프로필</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {result.competitor_analysis.top_sellers.map((c, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        gap: 16,
                        alignItems: "center",
                        padding: "12px 0",
                        borderBottom: i < result.competitor_analysis.top_sellers.length - 1 ? "1px solid var(--border)" : "none",
                      }}
                    >
                      <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--surface-2)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 14, flexShrink: 0 }}>
                        {i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                          <strong style={{ fontSize: 14 }}>{c.seller_name}</strong>
                          <span className={`badge ${c.seller_type === "대형" ? "badge-red" : c.seller_type === "중형" ? "badge-yellow" : "badge-green"}`}>
                            {c.seller_type}
                          </span>
                          <span className="badge badge-yellow" style={{ fontSize: 10 }}>{c.price_strategy}</span>
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-secondary)", display: "flex", gap: 16 }}>
                          <span>상품 {c.product_count}개</span>
                          <span>총 리뷰 {c.total_reviews.toLocaleString()}</span>
                          <span>평균가 {c.avg_price.toLocaleString()}원</span>
                          <span>점유율 {c.market_share_pct}%</span>
                        </div>
                        {(c.strengths.length > 0 || c.weaknesses.length > 0) && (
                          <div style={{ fontSize: 11, marginTop: 4, display: "flex", gap: 12 }}>
                            {c.strengths.map((s, j) => (
                              <span key={j} style={{ color: "var(--green)" }}>+ {s}</span>
                            ))}
                            {c.weaknesses.map((w, j) => (
                              <span key={j} style={{ color: "var(--red)" }}>- {w}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* === ENTRY STRATEGY === */}
          {activeSection === "strategy" && result && (
            <>
              {/* Overall */}
              <div className="card" style={{ marginBottom: 20, borderLeft: `3px solid ${scoreColor(result.scores.total)}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <h2>종합 진입 판단: {result.entry_strategy.overall}</h2>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      {result.entry_strategy.overall_detail}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>예상 준비기간</div>
                    <div style={{ fontSize: 20, fontWeight: 700 }}>{result.entry_strategy.timeline}</div>
                  </div>
                </div>
              </div>

              {/* Strategies by category */}
              <div style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: 16, marginBottom: 12 }}>전략 카테고리별 액션</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {result.entry_strategy.strategies.map((s, i) => (
                    <div className="card" key={i}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className="badge badge-yellow">{s.category}</span>
                          <strong style={{ fontSize: 14 }}>{s.title}</strong>
                        </div>
                        <span className={`badge ${priColor(s.priority)}`}>
                          {s.priority === "high" ? "높음" : s.priority === "medium" ? "보통" : "낮음"}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{s.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action items & Risks side by side */}
              <div className="grid grid-2" style={{ marginBottom: 20 }}>
                <div className="card">
                  <h2>실행 체크리스트</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {result.entry_strategy.action_items.map((a, i) => (
                      <div key={i} style={{ fontSize: 13, display: "flex", gap: 8, alignItems: "flex-start" }}>
                        <span style={{ color: "var(--accent)", flexShrink: 0 }}>□</span>
                        <span>{a}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card">
                  <h2>리스크 요인</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {result.entry_strategy.risks.length > 0 ? (
                      result.entry_strategy.risks.map((r, i) => (
                        <div key={i} style={{ fontSize: 13, display: "flex", gap: 8, alignItems: "flex-start" }}>
                          <span style={{ color: "var(--red)", flexShrink: 0 }}>⚠</span>
                          <span>{r}</span>
                        </div>
                      ))
                    ) : (
                      <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>특별한 리스크 없음</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Investment estimate */}
              {result.entry_strategy.recommended_initial_investment && (
                <div className="card">
                  <h2>예상 초기 투자비</h2>
                  <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
                    <div>
                      <div style={{ fontSize: 32, fontWeight: 700 }}>
                        {result.entry_strategy.recommended_initial_investment.total.toLocaleString()}원
                      </div>
                    </div>
                    <div style={{ flex: 1, display: "flex", gap: 12, flexWrap: "wrap" }}>
                      {Object.entries(result.entry_strategy.recommended_initial_investment.breakdown).map(([k, v]) => (
                        <div key={k} style={{ background: "var(--surface-2)", borderRadius: 8, padding: "8px 14px", fontSize: 12 }}>
                          <div style={{ color: "var(--text-secondary)" }}>{k}</div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{v.toLocaleString()}원</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* === PRODUCTS === */}
          {activeSection === "products" && result && (
            <div className="card" style={{ overflow: "auto" }}>
              <h2>검색 상품 ({result.products.length}개)</h2>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>상품명</th>
                    <th style={{ textAlign: "right" }}>가격</th>
                    <th style={{ textAlign: "right" }}>리뷰 수</th>
                    <th>셀러</th>
                    <th>소스</th>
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
                      <td>
                        <span className={`badge ${p.source === "demo" ? "badge-yellow" : "badge-green"}`} style={{ fontSize: 10 }}>
                          {p.source === "demo" ? "예시" : "실시간"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeSection === "history" && (
            <div className="card" style={{ overflow: "auto" }}>
              <h2>분석 이력 (최근 10건)</h2>
              {history.length === 0 ? (
                <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>아직 분석 이력이 없습니다. 키워드를 검색하면 자동 저장됩니다.</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>키워드</th>
                      <th>플랫폼</th>
                      <th style={{ textAlign: "right" }}>점수</th>
                      <th>판정</th>
                      <th style={{ textAlign: "right" }}>평균가</th>
                      <th style={{ textAlign: "right" }}>상품수</th>
                      <th style={{ textAlign: "right" }}>마진율</th>
                      <th>분석일시</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h: any) => (
                      <tr key={h.id} style={{ cursor: "pointer" }} onClick={() => { setKeyword(h.keyword); setPlatform(h.platform); }}>
                        <td style={{ fontWeight: 600 }}>{h.keyword}</td>
                        <td>{h.platform}</td>
                        <td style={{ textAlign: "right", color: scoreColor(h.total_score), fontWeight: 600 }}>{h.total_score}</td>
                        <td><span className={`badge ${badgeClass(h.total_score)}`} style={{ fontSize: 10 }}>{h.recommendation}</span></td>
                        <td style={{ textAlign: "right" }}>{(h.avg_price || 0).toLocaleString()}원</td>
                        <td style={{ textAlign: "right" }}>{h.product_count}</td>
                        <td style={{ textAlign: "right" }}>{h.est_margin_pct}%</td>
                        <td style={{ color: "var(--text-secondary)", fontSize: 12 }}>
                          {h.created_at ? new Date(h.created_at).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* === COMPARE === */}
          {activeSection === "compare" && (
            <div>
              <div className="card" style={{ marginBottom: 20 }}>
                <h2>키워드 비교 분석</h2>
                <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 12 }}>
                  쉼표(,)로 구분하여 2~5개 키워드를 입력하면 한눈에 비교합니다.
                </p>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    placeholder="예: 무선이어폰, 블루투스스피커, 마우스패드"
                    value={compareKeywords}
                    onChange={(e) => setCompareKeywords(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && runCompare()}
                    style={{ flex: 1, fontSize: 14, padding: "10px 14px" }}
                  />
                  <button onClick={runCompare} disabled={compareLoading} style={{ padding: "10px 20px", fontSize: 14 }}>
                    {compareLoading ? "비교 중..." : "비교 분석"}
                  </button>
                </div>
              </div>

              {compareResults && (
                <>
                  {compareResults.best_keyword && (
                    <div className="card" style={{ marginBottom: 20, borderLeft: "3px solid var(--green)" }}>
                      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                        🏆 추천 키워드: <span style={{ color: "var(--green)" }}>{compareResults.best_keyword}</span>
                      </div>
                      <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                        종합 점수 {compareResults.best_score}점으로 비교 키워드 중 가장 유리한 시장입니다.
                      </div>
                    </div>
                  )}

                  <div className="card" style={{ overflow: "auto" }}>
                    <table>
                      <thead>
                        <tr>
                          <th>키워드</th>
                          <th style={{ textAlign: "right" }}>종합</th>
                          <th style={{ textAlign: "right" }}>수요</th>
                          <th style={{ textAlign: "right" }}>경쟁</th>
                          <th style={{ textAlign: "right" }}>마진</th>
                          <th style={{ textAlign: "right" }}>트렌드</th>
                          <th>판정</th>
                          <th style={{ textAlign: "right" }}>평균가</th>
                          <th style={{ textAlign: "right" }}>상품수</th>
                          <th style={{ textAlign: "right" }}>셀러수</th>
                          <th style={{ textAlign: "right" }}>마진율</th>
                        </tr>
                      </thead>
                      <tbody>
                        {compareResults.results.map((r: any) => (
                          <tr key={r.keyword} style={{ background: r.keyword === compareResults.best_keyword ? "rgba(34,197,94,0.08)" : undefined }}>
                            <td style={{ fontWeight: 600 }}>{r.keyword}</td>
                            {r.error ? (
                              <td colSpan={10} style={{ color: "var(--red)" }}>{r.error}</td>
                            ) : (
                              <>
                                <td style={{ textAlign: "right", fontWeight: 700, color: scoreColor(r.scores.total) }}>{r.scores.total}</td>
                                <td style={{ textAlign: "right", color: scoreColor(r.scores.demand) }}>{r.scores.demand}</td>
                                <td style={{ textAlign: "right", color: scoreColor(r.scores.competition) }}>{r.scores.competition}</td>
                                <td style={{ textAlign: "right", color: scoreColor(r.scores.margin) }}>{r.scores.margin}</td>
                                <td style={{ textAlign: "right", color: scoreColor(r.scores.trend) }}>{r.scores.trend}</td>
                                <td><span className={`badge ${badgeClass(r.scores.total)}`} style={{ fontSize: 10 }}>{r.recommendation}</span></td>
                                <td style={{ textAlign: "right" }}>{(r.avg_price || 0).toLocaleString()}원</td>
                                <td style={{ textAlign: "right" }}>{r.product_count}</td>
                                <td style={{ textAlign: "right" }}>{r.seller_count}</td>
                                <td style={{ textAlign: "right" }}>{r.est_margin_pct}%</td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Score bar chart */}
                  <div className="card" style={{ marginTop: 20 }}>
                    <h3 style={{ fontSize: 15, marginBottom: 12 }}>점수 비교 차트</h3>
                    {compareResults.results.filter((r: any) => !r.error).map((r: any) => (
                      <div key={r.keyword} style={{ marginBottom: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                          <span style={{ fontWeight: 600 }}>{r.keyword}</span>
                          <span style={{ color: scoreColor(r.scores.total) }}>{r.scores.total}점</span>
                        </div>
                        <div style={{ background: "var(--surface)", borderRadius: 4, height: 24, overflow: "hidden", display: "flex" }}>
                          <div style={{ width: `${r.scores.demand}%`, background: "#3b82f6", height: "100%" }} title={`수요 ${r.scores.demand}`} />
                          <div style={{ width: `${r.scores.competition * 0.3}%`, background: "#f59e0b", height: "100%" }} title={`경쟁 ${r.scores.competition}`} />
                          <div style={{ width: `${r.scores.margin * 0.3}%`, background: "#22c55e", height: "100%" }} title={`마진 ${r.scores.margin}`} />
                          <div style={{ width: `${r.scores.trend * 0.1}%`, background: "#a855f7", height: "100%" }} title={`트렌드 ${r.scores.trend}`} />
                        </div>
                        <div style={{ display: "flex", gap: 12, fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                          <span>🔵 수요 {r.scores.demand}</span>
                          <span>🟡 경쟁 {r.scores.competition}</span>
                          <span>🟢 마진 {r.scores.margin}</span>
                          <span>🟣 트렌드 {r.scores.trend}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
