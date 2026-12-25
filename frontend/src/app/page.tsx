"use client";

import { useState, useCallback } from "react";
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

export default function Home() {
  const [tab, setTab] = useState<"analysis" | "sourcing" | "content" | "promo" | "marketing" | "schedule">("analysis");
  const [shared, setShared] = useState<SharedMarketData | null>(null);

  const onMarketAnalyzed = useCallback((data: SharedMarketData) => {
    setShared(data);
  }, []);

  const tabLabels: Record<string, string> = {
    analysis: "1. 시장분석",
    sourcing: "2. 소싱/마진",
    content: "3. 제품 콘텐츠",
    promo: "4. 홍보 콘텐츠",
    marketing: "5. 마케팅 자동화",
    schedule: "수집 스케줄",
  };

  return (
    <div className="dashboard">
      <h1>EcomAutomation</h1>
      <p className="subtitle">데이터 기반 이커머스 자동화 플랫폼 — 이 프로세스대로 하면 팔릴 수밖에 없다</p>

      {shared && (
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
        {(["analysis", "sourcing", "content", "promo", "marketing", "schedule"] as const).map((t) => (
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

      {tab === "analysis" && <CategoryScorer onAnalyzed={onMarketAnalyzed} />}
      {tab === "sourcing" && <MarginSimulator sharedData={shared} />}
      {tab === "content" && <ContentStudio sharedKeyword={shared?.keyword} />}
      {tab === "promo" && <PromoStudio sharedKeyword={shared?.keyword} />}
      {tab === "marketing" && <MarketingDashboard sharedKeyword={shared?.keyword} />}
      {tab === "schedule" && <CrawlSchedule />}
    </div>
  );
}
