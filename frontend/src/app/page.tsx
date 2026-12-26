"use client";

import { useState, useCallback, useEffect } from "react";
import CategoryScorer from "@/components/CategoryScorer";
import MarginSimulator from "@/components/MarginSimulator";
import ProductSearch from "@/components/ProductSearch";
import CrawlSchedule from "@/components/CrawlSchedule";
import ContentStudio from "@/components/ContentStudio";
import PromoStudio from "@/components/PromoStudio";
import MarketingDashboard from "@/components/MarketingDashboard";

export interface SharedMarketData {
  keyword: string;
  platform: string;
  avgPrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  avgReview: number;
  estMarginPct: number;
  competitionLevel: string;
  totalScore: number;
  isDemo: boolean;
}

type TabKey = "home" | "analysis" | "sourcing" | "content" | "promo" | "marketing" | "schedule";

const tabConfig: { key: TabKey; label: string; icon: string; desc: string }[] = [
  { key: "home", label: "대시보드", icon: "◈", desc: "전체 현황" },
  { key: "analysis", label: "시장분석", icon: "◉", desc: "시장 데이터 분석" },
  { key: "sourcing", label: "소싱/마진", icon: "◎", desc: "원가·마진 시뮬레이션" },
  { key: "content", label: "제품 콘텐츠", icon: "▣", desc: "상세페이지·카피" },
  { key: "promo", label: "홍보 콘텐츠", icon: "◆", desc: "SNS·영상 콘텐츠" },
  { key: "marketing", label: "마케팅", icon: "▲", desc: "광고 문구·실행안·손익" },
  { key: "schedule", label: "수집 스케줄", icon: "◇", desc: "자동 수집 관리" },
];

export default function Home() {
  const [tab, setTab] = useState<TabKey>("home");
  const [shared, setShared] = useState<SharedMarketData | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [recentAnalyses, setRecentAnalyses] = useState<SharedMarketData[]>([]);
  const [shareToast, setShareToast] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tab") as TabKey | null;
    if (t && tabConfig.some(tc => tc.key === t)) setTab(t);
    const kw = params.get("keyword");
    if (kw) {
      setShared(prev => prev || { keyword: kw, platform: "smartstore", avgPrice: 0, medianPrice: 0, minPrice: 0, maxPrice: 0, avgReview: 0, estMarginPct: 0, competitionLevel: "", totalScore: 0, isDemo: false });
    }
  }, []);

  const onMarketAnalyzed = useCallback((data: SharedMarketData) => {
    setShared(data);
    setRecentAnalyses(prev => {
      const filtered = prev.filter(a => a.keyword !== data.keyword);
      return [data, ...filtered].slice(0, 10);
    });
  }, []);

  const shareCurrentState = () => {
    const params = new URLSearchParams();
    params.set("tab", tab);
    if (shared?.keyword) params.set("keyword", shared.keyword);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    navigator.clipboard.writeText(url).catch(() => {
      window.prompt("공유 링크를 복사하세요:", url);
    });
    setShareToast(true);
    setTimeout(() => setShareToast(false), 2000);
  };

  const demoBadge = <span className="badge badge-yellow" style={{ fontSize: 10 }}>예시 데이터</span>;
  const levelLabel = (level: string) => ({ low: "분산", medium: "보통", high: "과점" } as Record<string, string>)[level] || "—";
  const scoreColor = (s: number) => s >= 60 ? "var(--green)" : s >= 40 ? "var(--yellow)" : "var(--red)";

  return (
    <div className="dashboard">
      {/* Header */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, paddingBottom: 20, borderBottom: "1px solid var(--border)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, background: "var(--accent-gradient)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 800, color: "#fff", letterSpacing: "-0.05em" }}>E</div>
          <div>
            <h1 style={{ fontSize: 20, marginBottom: 0 }}>EcomAutomation</h1>
            <p style={{ fontSize: 11, color: "var(--text-tertiary)", marginBottom: 0, fontWeight: 400, letterSpacing: "0.02em" }}>E-COMMERCE AUTOMATION PLATFORM</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button onClick={shareCurrentState} style={{ padding: "7px 14px", fontSize: 12, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text-secondary)", boxShadow: "none" }}>
            공유
          </button>
          <button onClick={() => setTheme(t => t === "dark" ? "light" : "dark")} style={{ padding: "7px 14px", fontSize: 12, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text-secondary)", boxShadow: "none", width: 36, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {theme === "dark" ? "☀" : "☾"}
          </button>
        </div>
      </header>

      {/* Toast */}
      {shareToast && (
        <div style={{ position: "fixed", top: 24, right: 24, background: "var(--surface-solid)", border: "1px solid var(--green)", color: "var(--green)", padding: "12px 20px", borderRadius: 12, fontSize: 13, zIndex: 999, fontWeight: 500, boxShadow: "var(--shadow-lg)", animation: "fadeIn 0.3s ease" }}>
          링크가 복사되었습니다
        </div>
      )}

      {/* Shared keyword bar */}
      {shared && tab !== "home" && (
        <div style={{ display: "flex", gap: 16, margin: "20px 0 0", padding: "12px 20px", background: "var(--accent-soft)", border: "1px solid rgba(99,102,241,0.15)", borderRadius: 12, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ color: "var(--accent)", fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>Active</span>
          <span style={{ fontWeight: 700, fontSize: 15 }}>{shared.keyword}</span>
          {/* A shared link carries only the keyword, so there is no price or score yet. */}
          {shared.totalScore > 0 && <>
          <div style={{ width: 1, height: 16, background: "var(--border)" }} />
          <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>평균가 {shared.avgPrice.toLocaleString()}원</span>
          <div style={{ width: 1, height: 16, background: "var(--border)" }} />
          <span style={{ color: scoreColor(shared.totalScore), fontSize: 13, fontWeight: 600 }}>{shared.totalScore}점</span>
          </>}
          {shared.isDemo && demoBadge}
        </div>
      )}

      {/* Nav */}
      <nav style={{ display: "flex", gap: 4, margin: "20px 0 28px", padding: 4, background: "var(--surface)", borderRadius: 14, border: "1px solid var(--border)" }}>
        {tabConfig.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            style={{
              flex: 1,
              background: tab === t.key ? "var(--accent-gradient)" : "transparent",
              color: tab === t.key ? "#fff" : "var(--text-secondary)",
              padding: "10px 8px",
              fontSize: 12,
              fontWeight: tab === t.key ? 600 : 500,
              borderRadius: 10,
              boxShadow: tab === t.key ? "0 2px 8px rgba(99,102,241,0.3)" : "none",
              transition: "all 0.2s ease",
              transform: "none",
              letterSpacing: "-0.01em",
            }}
          >
            <span style={{ opacity: tab === t.key ? 1 : 0.6, marginRight: 4 }}>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>

      {/* HOME */}
      {tab === "home" && (
        <div style={{ animation: "fadeIn 0.4s ease" }}>
          {/* Hero stats */}
          <div className="grid grid-3" style={{ marginBottom: 20 }}>
            {[
              { label: "분석 완료", value: recentAnalyses.length.toString(), unit: "keywords", color: "var(--accent)", onClick: () => setTab("analysis") },
              { label: "예상 마진율", value: shared ? `${shared.estMarginPct}` : "—", unit: shared ? "%" : "", color: "var(--green)", onClick: () => setTab("sourcing") },
              { label: "현재 키워드", value: shared?.keyword || "—", unit: "", color: "var(--text)", onClick: () => setTab("content") },
            ].map((stat, i) => (
              <div key={i} className="card" style={{ cursor: "pointer", position: "relative", overflow: "hidden" }} onClick={stat.onClick}>
                <div style={{ position: "absolute", top: -20, right: -20, width: 80, height: 80, background: `${stat.color}`, opacity: 0.04, borderRadius: "50%" }} />
                <h2>{stat.label}</h2>
                <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                  <div className="value" style={{ fontSize: 28, color: stat.color }}>{stat.value}</div>
                  {stat.unit && <span style={{ fontSize: 14, color: "var(--text-secondary)", fontWeight: 500 }}>{stat.unit}</span>}
                </div>
              </div>
            ))}
          </div>

          {/* Active keyword detail */}
          {shared && (
            <div className="card" style={{ marginBottom: 20, background: "var(--surface)", borderImage: "var(--accent-gradient) 1", borderImageSlice: 1, borderWidth: 1, borderStyle: "solid", borderRadius: 16, overflow: "hidden" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <div>
                  <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>Current Analysis</div>
                  <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.03em" }}>{shared.keyword} {shared.isDemo && demoBadge}</div>
                </div>
                <div style={{ background: scoreColor(shared.totalScore), color: "#fff", padding: "6px 16px", borderRadius: 100, fontSize: 14, fontWeight: 700 }}>
                  {shared.totalScore}/100
                </div>
              </div>
              <div className="grid grid-4">
                {[
                  { label: "평균가", value: `${shared.avgPrice.toLocaleString()}원` },
                  { label: "시장 집중도", value: levelLabel(shared.competitionLevel) },
                  { label: "예상 마진", value: `${shared.estMarginPct}%` },
                  { label: "상품당 평균 리뷰 수", value: shared.avgReview ? `${shared.avgReview.toLocaleString()}개` : "—" },
                ].map((item, i) => (
                  <div key={i} style={{ textAlign: "center", padding: "12px 0" }}>
                    <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>{item.label}</div>
                    <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>{item.value}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
                <button onClick={() => setTab("content")} style={{ flex: 1, padding: "10px 20px", fontSize: 13, fontWeight: 600 }}>
                  콘텐츠 생성하기
                </button>
                <button onClick={() => setTab("sourcing")} style={{ flex: 1, padding: "10px 20px", fontSize: 13, fontWeight: 600, background: "var(--surface-2)", color: "var(--text)" }}>
                  소싱/마진 분석
                </button>
                <button onClick={() => setTab("promo")} style={{ flex: 1, padding: "10px 20px", fontSize: 13, fontWeight: 600, background: "var(--surface-2)", color: "var(--text)" }}>
                  홍보 콘텐츠
                </button>
              </div>
            </div>
          )}

          {/* Recent analyses table */}
          {recentAnalyses.length > 0 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h2 style={{ marginBottom: 0 }}>Recent Analyses</h2>
                <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>{recentAnalyses.length}건</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>키워드</th>
                    <th>점수</th>
                    <th>평균가</th>
                    <th>시장 집중도</th>
                    <th>마진율</th>
                    <th>판정</th>
                  </tr>
                </thead>
                <tbody>
                  {recentAnalyses.map((a, i) => (
                    <tr key={i} style={{ cursor: "pointer" }} onClick={() => { setShared(a); setTab("analysis"); }}>
                      <td style={{ fontWeight: 600 }}>{a.keyword} {a.isDemo && demoBadge}</td>
                      <td><span style={{ color: scoreColor(a.totalScore), fontWeight: 700 }}>{a.totalScore}</span></td>
                      <td>{a.avgPrice.toLocaleString()}원</td>
                      <td>{levelLabel(a.competitionLevel)}</td>
                      <td>{a.estMarginPct}%</td>
                      <td><span className={`badge ${a.totalScore >= 50 ? "badge-green" : a.totalScore >= 30 ? "badge-yellow" : "badge-red"}`}>{a.totalScore >= 50 ? "추천" : a.totalScore >= 30 ? "보통" : "비추"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Empty state */}
          {!shared && recentAnalyses.length === 0 && (
            <div className="card" style={{ textAlign: "center", padding: "64px 48px" }}>
              <div style={{ width: 64, height: 64, background: "var(--accent-soft)", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px", fontSize: 28 }}>◉</div>
              <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: "-0.03em", marginBottom: 8 }}>시작하기</div>
              <p style={{ color: "var(--text-secondary)", marginBottom: 28, fontSize: 14, lineHeight: 1.6, maxWidth: 400, margin: "0 auto 28px" }}>
                키워드를 검색하면 시장 분석부터 콘텐츠 생성까지<br />전체 프로세스가 자동으로 연결됩니다.
              </p>
              <button onClick={() => setTab("analysis")} style={{ padding: "12px 36px", fontSize: 15 }}>
                시장 분석 시작
              </button>
            </div>
          )}

          {/* Quick access */}
          <div className="grid grid-3" style={{ marginTop: 20 }}>
            {[
              { key: "promo" as TabKey, icon: "◆", label: "홍보 콘텐츠", desc: "SNS, 블로그, 영상 스크립트" },
              { key: "marketing" as TabKey, icon: "▲", label: "마케팅", desc: "광고 문구, 4주 실행안, 손익 계산" },
              { key: "schedule" as TabKey, icon: "◇", label: "수집 스케줄", desc: "자동 데이터 수집 관리" },
            ].map((item) => (
              <div key={item.key} className="card" style={{ cursor: "pointer", textAlign: "center", padding: "32px 24px" }} onClick={() => setTab(item.key)}>
                <div style={{ fontSize: 24, marginBottom: 12, opacity: 0.6 }}>{item.icon}</div>
                <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 4 }}>{item.label}</div>
                <p style={{ fontSize: 12, color: "var(--text-tertiary)", lineHeight: 1.5 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* These two stay mounted, so switching tabs does not throw away a result or a running generation. */}
      <div hidden={tab !== "analysis"}><CategoryScorer onAnalyzed={onMarketAnalyzed} /></div>
      <div hidden={tab !== "content"}><ContentStudio sharedKeyword={shared?.keyword} /></div>
      {tab === "sourcing" && <MarginSimulator sharedData={shared} />}
      {tab === "promo" && <PromoStudio sharedKeyword={shared?.keyword} />}
      {tab === "marketing" && <MarketingDashboard sharedKeyword={shared?.keyword} />}
      {tab === "schedule" && <CrawlSchedule />}
    </div>
  );
}
