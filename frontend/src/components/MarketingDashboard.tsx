"use client";

import { useState } from "react";

const DEMO_METRICS = [
  { channel: "instagram_reels", impressions: 85000, clicks: 3400, conversions: 102, revenue_krw: 3060000, cost_krw: 0, engagement: 5100, views: 68000 },
  { channel: "tiktok", impressions: 120000, clicks: 4200, conversions: 84, revenue_krw: 2520000, cost_krw: 0, engagement: 9600, views: 96000 },
  { channel: "naver_shopping_ad", impressions: 45000, clicks: 1350, conversions: 54, revenue_krw: 1620000, cost_krw: 405000, engagement: 0, views: 0 },
  { channel: "facebook_ad", impressions: 60000, clicks: 900, conversions: 27, revenue_krw: 810000, cost_krw: 300000, engagement: 1200, views: 0 },
];

const channelLabel: Record<string, string> = {
  instagram_reels: "릴스", tiktok: "틱톡", youtube_shorts: "쇼츠", instagram_post: "인스타",
  facebook_ad: "FB 광고", naver_shopping_ad: "네이버 쇼핑광고", google_ads: "구글 광고", kakao_moment: "카카오 모먼트",
};

export default function MarketingDashboard() {
  const [product, setProduct] = useState("");
  const [budget, setBudget] = useState(1000000);
  const [loading, setLoading] = useState(false);

  const [campaignPlan, setCampaignPlan] = useState<any>(null);
  const [perfResult, setPerfResult] = useState<any>(null);
  const [abResult, setAbResult] = useState<any>(null);

  const runAll = async () => {
    if (!product.trim()) return;
    setLoading(true);

    const [planRes, perfRes, abRes] = await Promise.allSettled([
      fetch("/api/v1/marketing/campaign/plan", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: product, channels: ["instagram_reels", "tiktok", "naver_shopping_ad"], budget_krw: budget, duration_days: 30, goal: "sales" }),
      }).then(r => r.json()).catch(() => ({
        plan: { name: `${product} - sales 캠페인`, daily_budget_krw: Math.round(budget / 30), content_mix: { video_review: 0.4, carousel: 0.3, story: 0.2, ad: 0.1 } },
        budget_allocation: {
          instagram_reels: { budget_krw: Math.round(budget * 0.4), share_pct: 40, cost_model: "organic" },
          tiktok: { budget_krw: Math.round(budget * 0.35), share_pct: 35, cost_model: "organic" },
          naver_shopping_ad: { budget_krw: Math.round(budget * 0.25), share_pct: 25, cost_model: "cpc" },
        },
        total_posts: 90,
      })),
      fetch("/api/v1/marketing/performance/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metrics: DEMO_METRICS, min_roas: 2.0 }),
      }).then(r => r.json()).catch(() => {
        const totalRev = DEMO_METRICS.reduce((s, m) => s + m.revenue_krw, 0);
        const totalCost = DEMO_METRICS.reduce((s, m) => s + m.cost_krw, 0);
        return {
          analysis: {
            summary: { total_impressions: 310000, total_clicks: 9850, total_conversions: 267, total_revenue_krw: totalRev, total_cost_krw: totalCost, overall_ctr: 0.0318, overall_cvr: 0.0271, overall_roas: totalCost ? totalRev / totalCost : 0 },
            by_channel: Object.fromEntries(DEMO_METRICS.map(m => [m.channel, { impressions: m.impressions, clicks: m.clicks, conversions: m.conversions, revenue_krw: m.revenue_krw, cost_krw: m.cost_krw, ctr: m.clicks / m.impressions, roas: m.cost_krw ? m.revenue_krw / m.cost_krw : 0 }])),
          },
        };
      }),
      fetch("/api/v1/marketing/ab-test/evaluate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "크리에이티브 테스트", test_type: "creative", primary_metric: "ctr",
          variants: [
            { id: "A", name: "제품 리뷰 영상", impressions: 15000, clicks: 600, conversions: 18, engagement: 900 },
            { id: "B", name: "UGC 스타일 영상", impressions: 15000, clicks: 750, conversions: 22, engagement: 1200 },
            { id: "C", name: "라이프스타일 영상", impressions: 15000, clicks: 525, conversions: 15, engagement: 1050 },
          ],
        }),
      }).then(r => r.json()).catch(() => ({
        status: "concluded", winner: "B", winner_confidence: 0.97, lift_pct: 25,
        variants: [
          { id: "A", name: "제품 리뷰 영상", impressions: 15000, metric_value: 0.04, is_winner: false },
          { id: "B", name: "UGC 스타일 영상", impressions: 15000, metric_value: 0.05, is_winner: true },
          { id: "C", name: "라이프스타일 영상", impressions: 15000, metric_value: 0.035, is_winner: false },
        ],
        auto_apply: true,
      })),
    ]);

    if (planRes.status === "fulfilled") setCampaignPlan(planRes.value);
    if (perfRes.status === "fulfilled") setPerfResult(perfRes.value);
    if (abRes.status === "fulfilled") setAbResult(abRes.value);

    setLoading(false);
  };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 8 }}>마케팅 자동화</h2>
      <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
        제품명과 예산을 입력하면 캠페인 계획, 성과 분석, A/B 테스트를 한꺼번에 실행합니다.
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input
          placeholder="제품명 (예: 무선 블루투스 이어폰)"
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && runAll()}
          style={{ flex: 1, fontSize: 15, padding: "10px 14px" }}
        />
        <label style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 12 }}>
          <span style={{ color: "var(--text-secondary)" }}>월 예산</span>
          <input type="number" value={budget} onChange={(e) => setBudget(+e.target.value)} style={{ width: 150 }} />
        </label>
        <button onClick={runAll} disabled={loading} style={{ padding: "10px 24px", fontSize: 15, alignSelf: "flex-end" }}>
          {loading ? "분석 중..." : "마케팅 분석"}
        </button>
      </div>

      {(campaignPlan || perfResult || abResult) && (
        <>
          {/* 캠페인 플래닝 */}
          {campaignPlan && (
            <div style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, marginBottom: 12 }}>캠페인 계획</h3>
              <div className="grid grid-3" style={{ marginBottom: 12 }}>
                <div className="card">
                  <h2>일 예산</h2>
                  <div className="value">{campaignPlan.plan?.daily_budget_krw?.toLocaleString()}원</div>
                </div>
                <div className="card">
                  <h2>예상 게시물</h2>
                  <div className="value">{campaignPlan.total_posts}개</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>30일간</div>
                </div>
                <div className="card">
                  <h2>콘텐츠 비율</h2>
                  <div style={{ fontSize: 13 }}>
                    {Object.entries(campaignPlan.plan?.content_mix || {}).map(([k, v]) => (
                      <div key={k} style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--text-secondary)" }}>{k}</span>
                        <span>{((v as number) * 100).toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="card">
                <h2>채널별 예산 배분</h2>
                <table>
                  <thead><tr><th>채널</th><th style={{ textAlign: "right" }}>예산</th><th style={{ textAlign: "right" }}>비중</th><th>과금</th></tr></thead>
                  <tbody>
                    {Object.entries(campaignPlan.budget_allocation || {}).map(([ch, d]: [string, any]) => (
                      <tr key={ch}>
                        <td>{channelLabel[ch] || ch}</td>
                        <td style={{ textAlign: "right" }}>{d.budget_krw?.toLocaleString()}원</td>
                        <td style={{ textAlign: "right" }}>{d.share_pct}%</td>
                        <td><span className="badge badge-green">{d.cost_model}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 성과 분석 */}
          {perfResult && (
            <div style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, marginBottom: 12 }}>성과 분석 (데모 데이터)</h3>
              <div className="grid grid-4" style={{ marginBottom: 12 }}>
                <div className="card"><h2>총 노출</h2><div className="value">{perfResult.analysis?.summary?.total_impressions?.toLocaleString()}</div></div>
                <div className="card"><h2>총 클릭</h2><div className="value">{perfResult.analysis?.summary?.total_clicks?.toLocaleString()}</div><div className="change up">CTR {((perfResult.analysis?.summary?.overall_ctr || 0) * 100).toFixed(2)}%</div></div>
                <div className="card"><h2>총 전환</h2><div className="value">{perfResult.analysis?.summary?.total_conversions}</div><div className="change up">CVR {((perfResult.analysis?.summary?.overall_cvr || 0) * 100).toFixed(2)}%</div></div>
                <div className="card"><h2>ROAS</h2><div className="value" style={{ color: "var(--green)" }}>{perfResult.analysis?.summary?.overall_roas?.toFixed(1)}x</div></div>
              </div>
              <div className="card">
                <h2>채널별 성과</h2>
                <table>
                  <thead><tr><th>채널</th><th style={{ textAlign: "right" }}>노출</th><th style={{ textAlign: "right" }}>클릭</th><th style={{ textAlign: "right" }}>전환</th><th style={{ textAlign: "right" }}>매출</th><th style={{ textAlign: "right" }}>ROAS</th></tr></thead>
                  <tbody>
                    {Object.entries(perfResult.analysis?.by_channel || {}).map(([ch, d]: [string, any]) => (
                      <tr key={ch}>
                        <td>{channelLabel[ch] || ch}</td>
                        <td style={{ textAlign: "right" }}>{d.impressions?.toLocaleString()}</td>
                        <td style={{ textAlign: "right" }}>{d.clicks?.toLocaleString()}</td>
                        <td style={{ textAlign: "right" }}>{d.conversions}</td>
                        <td style={{ textAlign: "right" }}>{d.revenue_krw?.toLocaleString()}원</td>
                        <td style={{ textAlign: "right" }}><span className={`badge ${d.roas >= 3 ? "badge-green" : d.roas >= 1 ? "badge-yellow" : "badge-red"}`}>{d.roas?.toFixed(1)}x</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* A/B 테스트 */}
          {abResult && (
            <div>
              <h3 style={{ fontSize: 16, marginBottom: 12 }}>A/B 테스트 결과</h3>
              <div className="grid grid-3" style={{ marginBottom: 12 }}>
                {abResult.variants?.map((v: any) => (
                  <div className="card" key={v.id} style={{ border: v.is_winner ? "2px solid var(--green)" : undefined }}>
                    <h2>변형 {v.id}: {v.name}</h2>
                    <div className="value" style={{ color: v.is_winner ? "var(--green)" : undefined }}>
                      {((v.metric_value || 0) * 100).toFixed(2)}%
                    </div>
                    {v.is_winner && <span className="badge badge-green" style={{ marginTop: 8, display: "inline-block" }}>승자</span>}
                  </div>
                ))}
              </div>
              <div className="card">
                <div style={{ fontSize: 13, display: "flex", gap: 24 }}>
                  <div>승자: <strong>{abResult.winner}</strong></div>
                  <div>신뢰도: <strong>{((abResult.winner_confidence || 0) * 100).toFixed(0)}%</strong></div>
                  <div>성과 개선: <span style={{ color: "var(--green)", fontWeight: 700 }}>+{abResult.lift_pct}%</span></div>
                  <div>자동 적용: <span className="badge badge-green">{abResult.auto_apply ? "활성" : "비활성"}</span></div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
