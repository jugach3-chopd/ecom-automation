"use client";

import { useState, useEffect, useRef } from "react";

interface ContentStudioProps {
  sharedKeyword?: string;
}

export default function ContentStudio({ sharedKeyword }: ContentStudioProps) {
  const [product, setProduct] = useState("");

  useEffect(() => {
    if (sharedKeyword && !product) setProduct(sharedKeyword);
  }, [sharedKeyword]);
  const [category, setCategory] = useState("electronics");
  const [platform, setPlatform] = useState("smartstore");
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState("thumbnail");

  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [thumbnailVariants, setThumbnailVariants] = useState<any[]>([]);
  const [detailHtml, setDetailHtml] = useState("");
  const [detailSections, setDetailSections] = useState<string[]>([]);
  const [copyResult, setCopyResult] = useState<any>(null);
  const [uploadedImages, setUploadedImages] = useState<{ url: string; filename: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [savedHistory, setSavedHistory] = useState<any[]>([]);
  const [copiedField, setCopiedField] = useState("");

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedField(field);
    setTimeout(() => setCopiedField(""), 1500);
  };

  const downloadDetailHtml = () => {
    if (!detailHtml) return;
    const fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${product} - 상세페이지</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;}</style></head><body>${detailHtml}</body></html>`;
    const blob = new Blob([fullHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${product.replace(/\s+/g, "_")}_상세페이지.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadThumbnailPng = async (variantIdx: number) => {
    const el = document.getElementById(`thumb-${variantIdx}`);
    if (!el) return;
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(el, { scale: 2, backgroundColor: null });
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `${product.replace(/\s+/g, "_")}_썸네일_${String.fromCharCode(65 + variantIdx)}.png`;
      a.click();
    } catch {
      alert("html2canvas 라이브러리가 필요합니다. npm install html2canvas 후 다시 시도하세요.");
    }
  };

  const saveToHistory = () => {
    if (!product.trim() || !hasResult) return;
    const entry = {
      id: Date.now(),
      product,
      category,
      platform,
      createdAt: new Date().toISOString(),
      thumbnailVariants,
      detailHtml,
      detailSections,
      copyResult,
    };
    setSavedHistory((prev) => [entry, ...prev].slice(0, 20));
  };

  const loadFromHistory = (entry: any) => {
    setProduct(entry.product);
    setCategory(entry.category);
    setPlatform(entry.platform);
    setThumbnailVariants(entry.thumbnailVariants || []);
    setDetailHtml(entry.detailHtml || "");
    setDetailSections(entry.detailSections || []);
    setCopyResult(entry.copyResult || null);
    setActiveSection("thumbnail");
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    const formData = new FormData();
    Array.from(files).slice(0, 5).forEach((f) => formData.append("files", f));
    try {
      const res = await fetch("/api/v1/uploads/product-images", { method: "POST", body: formData });
      const data = await res.json();
      if (data.images) setUploadedImages((prev) => [...prev, ...data.images].slice(0, 5));
    } catch (err) { console.error("Upload failed:", err); }
    setUploading(false);
    e.target.value = "";
  };

  const removeImage = (filename: string) => {
    setUploadedImages((prev) => prev.filter((img) => img.filename !== filename));
    fetch(`/api/v1/uploads/product-image/${filename}`, { method: "DELETE" }).catch(() => {});
  };

  const generateAll = async () => {
    if (!product.trim()) return;
    setLoading(true);
    const keywords = product.split(" ");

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
          images: uploadedImages.map((img) => img.url),
        }),
      }).then((r) => r.json()),
      fetch("/api/v1/content/copy/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: product, keywords, platform, tone: "professional", category }),
      }).then((r) => r.json()),
    ]);

    if (analysisRes.status === "fulfilled") setAnalysisResult(analysisRes.value);
    if (thumbRes.status === "fulfilled") setThumbnailVariants(thumbRes.value.variants || []);
    if (detailRes.status === "fulfilled") {
      setDetailHtml(detailRes.value.html || "");
      setDetailSections(detailRes.value.sections || []);
    }
    if (copyRes.status === "fulfilled") {
      const cv = copyRes.value;
      if (cv.copy && cv.copy.source === undefined && cv.source) {
        cv.copy.source = cv.source;
      }
      setCopyResult(cv);
    }
    setActiveSection("thumbnail");
    setLoading(false);

    // Auto-save to history
    const entry = {
      id: Date.now(), product: product.trim(), category, platform,
      createdAt: new Date().toISOString(),
      thumbnailVariants: thumbRes.status === "fulfilled" ? (thumbRes.value.variants || []) : [],
      detailHtml: detailRes.status === "fulfilled" ? (detailRes.value.html || "") : "",
      detailSections: detailRes.status === "fulfilled" ? (detailRes.value.sections || []) : [],
      copyResult: copyRes.status === "fulfilled" ? copyRes.value : null,
    };
    setSavedHistory((prev) => [entry, ...prev].slice(0, 20));
  };

  const hasResult = thumbnailVariants.length > 0 || detailHtml || copyResult;

  const sections = [
    { key: "thumbnail", label: "썸네일 디자인" },
    { key: "copy", label: "판매 카피" },
    { key: "detail", label: "상세페이지" },
    { key: "seo", label: "SEO/태그" },
  ];

  const sectionLabels: Record<string, string> = {
    hero: "히어로 이미지", usp_3: "핵심 USP", spec: "상세 스펙", scenario: "사용 시나리오",
    comparison: "경쟁 비교", review_highlight: "리뷰", certification: "인증", bundle: "구성품",
    qa: "Q&A", cta: "구매 유도",
  };

  const platformRules: Record<string, { title: number; tags: number; desc: number; tips: string }> = {
    smartstore: { title: 100, tags: 10, desc: 5000, tips: "네이버 검색 최적화: 주요 키워드를 제목 앞부분에 배치" },
    coupang: { title: 100, tags: 0, desc: 3000, tips: "카테고리+브랜드+특징+규격 순서로 제목 작성" },
    amazon: { title: 200, tags: 7, desc: 2000, tips: "Backend keywords 활용, 제목에 핵심 스펙 포함" },
  };

  const rules = platformRules[platform] || platformRules.smartstore;

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Product Content</div>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700, letterSpacing: "-0.03em" }}>제품 콘텐츠 생성</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 0 }}>
          제품명을 입력하면 썸네일 A/B/C, 판매 카피, 상세페이지, SEO 태그를 한꺼번에 생성합니다.
        </p>
      </div>

      {/* Input */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto", gap: 8, alignItems: "flex-end" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>제품명</span>
            <input
              placeholder="예: 무선 블루투스 이어폰"
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && generateAll()}
              style={{ fontSize: 15, padding: "10px 14px" }}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>카테고리</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: "10px 14px" }}>
              <option value="electronics">전자제품</option>
              <option value="fashion">패션</option>
              <option value="food">식품</option>
              <option value="beauty">뷰티</option>
              <option value="home">홈/리빙</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ padding: "10px 14px" }}>
              <option value="smartstore">스마트스토어</option>
              <option value="coupang">쿠팡</option>
              <option value="amazon">Amazon</option>
            </select>
          </label>
          <button onClick={generateAll} disabled={loading} style={{ padding: "10px 24px", fontSize: 15 }}>
            {loading ? "생성 중..." : "콘텐츠 생성"}
          </button>
        </div>
        {/* Image upload area */}
        <div style={{ marginTop: 12, padding: "12px 0", borderTop: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <span style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 500 }}>제품 이미지</span>
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} style={{
              fontSize: 12, padding: "5px 14px", borderRadius: 6, cursor: "pointer",
              background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-secondary)",
              transition: "all 0.2s",
            }}>
              {uploading ? "업로드 중..." : "+ 이미지 추가"}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleImageUpload} style={{ position: "absolute", width: 0, height: 0, opacity: 0, overflow: "hidden" }} disabled={uploading} />
            <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>최대 5장 · JPG, PNG, WebP (10MB 이하)</span>
          </div>
          {uploadedImages.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {uploadedImages.map((img, i) => (
                <div key={img.filename} style={{
                  position: "relative", width: 80, height: 80, borderRadius: 8, overflow: "hidden",
                  border: i === 0 ? "2px solid var(--accent)" : "1px solid var(--border)",
                }}>
                  <img src={img.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {i === 0 && (
                    <div style={{
                      position: "absolute", bottom: 0, left: 0, right: 0, background: "var(--accent)",
                      color: "#fff", fontSize: 9, textAlign: "center", padding: "1px 0", fontWeight: 600,
                    }}>대표</div>
                  )}
                  <button onClick={() => removeImage(img.filename)} style={{
                    position: "absolute", top: 2, right: 2, width: 18, height: 18, borderRadius: "50%",
                    background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", cursor: "pointer",
                    fontSize: 10, display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1,
                  }}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {hasResult && (
        <>
          {/* Section tabs */}
          <div style={{ display: "flex", gap: 2, marginBottom: 24, padding: 4, background: "var(--surface)", borderRadius: 12, border: "1px solid var(--border)" }}>
            {sections.map((s) => (
              <button key={s.key} onClick={() => setActiveSection(s.key)} style={{
                background: activeSection === s.key ? "var(--accent-gradient)" : "transparent",
                color: activeSection === s.key ? "#fff" : "var(--text-secondary)",
                fontSize: 12, padding: "8px 14px", border: "none", borderRadius: 8, cursor: "pointer",
                fontWeight: activeSection === s.key ? 600 : 500, boxShadow: activeSection === s.key ? "0 2px 8px rgba(99,102,241,0.25)" : "none", transition: "all 0.2s ease",
              }}>
                {s.label}
              </button>
            ))}
          </div>

          {/* Source indicator */}
          {copyResult?.copy?.source && (
            <div style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
              <span className={`badge ${copyResult.copy.source === "ai" ? "badge-green" : "badge-yellow"}`} style={{ fontSize: 10 }}>
                {copyResult.copy.source === "ai" ? "AI 생성" : "스마트 템플릿"}
              </span>
              <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                {copyResult.copy.source === "ai" ? "Claude AI가 제품에 최적화된 카피를 생성했습니다" : "카테고리별 경쟁사 분석 기반 고품질 템플릿이 적용되었습니다"}
              </span>
            </div>
          )}

          {/* === THUMBNAIL === */}
          {activeSection === "thumbnail" && thumbnailVariants.length > 0 && (
            <>
              {/* Pattern analysis summary */}
              {analysisResult && (
                <div className="card" style={{ marginBottom: 20 }}>
                  <h2>시장 콘텐츠 패턴 분석</h2>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, fontSize: 13 }}>
                    <div>
                      <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>추천 템플릿</div>
                      <strong>{analysisResult.recommended_template?.replace(/_/g, " ")}</strong>
                    </div>
                    <div>
                      <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>배지 사용</div>
                      <span className={`badge ${analysisResult.thumbnail_pattern?.has_badge ? "badge-green" : "badge-yellow"}`}>
                        {analysisResult.thumbnail_pattern?.has_badge ? "권장" : "선택"}
                      </span>
                    </div>
                    <div>
                      <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>상세페이지 섹션</div>
                      <strong>{analysisResult.detail_page_pattern?.total_sections || 0}개 권장</strong>
                    </div>
                    <div>
                      <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>카피 톤</div>
                      <strong>{analysisResult.copy_pattern?.emotion_type || "전문적"}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Thumbnail A/B/C cards */}
              <div className="grid grid-3">
                {thumbnailVariants.map((v: any) => (
                  <div className="card" key={v.variant}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <h2 style={{ margin: 0 }}>
                        변형 {v.variant}
                        <span className="badge badge-green" style={{ marginLeft: 8 }}>{v.text_overlay?.elements?.[1]?.text || ""}</span>
                      </h2>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>{v.style?.replace(/_/g, " ")}</span>
                    </div>
                    {/* Professional thumbnail mockup */}
                    <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
                      <button onClick={() => downloadThumbnailPng(thumbnailVariants.indexOf(v))} style={{
                        fontSize: 10, padding: "3px 10px", background: "var(--surface-2)", border: "1px solid var(--border)",
                        borderRadius: 4, cursor: "pointer", color: "var(--text-secondary)",
                      }}>PNG 다운로드</button>
                    </div>
                    {(() => {
                      const palettes: Record<string, { bg: string; accent: string; text: string }> = {
                        clean_white: { bg: "linear-gradient(180deg, #FFFFFF 0%, #F5F5F7 100%)", accent: "#1A1A1A", text: "#333" },
                        lifestyle: { bg: "linear-gradient(135deg, #FEF3E2 0%, #F0E6D6 50%, #E8DCC8 100%)", accent: "#8B6914", text: "#4A3728" },
                        gradient: { bg: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", accent: "#FFD700", text: "#fff" },
                        comparison: { bg: "linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)", accent: "#00d4ff", text: "#fff" },
                        infographic: { bg: "linear-gradient(180deg, #F8FAFC 0%, #E2E8F0 100%)", accent: "#3B82F6", text: "#1E293B" },
                      };
                      const p = palettes[v.style] || palettes.clean_white;
                      const badgeEl = v.text_overlay?.elements?.[1];
                      const mainText = v.text_overlay?.elements?.[0]?.text || product;
                      const isLight = ["clean_white", "infographic"].includes(v.style);
                      return (
                        <div id={`thumb-${thumbnailVariants.indexOf(v)}`} style={{
                          background: p.bg, borderRadius: 8, aspectRatio: "1/1", display: "flex", flexDirection: "column",
                          alignItems: "center", justifyContent: "center", marginBottom: 12, position: "relative", overflow: "hidden",
                          border: isLight ? "1px solid #E5E7EB" : "none",
                        }}>
                          {/* Badge */}
                          {badgeEl && (
                            <div style={{
                              position: "absolute", top: 16, left: 16, background: badgeEl.bg_color || "#FF6B35",
                              color: "#fff", padding: "6px 16px", borderRadius: 6, fontSize: 13, fontWeight: 800, letterSpacing: "0.05em",
                              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                            }}>
                              {badgeEl.text}
                            </div>
                          )}
                          {/* Product visual area */}
                          {uploadedImages.length > 0 ? (
                            <img src={uploadedImages[0].url} alt={product} style={{
                              width: 140, height: 140, objectFit: "contain", marginBottom: 16,
                              filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.15))",
                            }} />
                          ) : (
                            <div style={{
                              width: 120, height: 120, borderRadius: "50%",
                              background: isLight ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.1)",
                              display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 20,
                              border: `2px solid ${isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.15)"}`,
                            }}>
                              <div style={{ fontSize: 11, color: isLight ? "#999" : "rgba(255,255,255,0.5)", textAlign: "center", lineHeight: 1.3 }}>
                                제품 이미지<br/>업로드
                              </div>
                            </div>
                          )}
                          {/* Main copy text */}
                          <div style={{
                            fontSize: 22, fontWeight: 800, color: p.text, textAlign: "center",
                            padding: "0 24px", lineHeight: 1.3, letterSpacing: "-0.02em",
                          }}>
                            {mainText}
                          </div>
                          {/* Sub text */}
                          <div style={{
                            fontSize: 12, color: isLight ? "#999" : "rgba(255,255,255,0.6)",
                            marginTop: 8, letterSpacing: "0.05em",
                          }}>
                            {product} | {v.dimensions?.[0]}×{v.dimensions?.[1]}
                          </div>
                          {/* Bottom accent bar */}
                          <div style={{
                            position: "absolute", bottom: 0, left: 0, right: 0, height: 4,
                            background: badgeEl?.bg_color || p.accent,
                          }} />
                        </div>
                      );
                    })()}
                    {/* Concept & color palette */}
                    <div style={{ fontSize: 12 }}>
                      <div style={{ marginBottom: 6 }}>
                        <span style={{ color: "var(--text-secondary)" }}>컨셉: </span>
                        <strong>{v.concept}</strong>
                      </div>
                      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                        <span style={{ color: "var(--text-secondary)" }}>컬러: </span>
                        {(v.text_overlay?.elements?.[0]?.stroke_color ? [v.text_overlay.elements[0].stroke_color, v.text_overlay.elements[0].color, v.text_overlay.elements[1]?.bg_color] : ["#fff", "#333", "#FF6B35"]).filter(Boolean).map((c: string, i: number) => (
                          <div key={i} style={{ width: 16, height: 16, borderRadius: 3, background: c, border: "1px solid var(--border)" }} />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* === COPY === */}
          {activeSection === "copy" && copyResult?.copy && (
            <div className="grid grid-2">
              {/* Main copy */}
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2>판매 제목 & 카피</h2>
                  <button onClick={() => copyToClipboard(
                    `[제목]\n${copyResult.copy.title}\n\n[부제목]\n${copyResult.copy.sub_title}\n\n[상세 설명]\n${copyResult.copy.description}\n\n[태그]\n${(copyResult.copy.tags || []).map((t: string) => `#${t}`).join(" ")}`,
                    "all"
                  )} style={{ fontSize: 11, padding: "5px 12px", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6, cursor: "pointer", color: "var(--text-secondary)" }}>
                    {copiedField === "all" ? "복사됨!" : "전체 복사"}
                  </button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 16, fontSize: 14 }}>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>제목 ({copyResult.copy.title?.length || 0}/{rules.title}자)</span>
                      <button onClick={() => copyToClipboard(copyResult.copy.title, "title")} style={{ fontSize: 10, padding: "2px 8px", background: "none", border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer", color: "var(--text-secondary)" }}>
                        {copiedField === "title" ? "복사됨!" : "복사"}
                      </button>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 700, padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                      {copyResult.copy.title}
                    </div>
                  </div>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>부제목</span>
                      <button onClick={() => copyToClipboard(copyResult.copy.sub_title, "subtitle")} style={{ fontSize: 10, padding: "2px 8px", background: "none", border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer", color: "var(--text-secondary)" }}>
                        {copiedField === "subtitle" ? "복사됨!" : "복사"}
                      </button>
                    </div>
                    <div style={{ fontSize: 15, padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                      {copyResult.copy.sub_title}
                    </div>
                  </div>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>상세 설명</span>
                      <button onClick={() => copyToClipboard(copyResult.copy.description, "desc")} style={{ fontSize: 10, padding: "2px 8px", background: "none", border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer", color: "var(--text-secondary)" }}>
                        {copiedField === "desc" ? "복사됨!" : "복사"}
                      </button>
                    </div>
                    <div style={{ fontSize: 13, padding: 12, background: "var(--surface-2)", borderRadius: 8, whiteSpace: "pre-wrap", maxHeight: 400, overflow: "auto", lineHeight: 1.7 }}>
                      {copyResult.copy.description}
                    </div>
                  </div>
                  <div style={{
                    background: "var(--accent)", color: "white", padding: "10px 20px",
                    borderRadius: 8, fontWeight: 600, textAlign: "center", fontSize: 15,
                  }}>
                    {copyResult.copy.cta_text}
                  </div>
                </div>
              </div>

              {/* Bullet points & platform rules */}
              <div>
                <div className="card" style={{ marginBottom: 16 }}>
                  <h2>핵심 셀링포인트</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {copyResult.copy.bullet_points?.map((bp: string, i: number) => (
                      <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13 }}>
                        <span style={{ color: "var(--green)", fontWeight: 700, flexShrink: 0 }}>✓</span>
                        <span>{bp}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card">
                  <h2>플랫폼 가이드라인</h2>
                  <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-secondary)" }}>제목 길이</span>
                      <span className={`badge ${(copyResult.copy.title?.length || 0) <= rules.title ? "badge-green" : "badge-red"}`}>
                        {copyResult.copy.title?.length || 0}/{rules.title}자
                      </span>
                    </div>
                    {rules.tags > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--text-secondary)" }}>태그 수</span>
                        <span className={`badge ${(copyResult.copy.tags?.length || 0) <= rules.tags ? "badge-green" : "badge-red"}`}>
                          {copyResult.copy.tags?.length || 0}/{rules.tags}개
                        </span>
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-secondary)" }}>설명 길이</span>
                      <span className={`badge ${(copyResult.copy.description?.length || 0) <= rules.desc ? "badge-green" : "badge-red"}`}>
                        {copyResult.copy.description?.length || 0}/{rules.desc}자
                      </span>
                    </div>
                    <div style={{ marginTop: 8, padding: 8, background: "var(--surface-2)", borderRadius: 6, fontSize: 11, color: "var(--text-secondary)" }}>
                      💡 {rules.tips}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* === DETAIL PAGE === */}
          {activeSection === "detail" && detailHtml && (
            <div className="grid grid-2">
              {/* Section list */}
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2>상세페이지 구성 ({detailSections.length}개 섹션)</h2>
                  <button onClick={downloadDetailHtml} style={{ fontSize: 11, padding: "5px 12px", background: "var(--accent)", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: 600 }}>
                    HTML 다운로드
                  </button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {detailSections.map((s, i) => (
                    <div key={s} style={{
                      display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
                      background: "var(--surface-2)", borderRadius: 6, fontSize: 13,
                    }}>
                      <span style={{ color: "var(--accent)", fontWeight: 700, fontSize: 11, width: 20 }}>{i + 1}</span>
                      <span style={{ flex: 1 }}>{sectionLabels[s] || s}</span>
                      <span className="badge badge-green" style={{ fontSize: 10 }}>포함</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: 12, fontSize: 11, color: "var(--text-secondary)" }}>
                  카테고리({category})에 최적화된 섹션 구성입니다.
                </div>
              </div>
              {/* Preview */}
              <div className="card">
                <h2>미리보기</h2>
                <div style={{
                  background: "#fff", borderRadius: 8, overflow: "auto", maxHeight: 600, border: "1px solid var(--border)",
                }} dangerouslySetInnerHTML={{ __html: detailHtml }} />
              </div>
            </div>
          )}

          {/* === SEO / TAGS === */}
          {activeSection === "seo" && copyResult?.copy && (
            <>
              <div className="grid grid-2" style={{ marginBottom: 20 }}>
                <div className="card">
                  <h2>SEO 제목</h2>
                  <div style={{ fontSize: 16, fontWeight: 600, padding: 12, background: "var(--surface-2)", borderRadius: 8, marginBottom: 12 }}>
                    {copyResult.copy.seo_title}
                  </div>
                  <h2>SEO 메타 설명</h2>
                  <div style={{ fontSize: 13, padding: 12, background: "var(--surface-2)", borderRadius: 8, color: "var(--text-secondary)" }}>
                    {copyResult.copy.seo_description}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 8 }}>
                    {copyResult.copy.seo_description?.length || 0}/160자
                  </div>
                </div>
                <div className="card">
                  <h2>검색 미리보기</h2>
                  <div style={{ padding: 16, background: "#fff", borderRadius: 8, border: "1px solid #ddd" }}>
                    <div style={{ color: "#1a0dab", fontSize: 16, fontWeight: 500, marginBottom: 4, cursor: "pointer" }}>
                      {copyResult.copy.seo_title}
                    </div>
                    <div style={{ color: "#006621", fontSize: 13, marginBottom: 4 }}>
                      {platform === "smartstore" ? "smartstore.naver.com" : platform === "coupang" ? "www.coupang.com" : "www.amazon.com"} › ...
                    </div>
                    <div style={{ color: "#545454", fontSize: 13, lineHeight: 1.5 }}>
                      {copyResult.copy.seo_description}
                    </div>
                  </div>
                </div>
              </div>
              {/* Tags */}
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2>판매 태그 ({copyResult.copy.tags?.length || 0}개)</h2>
                  <button onClick={() => copyToClipboard((copyResult.copy.tags || []).map((t: string) => `#${t}`).join(" "), "tags")} style={{ fontSize: 11, padding: "5px 12px", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6, cursor: "pointer", color: "var(--text-secondary)" }}>
                    {copiedField === "tags" ? "복사됨!" : "태그 복사"}
                  </button>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                  {copyResult.copy.tags?.map((t: string, i: number) => (
                    <span key={i} style={{
                      padding: "6px 14px", background: "var(--surface-2)", borderRadius: 20,
                      fontSize: 13, border: "1px solid var(--border)", cursor: "pointer",
                    }} onClick={() => copyToClipboard(`#${t}`, `tag-${i}`)}>
                      {copiedField === `tag-${i}` ? "복사됨!" : `#${t}`}
                    </span>
                  ))}
                </div>
                {/* Keyword density */}
                <h2>키워드 포함 현황</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {product.split(" ").filter(Boolean).map((kw, i) => {
                    const title = copyResult.copy.title || "";
                    const desc = copyResult.copy.description || "";
                    const inTitle = title.includes(kw);
                    const inDesc = desc.includes(kw);
                    const inTags = copyResult.copy.tags?.some((t: string) => t.includes(kw));
                    return (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13 }}>
                        <strong style={{ width: 100 }}>{kw}</strong>
                        <span className={`badge ${inTitle ? "badge-green" : "badge-red"}`} style={{ fontSize: 10 }}>
                          제목 {inTitle ? "✓" : "✗"}
                        </span>
                        <span className={`badge ${inDesc ? "badge-green" : "badge-red"}`} style={{ fontSize: 10 }}>
                          설명 {inDesc ? "✓" : "✗"}
                        </span>
                        <span className={`badge ${inTags ? "badge-green" : "badge-red"}`} style={{ fontSize: 10 }}>
                          태그 {inTags ? "✓" : "✗"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* === HISTORY === */}
      {savedHistory.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <h2 style={{ fontSize: 16, marginBottom: 12, fontWeight: 700, letterSpacing: "-0.03em" }}>생성 히스토리</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {savedHistory.map((entry) => (
              <div key={entry.id} className="card" style={{
                display: "flex", alignItems: "center", gap: 12, padding: "10px 16px", cursor: "pointer",
              }} onClick={() => loadFromHistory(entry)}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{entry.product}</div>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                    {({ electronics: "전자제품", fashion: "패션", food: "식품", beauty: "뷰티", home: "홈/리빙" } as Record<string,string>)[entry.category] || entry.category}
                    {" · "}
                    {new Date(entry.createdAt).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  {entry.thumbnailVariants?.length > 0 && <span className="badge badge-green" style={{ fontSize: 9 }}>썸네일</span>}
                  {entry.copyResult && <span className="badge badge-green" style={{ fontSize: 9 }}>카피</span>}
                  {entry.detailHtml && <span className="badge badge-green" style={{ fontSize: 9 }}>상세</span>}
                </div>
                <button onClick={(e) => {
                  e.stopPropagation();
                  setSavedHistory((prev) => prev.filter((h) => h.id !== entry.id));
                }} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-tertiary)", fontSize: 14 }}>✕</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
