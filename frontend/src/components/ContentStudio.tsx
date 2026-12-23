"use client";

import { useState } from "react";

type SubTab = "analyze" | "thumbnail" | "detail" | "copy";

export default function ContentStudio() {
  const [sub, setSub] = useState<SubTab>("analyze");
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [thumbnailVariants, setThumbnailVariants] = useState<any[]>([]);
  const [detailHtml, setDetailHtml] = useState("");
  const [copyResult, setCopyResult] = useState<any>(null);

  // Analysis form
  const [categoryType, setCategoryType] = useState("general");

  // Thumbnail form
  const [thumbProduct, setThumbProduct] = useState("");
  const [thumbKeywords, setThumbKeywords] = useState("");
  const [thumbStyle, setThumbStyle] = useState("clean_white");
  const [thumbPlatform, setThumbPlatform] = useState("smartstore");

  // Detail page form
  const [dpProduct, setDpProduct] = useState("");
  const [dpCategory, setDpCategory] = useState("general");
  const [dpBrand, setDpBrand] = useState("");
  const [dpPrice, setDpPrice] = useState(29900);
  const [dpOrigPrice, setDpOrigPrice] = useState(39900);

  // Copy form
  const [copyProduct, setCopyProduct] = useState("");
  const [copyKeywords, setCopyKeywords] = useState("");
  const [copyPlatform, setCopyPlatform] = useState("smartstore");
  const [copyTone, setCopyTone] = useState("professional");

  const analyzeTop30 = async () => {
    try {
      const res = await fetch("/api/v1/content/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category_type: categoryType, thumbnails: [], detail_pages: [], copies: [] }),
      });
      setAnalysisResult(await res.json());
    } catch {
      setAnalysisResult({
        thumbnail_pattern: { text_overlay: true, text_ratio: 0.22, has_badge: true, bg_type: "white", composition: "center" },
        detail_page_pattern: { section_order: ["hero", "usp_3", "spec", "review_highlight", "cta"], total_sections: 5, image_count: 12, text_ratio: 0.35 },
        copy_pattern: { title_structure: "[브랜드] 핵심키워드 | 혜택", emotion_type: "benefit", top_keywords: ["무료배송", "1+1", "초특가"] },
        recommended_template: "standard_clean",
      });
    }
  };

  const generateThumbnails = async () => {
    try {
      const res = await fetch("/api/v1/content/thumbnail/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: thumbProduct, keywords: thumbKeywords.split(",").map((s) => s.trim()), style: thumbStyle, platform: thumbPlatform }),
      });
      const data = await res.json();
      setThumbnailVariants(data.variants || []);
    } catch {
      setThumbnailVariants([
        { variant: "A", style: thumbStyle, prompt: `product photo, ${thumbProduct}, clean white background, studio lighting`, dimensions: [800, 800] },
        { variant: "B", style: "lifestyle", prompt: `lifestyle product photography, ${thumbProduct}, natural setting`, dimensions: [800, 800] },
        { variant: "C", style: "gradient", prompt: `product on gradient background, ${thumbProduct}, modern minimalist`, dimensions: [800, 800] },
      ]);
    }
  };

  const generateDetailPage = async () => {
    try {
      const res = await fetch("/api/v1/content/detail-page/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: dpProduct, category_type: dpCategory, brand: dpBrand, price: dpPrice, original_price: dpOrigPrice, specs: { 소재: "프리미엄", 사이즈: "Free", 원산지: "한국" }, usps: [{ title: "고품질", desc: "엄선된 소재 사용" }, { title: "빠른배송", desc: "주문 후 1일 내 출고" }, { title: "무료교환", desc: "7일 이내 무료 교환" }], reviews: [{ stars: 5, text: "정말 만족합니다!", reviewer: "구매자A" }, { stars: 5, text: "가성비 최고", reviewer: "구매자B" }] }),
      });
      const data = await res.json();
      setDetailHtml(data.html || "");
    } catch {
      setDetailHtml("<div style='padding:40px;text-align:center;color:#888'>서버 연결 후 상세페이지가 생성됩니다</div>");
    }
  };

  const generateCopy = async () => {
    try {
      const res = await fetch("/api/v1/content/copy/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: copyProduct, keywords: copyKeywords.split(",").map((s) => s.trim()), platform: copyPlatform, tone: copyTone }),
      });
      setCopyResult(await res.json());
    } catch {
      setCopyResult({ prompt: `[AI 카피 생성 프롬프트]\n\n제품: ${copyProduct}\n키워드: ${copyKeywords}\n플랫폼: ${copyPlatform}\n톤: ${copyTone}\n\n→ Claude API 연동 후 자동 생성됩니다`, platform_rules: copyPlatform });
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 16 }}>콘텐츠 스튜디오</h2>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {([["analyze", "TOP30 분석"], ["thumbnail", "썸네일 생성"], ["detail", "상세페이지"], ["copy", "AI 카피"]] as [SubTab, string][]).map(([k, label]) => (
          <button key={k} onClick={() => setSub(k)} style={{ background: sub === k ? "var(--accent)" : "var(--surface-2)", color: sub === k ? "#fff" : "var(--text-secondary)", fontSize: 13 }}>
            {label}
          </button>
        ))}
      </div>

      {sub === "analyze" && (
        <div>
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <select value={categoryType} onChange={(e) => setCategoryType(e.target.value)}>
              <option value="general">일반</option>
              <option value="fashion">패션</option>
              <option value="electronics">전자제품</option>
              <option value="food">식품</option>
              <option value="beauty">뷰티</option>
              <option value="home">홈/리빙</option>
            </select>
            <button onClick={analyzeTop30}>TOP30 패턴 분석</button>
          </div>
          {analysisResult && (
            <div className="grid grid-3">
              <div className="card">
                <h2>썸네일 패턴</h2>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>텍스트 오버레이: <span className={`badge ${analysisResult.thumbnail_pattern.text_overlay ? "badge-green" : "badge-red"}`}>{analysisResult.thumbnail_pattern.text_overlay ? "사용" : "미사용"}</span></div>
                  <div>텍스트 비율: {(analysisResult.thumbnail_pattern.text_ratio * 100).toFixed(0)}%</div>
                  <div>배지: <span className={`badge ${analysisResult.thumbnail_pattern.has_badge ? "badge-green" : "badge-yellow"}`}>{analysisResult.thumbnail_pattern.has_badge ? "있음" : "없음"}</span></div>
                  <div>배경: {analysisResult.thumbnail_pattern.bg_type}</div>
                  <div>구도: {analysisResult.thumbnail_pattern.composition}</div>
                </div>
              </div>
              <div className="card">
                <h2>상세페이지 패턴</h2>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>섹션 수: {analysisResult.detail_page_pattern.total_sections}개</div>
                  <div>이미지 수: {analysisResult.detail_page_pattern.image_count}장</div>
                  <div>텍스트 비율: {(analysisResult.detail_page_pattern.text_ratio * 100).toFixed(0)}%</div>
                  <div>추천 구성: {analysisResult.detail_page_pattern.section_order?.join(" → ")}</div>
                </div>
              </div>
              <div className="card">
                <h2>카피 패턴</h2>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>제목 구조: {analysisResult.copy_pattern.title_structure}</div>
                  <div>감성 유형: {analysisResult.copy_pattern.emotion_type}</div>
                  <div>상위 키워드: {analysisResult.copy_pattern.top_keywords?.slice(0, 5).join(", ")}</div>
                </div>
              </div>
              <div className="card" style={{ gridColumn: "span 3" }}>
                <h2>추천 템플릿</h2>
                <div className="value" style={{ fontSize: 20 }}>{analysisResult.recommended_template}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {sub === "thumbnail" && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>제품명</span>
              <input value={thumbProduct} onChange={(e) => setThumbProduct(e.target.value)} placeholder="무선 블루투스 이어폰" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>키워드 (쉼표 구분)</span>
              <input value={thumbKeywords} onChange={(e) => setThumbKeywords(e.target.value)} placeholder="블루투스, 무선, 노이즈캔슬링" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>스타일</span>
              <select value={thumbStyle} onChange={(e) => setThumbStyle(e.target.value)}>
                <option value="clean_white">깨끗한 흰배경</option>
                <option value="lifestyle">라이프스타일</option>
                <option value="gradient">그라데이션</option>
                <option value="comparison">비교</option>
                <option value="infographic">인포그래픽</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
              <select value={thumbPlatform} onChange={(e) => setThumbPlatform(e.target.value)}>
                <option value="smartstore">스마트스토어</option>
                <option value="coupang">쿠팡</option>
                <option value="amazon">Amazon</option>
              </select>
            </label>
          </div>
          <button onClick={generateThumbnails}>썸네일 변형 생성 (A/B/C)</button>
          {thumbnailVariants.length > 0 && (
            <div className="grid grid-3" style={{ marginTop: 20 }}>
              {thumbnailVariants.map((v) => (
                <div className="card" key={v.variant}>
                  <h2>변형 {v.variant} — {v.style}</h2>
                  <div style={{ background: "var(--surface-2)", borderRadius: 8, height: 200, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12, fontSize: 12, color: "var(--text-secondary)" }}>
                    {v.dimensions?.[0]}x{v.dimensions?.[1]} 이미지 생성 영역
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", wordBreak: "break-all" }}>
                    <strong>Prompt:</strong> {v.prompt?.slice(0, 120)}...
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {sub === "detail" && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>제품명</span>
              <input value={dpProduct} onChange={(e) => setDpProduct(e.target.value)} placeholder="프리미엄 무선 이어폰" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>카테고리</span>
              <select value={dpCategory} onChange={(e) => setDpCategory(e.target.value)}>
                <option value="general">일반</option>
                <option value="fashion">패션</option>
                <option value="electronics">전자제품</option>
                <option value="food">식품</option>
                <option value="beauty">뷰티</option>
                <option value="home">홈/리빙</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>브랜드</span>
              <input value={dpBrand} onChange={(e) => setDpBrand(e.target.value)} placeholder="MyBrand" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>판매가 / 정가</span>
              <div style={{ display: "flex", gap: 4 }}>
                <input type="number" value={dpPrice} onChange={(e) => setDpPrice(+e.target.value)} style={{ width: "50%" }} />
                <input type="number" value={dpOrigPrice} onChange={(e) => setDpOrigPrice(+e.target.value)} style={{ width: "50%" }} />
              </div>
            </label>
          </div>
          <button onClick={generateDetailPage}>상세페이지 생성</button>
          {detailHtml && (
            <div className="card" style={{ marginTop: 20 }}>
              <h2>생성된 상세페이지 미리보기</h2>
              <div style={{ background: "#fff", borderRadius: 8, overflow: "auto", maxHeight: 600 }} dangerouslySetInnerHTML={{ __html: detailHtml }} />
            </div>
          )}
        </div>
      )}

      {sub === "copy" && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>제품명</span>
              <input value={copyProduct} onChange={(e) => setCopyProduct(e.target.value)} placeholder="무선 블루투스 이어폰" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>키워드</span>
              <input value={copyKeywords} onChange={(e) => setCopyKeywords(e.target.value)} placeholder="블루투스, 노이즈캔슬링, 무선" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
              <select value={copyPlatform} onChange={(e) => setCopyPlatform(e.target.value)}>
                <option value="smartstore">스마트스토어</option>
                <option value="coupang">쿠팡</option>
                <option value="amazon">Amazon</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
              <span style={{ color: "var(--text-secondary)" }}>톤</span>
              <select value={copyTone} onChange={(e) => setCopyTone(e.target.value)}>
                <option value="professional">전문적</option>
                <option value="casual">캐주얼</option>
                <option value="premium">프리미엄</option>
                <option value="fun">재미있는</option>
              </select>
            </label>
          </div>
          <button onClick={generateCopy}>AI 카피 생성</button>
          {copyResult && (
            <div className="card" style={{ marginTop: 20 }}>
              <h2>생성 결과</h2>
              {copyResult.copy ? (
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 12 }}>
                  <div><strong>제목:</strong> {copyResult.copy.title}</div>
                  <div><strong>부제목:</strong> {copyResult.copy.sub_title}</div>
                  <div><strong>설명:</strong> <p style={{ whiteSpace: "pre-wrap", color: "var(--text-secondary)" }}>{copyResult.copy.description}</p></div>
                  <div><strong>불릿포인트:</strong><ul>{copyResult.copy.bullet_points?.map((bp: string, i: number) => <li key={i}>{bp}</li>)}</ul></div>
                  <div><strong>태그:</strong> {copyResult.copy.tags?.join(", ")}</div>
                  <div><strong>CTA:</strong> {copyResult.copy.cta_text}</div>
                  {copyResult.issues?.length > 0 && (
                    <div style={{ background: "#ef444422", padding: 12, borderRadius: 8 }}>
                      <strong style={{ color: "var(--red)" }}>검증 이슈:</strong>
                      <ul>{copyResult.issues.map((issue: string, i: number) => <li key={i} style={{ color: "var(--red)" }}>{issue}</li>)}</ul>
                    </div>
                  )}
                </div>
              ) : (
                <pre style={{ fontSize: 12, whiteSpace: "pre-wrap", color: "var(--text-secondary)" }}>{copyResult.prompt}</pre>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
