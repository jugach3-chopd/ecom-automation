"use client";

import { useState } from "react";

type SubTab = "campaign" | "performance" | "abtest";

const DEMO_METRICS = [
  { channel: "instagram_reels", impressions: 85000, clicks: 3400, conversions: 102, revenue_krw: 3060000, cost_krw: 0, engagement: 5100, views: 68000 },
  { channel: "tiktok", impressions: 120000, clicks: 4200, conversions: 84, revenue_krw: 2520000, cost_krw: 0, engagement: 9600, views: 96000 },
  { channel: "naver_shopping_ad", impressions: 45000, clicks: 1350, conversions: 54, revenue_krw: 1620000, cost_krw: 405000, engagement: 0, views: 0 },
  { channel: "facebook_ad", impressions: 60000, clicks: 900, conversions: 27, revenue_krw: 810000, cost_krw: 300000, engagement: 1200, views: 0 },
];

export default function MarketingDashboard() {
  const [sub, setSub] = useState<SubTab>("campaign");

  // Campaign
  const [cProduct, setCProduct] = useState("");
  const [cBudget, setCBudget] = useState(1000000);
  const [cDuration, setCDuration] = useState(30);
  const [cGoal, setCGoal] = useState("sales");
  const [cChannels, setCChannels] = useState(["instagram_reels", "tiktok"]);
  const [campaignPlan, setCampaignPlan] = useState<any>(null);

  // Performance
  const [perfResult, setPerfResult] = useState<any>(null);
  const [recommendation, setRecommendation] = useState<any>(null);

  // A/B Test
  const [abResult, setAbResult] = useState<any>(null);

  const toggleChannel = (ch: string) => {
    setCChannels(prev => prev.includes(ch) ? prev.filter(c => c !== ch) : [...prev, ch]);
  };

  const createPlan = async () => {
    try {
      const res = await fetch("/api/v1/marketing/campaign/plan", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: cProduct, channels: cChannels, budget_krw: cBudget, duration_days: cDuration, goal: cGoal }),
      });
      setCampaignPlan(await res.json());
    } catch {
      setCampaignPlan({
        plan: { name: `${cProduct} - ${cGoal} 캠페인`, channels: cChannels, daily_budget_krw: Math.round(cBudget / cDuration), total_budget_krw: cBudget, duration_days: cDuration, goal: cGoal, content_mix: { video_review: 0.4, carousel: 0.3, story: 0.2, ad: 0.1 } },
        budget_allocation: Object.fromEntries(cChannels.map((ch, i) => [ch, { budget_krw: Math.round(cBudget / cChannels.length), share_pct: +(100 / cChannels.length).toFixed(1), cost_model: "organic" }])),
        total_posts: cDuration * cChannels.length * 2,
      });
    }
  };

  const analyzePerf = async () => {
    try {
      const res = await fetch("/api/v1/marketing/performance/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metrics: DEMO_METRICS, min_roas: 2.0 }),
      });
      setPerfResult(await res.json());
    } catch {
      const totalRev = DEMO_METRICS.reduce((s, m) => s + m.revenue_krw, 0);
      const totalCost = DEMO_METRICS.reduce((s, m) => s + m.cost_krw, 0);
      setPerfResult({
        analysis: {
          summary: { total_impressions: 310000, total_clicks: 9850, total_conversions: 267, total_revenue_krw: totalRev, total_cost_krw: totalCost, overall_ctr: 0.0318, overall_cvr: 0.0271, overall_roas: totalCost ? totalRev / totalCost : 0 },
          by_channel: Object.fromEntries(DEMO_METRICS.map(m => [m.channel, { impressions: m.impressions, clicks: m.clicks, conversions: m.conversions, revenue_krw: m.revenue_krw, cost_krw: m.cost_krw, ctr: m.clicks / m.impressions, roas: m.cost_krw ? m.revenue_krw / m.cost_krw : 0, engagement_rate: m.engagement / m.impressions }])),
        },
        optimization_actions: [
          { type: "increase_budget", channel: "naver_shopping_ad", reason: "ROAS 4.0x — 고성과 채널", priority: 1 },
          { type: "decrease_budget", channel: "facebook_ad", reason: "ROAS 2.7x < 목표 대비 낮음", priority: 2 },
        ],
      });
    }
  };

  const getRecommendation = async () => {
    try {
      const res = await fetch("/api/v1/marketing/optimize/recommend", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metrics: DEMO_METRICS, min_roas: 2.0, ab_results: [] }),
      });
      setRecommendation(await res.json());
    } catch {
      setRecommendation({
        overall_grade: "B", roas: 3.2,
        actions: { budget_changes: [{ channel: "naver_shopping_ad", type: "increase_budget", reason: "ROAS 4.0x" }], content_changes: [], channels_to_pause: [] },
        next_tests: [{ type: "creative", desc: "영상 스타일 테스트" }, { type: "hook", desc: "훅 유형 테스트" }],
      });
    }
  };

  const runABTest = async () => {
    try {
      const res = await fetch("/api/v1/marketing/ab-test/evaluate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "크리에이티브 테스트", test_type: "creative", primary_metric: "ctr",
          variants: [
            { id: "A", name: "제품 리뷰 영상", description: "전통적 리뷰", impressions: 15000, clicks: 600, conversions: 18, engagement: 900 },
            { id: "B", name: "UGC 스타일 영상", description: "UGC 느낌", impressions: 15000, clicks: 750, conversions: 22, engagement: 1200 },
            { id: "C", name: "라이프스타일 영상", description: "감성적", impressions: 15000, clicks: 525, conversions: 15, engagement: 1050 },
          ],
        }),
      });
      setAbResult(await res.json());
    } catch {
      setAbResult({
        status: "concluded", winner: "B", winner_confidence: 0.97, lift_pct: 25,
        variants: [
          { id: "A", name: "제품 리뷰 영상", impressions: 15000, metric_value: 0.04, is_winner: false },
          { id: "B", name: "UGC 스타일 영상", impressions: 15000, metric_value: 0.05, is_winner: true },
          { id: "C", name: "라이프스타일 영상", impressions: 15000, metric_value: 0.035, is_winner: false },
        ],
        auto_apply: true,
      });
    }
  };

  const allChannels = ["instagram_reels", "tiktok", "youtube_shorts", "instagram_post", "facebook_ad", "naver_shopping_ad", "google_ads", "kakao_moment"];
  const channelLabel: Record<string, string> = { instagram_reels: "릴스", tiktok: "틱톡", youtube_shorts: "쇼츠", instagram_post: "인스타", facebook_ad: "FB 광고", naver_shopping_ad: "네이버 쇼핑광고", google_ads: "구글 광고", kakao_moment: "카카오 모먼트" };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 16 }}>마케팅 자동화</h2>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {([["campaign", "캠페인 플래닝"], ["performance", "성과 분석"], ["abtest", "A/B 테스트"]] as [SubTab, string][]).map(([k, label]) => (
          <button key={k} onClick={() => setSub(k)} style={{ background: sub === k ? "var(--accent)" : "var(--surface-2)", color: sub === k ? "#fff" : "var(--text-secondary)", fontSize: 13 }}>{label}</button>
        ))}
      </div>

      {sub === "campaign" && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>제품명</span><input value={cProduct} onChange={e => setCProduct(e.target.value)} placeholder="무선 블루투스 이어폰" /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>총 예산 (원)</span><input type="number" value={cBudget} onChange={e => setCBudget(+e.target.value)} /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>기간 (일)</span><input type="number" value={cDuration} onChange={e => setCDuration(+e.target.value)} /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>목표</span>
              <select value={cGoal} onChange={e => setCGoal(e.target.value)}>
                <option value="sales">매출</option>
                <option value="traffic">트래픽</option>
                <option value="brand_awareness">브랜드 인지도</option>
                <option value="engagement">참여도</option>
              </select>
            </label>
          </div>
          <div style={{ marginBottom: 16 }}>
            <span style={{ fontSize: 13, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>채널 선택</span>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {allChannels.map(ch => (
                <button key={ch} onClick={() => toggleChannel(ch)} style={{ fontSize: 12, padding: "4px 10px", background: cChannels.includes(ch) ? "var(--accent)" : "var(--surface-2)", color: cChannels.includes(ch) ? "#fff" : "var(--text-secondary)" }}>
                  {channelLabel[ch] || ch}
                </button>
              ))}
            </div>
          </div>
          <button onClick={createPlan}>캠페인 자동 생성</button>
          {campaignPlan && (
            <div style={{ marginTop: 20 }}>
              <div className="grid grid-4">
                <div className="card"><h2>캠페인명</h2><div style={{ fontSize: 16, fontWeight: 600 }}>{campaignPlan.plan.name}</div></div>
                <div className="card"><h2>일 예산</h2><div className="value">{campaignPlan.plan.daily_budget_krw?.toLocaleString()}원</div></div>
                <div className="card"><h2>예상 게시물 수</h2><div className="value">{campaignPlan.total_posts}개</div></div>
                <div className="card"><h2>콘텐츠 믹스</h2><div style={{ fontSize: 13 }}>{Object.entries(campaignPlan.plan.content_mix || {}).map(([k, v]) => <div key={k}>{k}: {((v as number) * 100).toFixed(0)}%</div>)}</div></div>
              </div>
              <div className="card" style={{ marginTop: 16 }}>
                <h2>채널별 예산 배분</h2>
                <table>
                  <thead><tr><th>채널</th><th style={{ textAlign: "right" }}>예산</th><th style={{ textAlign: "right" }}>비중</th><th>과금 모델</th></tr></thead>
                  <tbody>
                    {Object.entries(campaignPlan.budget_allocation || {}).map(([ch, data]: [string, any]) => (
                      <tr key={ch}><td>{channelLabel[ch] || ch}</td><td style={{ textAlign: "right" }}>{data.budget_krw?.toLocaleString()}원</td><td style={{ textAlign: "right" }}>{data.share_pct}%</td><td><span className="badge badge-green">{data.cost_model}</span></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {sub === "performance" && (
        <div>
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <button onClick={analyzePerf}>데모 성과 분석</button>
            <button onClick={getRecommendation} style={{ background: "var(--surface-2)", color: "var(--text-secondary)" }}>AI 최적화 추천</button>
          </div>
          {perfResult && (
            <>
              <div className="grid grid-4">
                <div className="card"><h2>총 노출</h2><div className="value">{perfResult.analysis?.summary?.total_impressions?.toLocaleString()}</div></div>
                <div className="card"><h2>총 클릭</h2><div className="value">{perfResult.analysis?.summary?.total_clicks?.toLocaleString()}</div><div className="change up">CTR {(perfResult.analysis?.summary?.overall_ctr * 100)?.toFixed(2)}%</div></div>
                <div className="card"><h2>총 전환</h2><div className="value">{perfResult.analysis?.summary?.total_conversions?.toLocaleString()}</div><div className="change up">CVR {(perfResult.analysis?.summary?.overall_cvr * 100)?.toFixed(2)}%</div></div>
                <div className="card"><h2>ROAS</h2><div className="value" style={{ color: perfResult.analysis?.summary?.overall_roas >= 2 ? "var(--green)" : "var(--red)" }}>{perfResult.analysis?.summary?.overall_roas?.toFixed(1)}x</div></div>
              </div>
              <div className="card" style={{ marginTop: 16 }}>
                <h2>채널별 성과</h2>
                <table>
                  <thead><tr><th>채널</th><th style={{ textAlign: "right" }}>노출</th><th style={{ textAlign: "right" }}>클릭</th><th style={{ textAlign: "right" }}>전환</th><th style={{ textAlign: "right" }}>매출</th><th style={{ textAlign: "right" }}>비용</th><th style={{ textAlign: "right" }}>ROAS</th></tr></thead>
                  <tbody>
                    {Object.entries(perfResult.analysis?.by_channel || {}).map(([ch, d]: [string, any]) => (
                      <tr key={ch}>
                        <td>{channelLabel[ch] || ch}</td>
                        <td style={{ textAlign: "right" }}>{d.impressions?.toLocaleString()}</td>
                        <td style={{ textAlign: "right" }}>{d.clicks?.toLocaleString()}</td>
                        <td style={{ textAlign: "right" }}>{d.conversions?.toLocaleString()}</td>
                        <td style={{ textAlign: "right" }}>{d.revenue_krw?.toLocaleString()}원</td>
                        <td style={{ textAlign: "right" }}>{d.cost_krw?.toLocaleString()}원</td>
                        <td style={{ textAlign: "right" }}><span className={`badge ${d.roas >= 3 ? "badge-green" : d.roas >= 1 ? "badge-yellow" : "badge-red"}`}>{d.roas?.toFixed(1)}x</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {perfResult.optimization_actions?.length > 0 && (
                <div className="card" style={{ marginTop: 16 }}>
                  <h2>자동 최적화 액션</h2>
                  {perfResult.optimization_actions.map((a: any, i: number) => (
                    <div key={i} style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--border)", fontSize: 13 }}>
                      <span className={`badge ${a.priority === 1 ? "badge-red" : a.priority === 2 ? "badge-yellow" : "badge-green"}`}>P{a.priority}</span>
                      <span className="badge badge-yellow">{a.type}</span>
                      <span>{channelLabel[a.channel] || a.channel}: {a.reason}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {recommendation && (
            <div className="card" style={{ marginTop: 16 }}>
              <h2>AI 최적화 추천</h2>
              <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 16 }}>
                <div>
                  <span style={{ fontSize: 48, fontWeight: 800, color: recommendation.overall_grade === "A" ? "var(--green)" : recommendation.overall_grade === "B" ? "var(--yellow)" : "var(--red)" }}>{recommendation.overall_grade}</span>
                </div>
                <div style={{ fontSize: 13 }}>
                  <div>ROAS: {recommendation.roas}x</div>
                  <div>일시정지 채널: {recommendation.actions?.channels_to_pause?.length || 0}개</div>
                </div>
              </div>
              {recommendation.next_tests?.length > 0 && (
                <div>
                  <strong style={{ fontSize: 13 }}>다음 추천 A/B 테스트:</strong>
                  {recommendation.next_tests.map((t: any, i: number) => (
                    <div key={i} style={{ fontSize: 13, padding: "4px 0", color: "var(--text-secondary)" }}>• {t.desc}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {sub === "abtest" && (
        <div>
          <button onClick={runABTest}>데모 A/B 테스트 평가</button>
          {abResult && (
            <div style={{ marginTop: 20 }}>
              <div className="grid grid-3">
                {abResult.variants?.map((v: any) => (
                  <div className="card" key={v.id} style={{ border: v.is_winner ? "2px solid var(--green)" : "1px solid var(--border)" }}>
                    <h2>변형 {v.id}: {v.name}</h2>
                    <div className="value" style={{ color: v.is_winner ? "var(--green)" : "var(--text)" }}>
                      {(v.metric_value * 100).toFixed(2)}%
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>노출: {v.impressions?.toLocaleString()}</div>
                    {v.is_winner && <span className="badge badge-green" style={{ marginTop: 8, display: "inline-block" }}>승자</span>}
                  </div>
                ))}
              </div>
              <div className="card" style={{ marginTop: 16 }}>
                <h2>테스트 결과</h2>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div>상태: <span className={`badge ${abResult.status === "concluded" ? "badge-green" : "badge-yellow"}`}>{abResult.status}</span></div>
                  <div>승자: <strong>{abResult.winner}</strong> (신뢰도 {((abResult.winner_confidence || 0) * 100).toFixed(1)}%)</div>
                  <div>성과 개선: <span style={{ color: "var(--green)" }}>+{abResult.lift_pct}%</span></div>
                  <div>자동 적용: {abResult.auto_apply ? <span className="badge badge-green">활성</span> : <span className="badge badge-yellow">비활성</span>}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
