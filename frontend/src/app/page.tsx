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
}

type TabKey = "home" | "analysis" | "sourcing" | "content" | "promo" | "marketing" | "schedule";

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
    if (t && ["home", "analysis", "sourcing", "content", "promo", "marketing", "schedule"].includes(t)) {
      setTab(t);
    }
    const kw = params.get("keyword");
    if (kw) {
      setShared(prev => prev || { keyword: kw, platform: "smartstore", avgPrice: 0, medianPrice: 0, minPrice: 0, maxPrice: 0, avgReview: 0, estMarginPct: 0, competitionLevel: "", totalScore: 0 });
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

  const tabLabels: Record<string, string> = {
    home: "🏠 대시보드",
    analysis: "1. 시장분석",
    sourcing: "2. 소싱/마진",
    content: "3. 제품 콘텐츠",
    promo: "4. 홍보 콘텐츠",
    marketing: "5. 마케팅 자동화",
    schedule: "수집 스케줄",
  };

  return (
    <div className="dashboard">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <h1>EcomAutomation</h1>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button onClick={shareCurrentState} style={{ padding: "6px 12px", fontSize: 13, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
            🔗 공유 링크
          </button>
          <button onClick={() => setTheme(t => t === "dark" ? "light" : "dark")} style={{ padding: "6px 12px", fontSize: 13, background: "var(--surface)", border: "1px solid var(--border)", color: "var(--text)" }}>
            {theme === "dark" ? "☀️ 라이트" : "🌙 다크"}
          </button>
        </div>
      </div>

      {shareToast && (
        <div style={{ position: "fixed", top: 20, right: 20, background: "var(--green)", color: "#fff", padding: "10px 20px", borderRadius: 8, fontSize: 14, zIndex: 999 }}>
          공유 링크가 클립보드에 복사되었습니다!
        </div>
      )}

      <p className="subtitle">데이터 기반 이커머스 자동화 플랫폼 — 이 프로세스대로 하면 팔릴 수밖에 없다</p>

      {shared && tab !== "home" && (
        <div style={{ display: "flex", gap: 12, marginBottom: 16, padding: "10px 16px", background: "var(--surface-2)", borderRadius: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>분석 키워드:</span>
          <span style={{ fontWeight: 600, color: "var(--accent)" }}>{shared.keyword}</span>
          <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>|</span>
          <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>평균가: {shared.avgPrice.toLocaleString()}원</span>
          <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>|</span>
          <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>점수: {shared.totalScore}/100</span>
        </div>
      )}

      <nav style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
        {(["home", "analysis", "sourcing", "content", "promo", "marketing", "schedule"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              background: tab === t ? "var(--accent)" : "var(--surface-2)",
              color: tab === t ? "white" : "var(--text-secondary)",
            }}
          >
            {tabLabels[t]}
          </button>
        ))}
      </nav>

      {tab === "home" && (
        <div>
          <div className="grid grid-3" style={{ marginBottom: 24 }}>
            <div className="card" style={{ cursor: "pointer" }} onClick={() => setTab("analysis")}>
              <h2>📊 시장 분석</h2>
              <div className="value" style={{ fontSize: 24 }}>{recentAnalyses.length}</div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>분석 완료 키워드</div>
            </div>
            <div className="card" style={{ cursor: "pointer" }} onClick={() => setTab("sourcing")}>
              <h2>💰 소싱/마진</h2>
              <div className="value" style={{ fontSize: 24 }}>{shared ? `${shared.estMarginPct}%` : "-"}</div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>예상 마진율</div>
            </div>
            <div className="card" style={{ cursor: "pointer" }} onClick={() => setTab("content")}>
              <h2>✏️ 콘텐츠</h2>
              <div className="value" style={{ fontSize: 24 }}>{shared?.keyword || "-"}</div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>현재 작업 키워드</div>
            </div>
          </div>

          {shared && (
            <div className="card" style={{ marginBottom: 24 }}>
              <h2>🎯 현재 분석 키워드: {shared.keyword}</h2>
              <div className="grid grid-4" style={{ marginTop: 12 }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>종합 점수</div>
                  <div style={{ fontSize: 28, fontWeight: 700, color: shared.totalScore >= 60 ? "var(--green)" : shared.totalScore >= 40 ? "var(--yellow)" : "var(--red)" }}>{shared.totalScore}/100</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>평균가</div>
                  <div style={{ fontSize: 20, fontWeight: 700 }}>{shared.avgPrice.toLocaleString()}원</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>경쟁 강도</div>
                  <div style={{ fontSize: 20, fontWeight: 700 }}>{shared.competitionLevel}</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>예상 마진</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: "var(--green)" }}>{shared.estMarginPct}%</div>
                </div>
              </div>
            </div>
          )}

          {recentAnalyses.length > 0 && (
            <div className="card">
              <h2>📋 최근 분석 이력</h2>
              <table style={{ marginTop: 8 }}>
                <thead>
                  <tr>
                    <th>키워드</th>
                    <th>종합 점수</th>
                    <th>평균가</th>
                    <th>경쟁</th>
                    <th>마진율</th>
                    <th>판정</th>
                  </tr>
                </thead>
                <tbody>
                  {recentAnalyses.map((a, i) => (
                    <tr key={i} style={{ cursor: "pointer" }} onClick={() => { setShared(a); setTab("analysis"); }}>
                      <td style={{ fontWeight: 600 }}>{a.keyword}</td>
                      <td><span style={{ color: a.totalScore >= 60 ? "var(--green)" : a.totalScore >= 40 ? "var(--yellow)" : "var(--red)", fontWeight: 700 }}>{a.totalScore}</span></td>
                      <td>{a.avgPrice.toLocaleString()}원</td>
                      <td>{a.competitionLevel}</td>
                      <td>{a.estMarginPct}%</td>
                      <td><span className={`badge ${a.totalScore >= 50 ? "badge-green" : a.totalScore >= 30 ? "badge-yellow" : "badge-red"}`}>{a.totalScore >= 50 ? "추천" : a.totalScore >= 30 ? "보통" : "비추"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!shared && recentAnalyses.length === 0 && (
            <div className="card" style={{ textAlign: "center", padding: 48 }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🚀</div>
              <h2 style={{ fontSize: 18, color: "var(--text)", marginBottom: 8 }}>시작하기</h2>
              <p style={{ color: "var(--text-secondary)", marginBottom: 20 }}>시장분석 탭에서 키워드를 검색하면 모든 데이터가 여기에 표시됩니다.</p>
              <button onClick={() => setTab("analysis")} style={{ padding: "12px 32px", fontSize: 16 }}>시장 분석 시작 →</button>
            </div>
          )}

          <div className="grid grid-3" style={{ marginTop: 24 }}>
            <div className="card" style={{ cursor: "pointer", textAlign: "center" }} onClick={() => setTab("promo")}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>📢</div>
              <h2 style={{ color: "var(--text)" }}>홍보 콘텐츠</h2>
              <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>SNS, 블로그 콘텐츠 생성</p>
            </div>
            <div className="card" style={{ cursor: "pointer", textAlign: "center" }} onClick={() => setTab("marketing")}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>📈</div>
              <h2 style={{ color: "var(--text)" }}>마케팅 자동화</h2>
              <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>광고, 프로모션 관리</p>
            </div>
            <div className="card" style={{ cursor: "pointer", textAlign: "center" }} onClick={() => setTab("schedule")}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>⏰</div>
              <h2 style={{ color: "var(--text)" }}>수집 스케줄</h2>
              <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>자동 수집 설정</p>
            </div>
          </div>
        </div>
      )}

      {tab === "analysis" && <CategoryScorer onAnalyzed={onMarketAnalyzed} />}
      {tab === "sourcing" && <MarginSimulator sharedData={shared} />}
      {tab === "content" && <ContentStudio sharedKeyword={shared?.keyword} />}
      {tab === "promo" && <PromoStudio sharedKeyword={shared?.keyword} />}
      {tab === "marketing" && <MarketingDashboard sharedKeyword={shared?.keyword} />}
      {tab === "schedule" && <CrawlSchedule />}
    </div>
  );
}
