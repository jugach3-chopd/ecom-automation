"use client";

import { useState } from "react";
import CategoryScorer from "@/components/CategoryScorer";
import MarginSimulator from "@/components/MarginSimulator";
import ProductSearch from "@/components/ProductSearch";
import CrawlSchedule from "@/components/CrawlSchedule";
import ContentStudio from "@/components/ContentStudio";
import PromoStudio from "@/components/PromoStudio";
import MarketingDashboard from "@/components/MarketingDashboard";

export default function Home() {
  const [tab, setTab] = useState<"analysis" | "sourcing" | "content" | "promo" | "marketing" | "schedule">("analysis");

  return (
    <div className="dashboard">
      <h1>EcomAutomation</h1>
      <p className="subtitle">데이터 기반 이커머스 자동화 플랫폼 — 이 프로세스대로 하면 팔릴 수밖에 없다</p>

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
            {{ analysis: "1. 시장분석", sourcing: "2. 소싱/마진", content: "3. 제품 콘텐츠", promo: "4. 홍보 콘텐츠", marketing: "5. 마케팅 자동화", schedule: "수집 스케줄" }[t]}
          </button>
        ))}
      </nav>

      {tab === "analysis" && (
        <>
          <CategoryScorer />
          <div className="section">
            <ProductSearch />
          </div>
        </>
      )}
      {tab === "sourcing" && <MarginSimulator />}
      {tab === "content" && <ContentStudio />}
      {tab === "promo" && <PromoStudio />}
      {tab === "marketing" && <MarketingDashboard />}
      {tab === "schedule" && <CrawlSchedule />}
    </div>
  );
}
