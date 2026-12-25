"use client";

import { useState, useEffect } from "react";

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

interface MarketingDashboardProps {
  sharedKeyword?: string;
}

export default function MarketingDashboard({ sharedKeyword }: MarketingDashboardProps) {
  const [product, setProduct] = useState("");

  useEffect(() => {
    if (sharedKeyword && !product) setProduct(sharedKeyword);
  }, [sharedKeyword]);
  const [budget, setBudget] = useState(1000000);
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState("campaign");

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
          optimization_actions: [],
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
    setActiveSection("campaign");
    setLoading(false);
  };

  const hasResult = campaignPlan || perfResult || abResult;

  const sections = [
    { key: "campaign", label: "캠페인 계획" },
    { key: "performance", label: "성과 분석" },
    { key: "abtest", label: "A/B 테스트" },
    { key: "optimize", label: "최적화 제안" },
  ];

  const roasColor = (v: number) => v >= 3 ? "var(--green)" : v >= 1 ? "var(--yellow)" : "var(--red)";

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Marketing Automation</div>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700, letterSpacing: "-0.03em" }}>마케팅 자동화</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 0 }}>
          제품명과 예산을 입력하면 캠페인 계획, 채널별 성과 분석, A/B 테스트, 최적화 제안을 종합 실행합니다.
        </p>
      </div>

      {/* Input */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 8, alignItems: "flex-end" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>제품명</span>
            <input placeholder="예: 무선 블루투스 이어폰" value={product} onChange={(e) => setProduct(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runAll()} style={{ fontSize: 15, padding: "10px 14px" }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>월 예산 (원)</span>
            <input type="number" value={budget} onChange={(e) => setBudget(+e.target.value)} style={{ width: 160, padding: "10px 14px" }} />
          </label>
          <button onClick={runAll} disabled={loading} style={{ padding: "10px 24px", fontSize: 15 }}>
            {loading ? "분석 중..." : "마케팅 분석"}
          </button>
        </div>
      </div>

      {hasResult && (
        <>
          {/* Section tabs */}
          <div style={{ display: "flex", gap: 4, marginBottom: 20, borderBottom: "1px solid var(--border)", paddingBottom: 8 }}>
            {sections.map((s) => (
              <button key={s.key} onClick={() => setActiveSection(s.key)} style={{
                background: activeSection === s.key ? "var(--accent)" : "transparent",
                color: activeSection === s.key ? "#fff" : "var(--text-secondary)",
                fontSize: 13, padding: "6px 14px", border: "none", borderRadius: 6, cursor: "pointer",
              }}>
                {s.label}
              </button>
            ))}
          </div>

          {/* === CAMPAIGN PLAN === */}
          {activeSection === "campaign" && campaignPlan && (
            <>
              <div className="grid grid-3" style={{ marginBottom: 16 }}>
                <div className="card">
                  <h2>캠페인</h2>
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>{campaignPlan.plan?.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>기간: {campaignPlan.plan?.duration_days || 30}일</div>
                </div>
                <div className="card">
                  <h2>일 예산</h2>
                  <div className="value">{campaignPlan.plan?.daily_budget_krw?.toLocaleString()}원</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    총 {campaignPlan.plan?.total_budget_krw?.toLocaleString() || budget.toLocaleString()}원
                  </div>
                </div>
                <div className="card">
                  <h2>예상 게시물</h2>
                  <div className="value">{campaignPlan.total_posts}개</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    일 평균 {Math.round((campaignPlan.total_posts || 90) / 30)}개
                  </div>
                </div>
              </div>

              <div className="grid grid-2">
                {/* Budget allocation */}
                <div className="card">
                  <h2>채널별 예산 배분</h2>
                  {/* Visual bar */}
                  <div style={{ display: "flex", height: 32, borderRadius: 6, overflow: "hidden", marginBottom: 16 }}>
                    {Object.entries(campaignPlan.budget_allocation || {}).map(([ch, d]: [string, any], i) => {
                      const colors = ["#3b82f6", "#8b5cf6", "#f59e0b", "#22c55e", "#ef4444"];
                      return (
                        <div key={ch} style={{ width: `${d.share_pct}%`, background: colors[i % colors.length], display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#fff", fontWeight: 600 }}>
                          {d.share_pct >= 15 ? `${channelLabel[ch] || ch} ${d.share_pct}%` : ""}
                        </div>
                      );
                    })}
                  </div>
                  <table>
                    <thead><tr><th>채널</th><th style={{ textAlign: "right" }}>예산</th><th style={{ textAlign: "right" }}>비중</th><th>과금</th></tr></thead>
                    <tbody>
                      {Object.entries(campaignPlan.budget_allocation || {}).map(([ch, d]: [string, any]) => (
                        <tr key={ch}>
                          <td><strong>{channelLabel[ch] || ch}</strong></td>
                          <td style={{ textAlign: "right" }}>{d.budget_krw?.toLocaleString()}원</td>
                          <td style={{ textAlign: "right" }}>{d.share_pct}%</td>
                          <td><span className={`badge ${d.cost_model === "organic" ? "badge-green" : "badge-yellow"}`}>{d.cost_model}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Content mix */}
                <div className="card">
                  <h2>콘텐츠 믹스</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {Object.entries(campaignPlan.plan?.content_mix || {}).map(([type, ratio]) => {
                      const pct = ((ratio as number) * 100);
                      const labels: Record<string, string> = { video_review: "리뷰 영상", carousel: "캐러셀", story: "스토리", ad: "유료 광고", ugc: "UGC" };
                      return (
                        <div key={type}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                            <span>{labels[type] || type}</span>
                            <strong>{pct.toFixed(0)}%</strong>
                          </div>
                          <div style={{ height: 8, background: "var(--border)", borderRadius: 4 }}>
                            <div style={{ height: "100%", width: `${pct}%`, background: "var(--accent)", borderRadius: 4 }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Posting schedule */}
                  {campaignPlan.plan?.schedules?.length > 0 && (
                    <div style={{ marginTop: 20 }}>
                      <h2>게시 스케줄</h2>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {campaignPlan.plan.schedules.map((s: any, i: number) => (
                          <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "6px 10px", background: "var(--surface-2)", borderRadius: 6 }}>
                            <span>{channelLabel[s.channel] || s.channel}</span>
                            <span style={{ color: "var(--text-secondary)" }}>{s.times?.join(", ")} / {s.frequency}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* === PERFORMANCE === */}
          {activeSection === "performance" && perfResult && (
            <>
              {/* KPI summary */}
              <div className="grid grid-4" style={{ marginBottom: 16 }}>
                {[
                  { label: "총 노출", value: perfResult.analysis?.summary?.total_impressions?.toLocaleString(), sub: "" },
                  { label: "총 클릭", value: perfResult.analysis?.summary?.total_clicks?.toLocaleString(), sub: `CTR ${((perfResult.analysis?.summary?.overall_ctr || 0) * 100).toFixed(2)}%` },
                  { label: "총 전환", value: perfResult.analysis?.summary?.total_conversions, sub: `CVR ${((perfResult.analysis?.summary?.overall_cvr || 0) * 100).toFixed(2)}%` },
                  { label: "ROAS", value: `${perfResult.analysis?.summary?.overall_roas?.toFixed(1)}x`, color: roasColor(perfResult.analysis?.summary?.overall_roas || 0) },
                ].map((kpi) => (
                  <div className="card" key={kpi.label}>
                    <h2>{kpi.label}</h2>
                    <div className="value" style={{ color: (kpi as any).color }}>{kpi.value}</div>
                    {kpi.sub && <div className="change up">{kpi.sub}</div>}
                  </div>
                ))}
              </div>

              {/* Revenue breakdown */}
              <div className="grid grid-2">
                <div className="card">
                  <h2>채널별 성과 비교</h2>
                  <table>
                    <thead><tr><th>채널</th><th style={{ textAlign: "right" }}>노출</th><th style={{ textAlign: "right" }}>클릭</th><th style={{ textAlign: "right" }}>전환</th><th style={{ textAlign: "right" }}>매출</th><th style={{ textAlign: "right" }}>ROAS</th></tr></thead>
                    <tbody>
                      {Object.entries(perfResult.analysis?.by_channel || {}).map(([ch, d]: [string, any]) => (
                        <tr key={ch}>
                          <td><strong>{channelLabel[ch] || ch}</strong></td>
                          <td style={{ textAlign: "right" }}>{d.impressions?.toLocaleString()}</td>
                          <td style={{ textAlign: "right" }}>{d.clicks?.toLocaleString()}</td>
                          <td style={{ textAlign: "right" }}>{d.conversions}</td>
                          <td style={{ textAlign: "right" }}>{d.revenue_krw?.toLocaleString()}원</td>
                          <td style={{ textAlign: "right" }}>
                            {d.roas > 0 ? <span className={`badge ${d.roas >= 3 ? "badge-green" : d.roas >= 1 ? "badge-yellow" : "badge-red"}`}>{d.roas?.toFixed(1)}x</span> : <span className="badge badge-green">무료</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="card">
                  <h2>채널별 매출 비중</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {Object.entries(perfResult.analysis?.by_channel || {}).sort(([,a]: any, [,b]: any) => b.revenue_krw - a.revenue_krw).map(([ch, d]: [string, any]) => {
                      const totalRev = perfResult.analysis?.summary?.total_revenue_krw || 1;
                      const pct = (d.revenue_krw / totalRev * 100);
                      return (
                        <div key={ch}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                            <span>{channelLabel[ch] || ch}</span>
                            <span><strong>{d.revenue_krw?.toLocaleString()}원</strong> ({pct.toFixed(1)}%)</span>
                          </div>
                          <div style={{ height: 8, background: "var(--border)", borderRadius: 4 }}>
                            <div style={{ height: "100%", width: `${pct}%`, background: pct > 30 ? "var(--green)" : "var(--accent)", borderRadius: 4 }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ marginTop: 16, padding: 12, background: "var(--surface-2)", borderRadius: 8, fontSize: 13 }}>
                    <strong>총 매출:</strong> {perfResult.analysis?.summary?.total_revenue_krw?.toLocaleString()}원 /
                    <strong> 총 비용:</strong> {perfResult.analysis?.summary?.total_cost_krw?.toLocaleString()}원
                  </div>
                </div>
              </div>
            </>
          )}

          {/* === A/B TEST === */}
          {activeSection === "abtest" && abResult && (
            <>
              {/* Test status */}
              <div className="card" style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2 style={{ margin: 0 }}>크리에이티브 A/B 테스트</h2>
                  <span className={`badge ${abResult.status === "concluded" ? "badge-green" : "badge-yellow"}`}>
                    {abResult.status === "concluded" ? "완료" : "진행 중"}
                  </span>
                </div>
              </div>

              {/* Variant cards */}
              <div className="grid grid-3" style={{ marginBottom: 16 }}>
                {abResult.variants?.map((v: any) => (
                  <div className="card" key={v.id} style={{ border: v.is_winner ? "2px solid var(--green)" : undefined }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h2 style={{ margin: 0 }}>변형 {v.id}</h2>
                      {v.is_winner && <span className="badge badge-green">승자</span>}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>{v.name}</div>
                    <div style={{ fontSize: 36, fontWeight: 700, color: v.is_winner ? "var(--green)" : undefined, marginBottom: 8 }}>
                      {((v.metric_value || 0) * 100).toFixed(2)}%
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                      {v.impressions?.toLocaleString()} 노출
                    </div>
                    {/* Relative bar */}
                    <div style={{ height: 6, background: "var(--border)", borderRadius: 3, marginTop: 8 }}>
                      <div style={{
                        height: "100%", borderRadius: 3,
                        width: `${Math.min((v.metric_value || 0) / 0.06 * 100, 100)}%`,
                        background: v.is_winner ? "var(--green)" : "var(--accent)",
                      }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Test summary */}
              <div className="card">
                <h2>테스트 결론</h2>
                <div className="grid grid-4">
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>승자</div>
                    <div style={{ fontSize: 20, fontWeight: 700 }}>변형 {abResult.winner}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>신뢰도</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: (abResult.winner_confidence || 0) >= 0.95 ? "var(--green)" : "var(--yellow)" }}>
                      {((abResult.winner_confidence || 0) * 100).toFixed(0)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>성과 개선</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: "var(--green)" }}>+{abResult.lift_pct}%</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>자동 적용</div>
                    <div style={{ fontSize: 20 }}>
                      <span className={`badge ${abResult.auto_apply ? "badge-green" : "badge-yellow"}`}>
                        {abResult.auto_apply ? "활성" : "비활성"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* === OPTIMIZATION === */}
          {activeSection === "optimize" && (
            <>
              {/* Optimization actions from performance API */}
              {perfResult?.optimization_actions?.length > 0 ? (
                <div className="card" style={{ marginBottom: 16 }}>
                  <h2>최적화 액션 ({perfResult.optimization_actions.length}개)</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {perfResult.optimization_actions.map((a: any, i: number) => (
                      <div key={i} style={{ display: "flex", gap: 12, padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                        <div style={{ fontSize: 20 }}>
                          {a.type === "increase_budget" ? "📈" : a.type === "decrease_budget" ? "📉" : a.type === "pause" ? "⏸️" : "🔧"}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                            <strong style={{ fontSize: 13 }}>{channelLabel[a.channel] || a.channel}</strong>
                            <span className={`badge ${a.priority === "high" ? "badge-red" : a.priority === "medium" ? "badge-yellow" : "badge-green"}`}>
                              {a.priority}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{a.reason}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="card" style={{ marginBottom: 16 }}>
                  <h2>최적화 제안</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {[
                      { icon: "📈", channel: "릴스/틱톡", action: "오가닉 콘텐츠 비중 확대", reason: "ROAS 무한대 — 비용 없이 높은 전환 달성 중", priority: "high" },
                      { icon: "🎯", channel: "네이버 쇼핑광고", action: "CPC 입찰가 최적화", reason: `ROAS ${(1620000/405000).toFixed(1)}x — 광고비 대비 양호한 성과`, priority: "medium" },
                      { icon: "⚠️", channel: "FB 광고", action: "타겟팅 재검토 필요", reason: `ROAS ${(810000/300000).toFixed(1)}x — 최소 기준(2.0x) 상회하나 개선 여지`, priority: "medium" },
                      { icon: "🔄", channel: "전체", action: "A/B 테스트 승자(UGC) 전 채널 적용", reason: "UGC 스타일이 CTR 25% 개선 — 모든 채널에 확대 적용 권장", priority: "high" },
                    ].map((item, i) => (
                      <div key={i} style={{ display: "flex", gap: 12, padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                        <div style={{ fontSize: 20 }}>{item.icon}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                            <strong style={{ fontSize: 13 }}>{item.channel}: {item.action}</strong>
                            <span className={`badge ${item.priority === "high" ? "badge-red" : "badge-yellow"}`}>{item.priority}</span>
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{item.reason}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Budget reallocation suggestion */}
              <div className="card">
                <h2>예산 재배분 제안</h2>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 16 }}>
                  성과 데이터 기반 다음 달 예산 최적 배분안
                </p>
                <table>
                  <thead>
                    <tr><th>채널</th><th style={{ textAlign: "right" }}>현재 비중</th><th style={{ textAlign: "center" }}></th><th style={{ textAlign: "right" }}>제안 비중</th><th style={{ textAlign: "right" }}>제안 예산</th></tr>
                  </thead>
                  <tbody>
                    {[
                      { ch: "instagram_reels", current: 40, suggest: 45 },
                      { ch: "tiktok", current: 35, suggest: 35 },
                      { ch: "naver_shopping_ad", current: 25, suggest: 15 },
                      { ch: "kakao_moment", current: 0, suggest: 5 },
                    ].map((row) => (
                      <tr key={row.ch}>
                        <td><strong>{channelLabel[row.ch] || row.ch}</strong></td>
                        <td style={{ textAlign: "right" }}>{row.current}%</td>
                        <td style={{ textAlign: "center", color: row.suggest > row.current ? "var(--green)" : row.suggest < row.current ? "var(--red)" : "var(--text-secondary)" }}>
                          {row.suggest > row.current ? "▲" : row.suggest < row.current ? "▼" : "—"}
                        </td>
                        <td style={{ textAlign: "right" }}><strong>{row.suggest}%</strong></td>
                        <td style={{ textAlign: "right" }}>{Math.round(budget * row.suggest / 100).toLocaleString()}원</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
