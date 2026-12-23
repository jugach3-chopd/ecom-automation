"use client";

import { useState } from "react";

export default function ContentStudio() {
  const [product, setProduct] = useState("");
  const [category, setCategory] = useState("electronics");
  const [platform, setPlatform] = useState("smartstore");
  const [loading, setLoading] = useState(false);

  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [thumbnailVariants, setThumbnailVariants] = useState<any[]>([]);
  const [detailHtml, setDetailHtml] = useState("");
  const [copyResult, setCopyResult] = useState<any>(null);

  const generateAll = async () => {
    if (!product.trim()) return;
    setLoading(true);
    const keywords = product.split(" ");

    // Run all 4 API calls in parallel
    const [analysisRes, thumbRes, detailRes, copyRes] = await Promise.allSettled([
      fetch("/api/v1/content/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category_type: category, thumbnails: [], detail_pages: [], copies: [] }),
      }).then((r) => r.json()),
      fetch("/api/v1/content/thumbnail/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: product, keywords, style: "clean_white", platform }),
      }).then((r) => r.json()),
      fetch("/api/v1/content/detail-page/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_name: product,
          category_type: category,
          brand: "",
          price: 29900,
          original_price: 39900,
          keywords,
          specs: {},
          usps: [],
          reviews: [],
        }),
      }).then((r) => r.json()),
      fetch("/api/v1/content/copy/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: product, keywords, platform, tone: "professional" }),
      }).then((r) => r.json()),
    ]);

    if (analysisRes.status === "fulfilled") setAnalysisResult(analysisRes.value);
    if (thumbRes.status === "fulfilled") setThumbnailVariants(thumbRes.value.variants || []);
    if (detailRes.status === "fulfilled") setDetailHtml(detailRes.value.html || "");
    if (copyRes.status === "fulfilled") setCopyResult(copyRes.value);

    setLoading(false);
  };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 8 }}>제품 콘텐츠 생성</h2>
      <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
        제품명만 입력하면 썸네일, 상세페이지, 판매 카피를 한꺼번에 자동 생성합니다.
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input
          placeholder="제품명 입력 (예: 무선 블루투스 이어폰)"
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && generateAll()}
          style={{ flex: 1, fontSize: 15, padding: "10px 14px" }}
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="electronics">전자제품</option>
          <option value="fashion">패션</option>
          <option value="food">식품</option>
          <option value="beauty">뷰티</option>
          <option value="home">홈/리빙</option>
        </select>
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          <option value="smartstore">스마트스토어</option>
          <option value="coupang">쿠팡</option>
          <option value="amazon">Amazon</option>
        </select>
        <button onClick={generateAll} disabled={loading} style={{ padding: "10px 24px", fontSize: 15 }}>
          {loading ? "생성 중..." : "콘텐츠 생성"}
        </button>
      </div>

      {(thumbnailVariants.length > 0 || detailHtml || copyResult) && (
        <>
          {/* TOP30 패턴 분석 요약 */}
          {analysisResult && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h2>시장 콘텐츠 패턴 분석</h2>
              <div style={{ display: "flex", gap: 24, fontSize: 13 }}>
                <div>
                  <span style={{ color: "var(--text-secondary)" }}>추천 템플릿: </span>
                  <strong>{analysisResult.recommended_template}</strong>
                </div>
                <div>
                  <span style={{ color: "var(--text-secondary)" }}>배지: </span>
                  <span className={`badge ${analysisResult.thumbnail_pattern?.has_badge ? "badge-green" : "badge-yellow"}`}>
                    {analysisResult.thumbnail_pattern?.has_badge ? "사용" : "미사용"}
                  </span>
                </div>
                <div>
                  <span style={{ color: "var(--text-secondary)" }}>상세페이지 섹션: </span>
                  <strong>{analysisResult.detail_page_pattern?.total_sections}개</strong>
                </div>
                <div>
                  <span style={{ color: "var(--text-secondary)" }}>카피 톤: </span>
                  <strong>{analysisResult.copy_pattern?.emotion_type}</strong>
                </div>
              </div>
            </div>
          )}

          {/* 썸네일 A/B/C */}
          {thumbnailVariants.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, marginBottom: 12 }}>썸네일 A/B/C 변형</h3>
              <div className="grid grid-3">
                {thumbnailVariants.map((v) => (
                  <div className="card" key={v.variant}>
                    <h2>
                      변형 {v.variant} — {v.style}
                      {v.text_overlay?.badge_text && (
                        <span className="badge badge-green" style={{ marginLeft: 8 }}>
                          {v.text_overlay.badge_text}
                        </span>
                      )}
                    </h2>
                    <div
                      style={{
                        background: "var(--surface-2)",
                        borderRadius: 8,
                        height: 160,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        marginBottom: 8,
                        fontSize: 12,
                        color: "var(--text-secondary)",
                      }}
                    >
                      {v.dimensions?.[0]}x{v.dimensions?.[1]} 이미지 생성 영역
                    </div>
                    {v.text_overlay?.main_text && (
                      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        텍스트: {v.text_overlay.main_text}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI 카피 */}
          {copyResult?.copy && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, marginBottom: 12 }}>AI 판매 카피</h3>
              <div style={{ fontSize: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>제목</span>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{copyResult.copy.title}</div>
                </div>
                <div>
                  <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>부제목</span>
                  <div>{copyResult.copy.sub_title}</div>
                </div>
                <div>
                  <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>주요 포인트</span>
                  <ul style={{ margin: "4px 0 0 20px", fontSize: 13 }}>
                    {copyResult.copy.bullet_points?.map((bp: string, i: number) => (
                      <li key={i}>{bp}</li>
                    ))}
                  </ul>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {copyResult.copy.tags?.map((t: string, i: number) => (
                    <span key={i} className="badge badge-green">
                      #{t}
                    </span>
                  ))}
                </div>
                <div
                  style={{
                    background: "var(--accent)",
                    color: "white",
                    padding: "8px 16px",
                    borderRadius: 8,
                    display: "inline-block",
                    fontWeight: 600,
                    alignSelf: "flex-start",
                  }}
                >
                  {copyResult.copy.cta_text}
                </div>
              </div>
            </div>
          )}

          {/* 상세페이지 */}
          {detailHtml && (
            <div className="card">
              <h3 style={{ fontSize: 16, marginBottom: 12 }}>상세페이지 미리보기</h3>
              <div
                style={{
                  background: "#fff",
                  borderRadius: 8,
                  overflow: "auto",
                  maxHeight: 500,
                }}
                dangerouslySetInnerHTML={{ __html: detailHtml }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
