"use client";

import { useState, useEffect } from "react";

interface PromoStudioProps {
  sharedKeyword?: string;
}

export default function PromoStudio({ sharedKeyword }: PromoStudioProps) {
  const [product, setProduct] = useState("");

  useEffect(() => {
    if (sharedKeyword && !product) setProduct(sharedKeyword);
  }, [sharedKeyword]);
  const [platform, setPlatform] = useState("instagram_reels");
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState("video");

  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [videoVariants, setVideoVariants] = useState<any[]>([]);
  const [imageVariants, setImageVariants] = useState<any[]>([]);
  const [selectedVideo, setSelectedVideo] = useState(0);
  const [selectedImage, setSelectedImage] = useState(0);

  const generateAll = async () => {
    if (!product.trim()) return;
    setLoading(true);
    const keywords = product.split(" ");

    const [analysisRes, videoRes, imageRes] = await Promise.allSettled([
      fetch("/api/v1/promotion/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, videos: [], images: [], posts: [] }),
      }).then((r) => r.json()),
      fetch("/api/v1/promotion/video/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_name: product, keywords,
          platform: platform.includes("instagram") ? "instagram_reels" : platform,
          video_type: "product_review", duration_target: 30, hook_type: "benefit", tone: "energetic",
        }),
      }).then((r) => r.json()),
      fetch("/api/v1/promotion/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_name: product, keywords, platform: "instagram_post",
          template: "product_showcase", color_palette: "warm", price: 29900,
          usps: ["고품질", "빠른배송", "합리적 가격"],
        }),
      }).then((r) => r.json()),
    ]);

    if (analysisRes.status === "fulfilled") setAnalysisResult(analysisRes.value);
    if (videoRes.status === "fulfilled") setVideoVariants(videoRes.value.variants || []);
    if (imageRes.status === "fulfilled") setImageVariants(imageRes.value.variants || []);
    setActiveSection("video");
    setSelectedVideo(0);
    setSelectedImage(0);
    setLoading(false);
  };

  const platformLabel: Record<string, string> = {
    youtube_shorts: "YouTube Shorts", tiktok: "TikTok", instagram_reels: "Instagram Reels",
    instagram_post: "Instagram Post", facebook_post: "Facebook",
  };

  const hasResult = analysisResult || videoVariants.length > 0 || imageVariants.length > 0;

  const sections = [
    { key: "video", label: "영상 스크립트" },
    { key: "image", label: "이미지 캐러셀" },
    { key: "trend", label: "트렌드 분석" },
    { key: "caption", label: "캡션/해시태그" },
  ];

  const sceneIcons: Record<string, string> = {
    hook: "🎯", product_showcase: "📦", benefit: "✨", demo: "🎬", social_proof: "⭐",
    cta: "🔥", intro: "👋", unboxing: "📦", comparison: "⚖️", result: "🏆",
    close: "👏", transition: "🔄",
  };

  const curVideo = videoVariants[selectedVideo];
  const curImage = imageVariants[selectedImage];

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Promotional Content</div>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700, letterSpacing: "-0.03em" }}>홍보 콘텐츠 생성</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 0 }}>
          제품명을 입력하면 영상 스크립트, 이미지 캐러셀, 캡션, 해시태그를 플랫폼별로 생성합니다.
        </p>
      </div>

      {/* Input */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto", gap: 8, alignItems: "flex-end" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>제품명</span>
            <input
              placeholder="예: 무선 블루투스 이어폰"
              value={product} onChange={(e) => setProduct(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && generateAll()}
              style={{ fontSize: 15, padding: "10px 14px" }}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ padding: "10px 14px" }}>
              {Object.entries(platformLabel).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </label>
          <button onClick={generateAll} disabled={loading} style={{ padding: "10px 24px", fontSize: 15 }}>
            {loading ? "생성 중..." : "콘텐츠 생성"}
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

          {/* === VIDEO SCRIPTS === */}
          {activeSection === "video" && videoVariants.length > 0 && (
            <>
              {/* Variant selector */}
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                {videoVariants.map((v, i) => (
                  <button key={i} onClick={() => setSelectedVideo(i)} style={{
                    padding: "8px 16px", fontSize: 13, borderRadius: 8, cursor: "pointer",
                    background: selectedVideo === i ? "var(--accent)" : "var(--surface-2)",
                    color: selectedVideo === i ? "#fff" : "var(--text-secondary)",
                    border: selectedVideo === i ? "none" : "1px solid var(--border)",
                  }}>
                    변형 {v.variant} — {v.video_type?.replace(/_/g, " ")}
                  </button>
                ))}
              </div>

              {curVideo && (
                <div className="grid grid-2">
                  {/* Script overview */}
                  <div className="card">
                    <h2>스크립트 개요</h2>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>총 재생시간</div>
                        <div style={{ fontSize: 24, fontWeight: 700 }}>{curVideo.script?.total_duration || 30}초</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>페이싱</div>
                        <div style={{ fontSize: 16, fontWeight: 600 }}>{curVideo.script?.pacing || "빠른"}</div>
                      </div>
                    </div>
                    {/* Hook */}
                    <div style={{ background: "var(--surface-2)", padding: 12, borderRadius: 8, marginBottom: 16 }}>
                      <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 4 }}>🎯 오프닝 훅</div>
                      <div style={{ fontSize: 15, fontWeight: 600 }}>"{curVideo.script?.hook_text}"</div>
                    </div>
                    {/* CTA */}
                    {curVideo.script?.cta_text && (
                      <div style={{ background: "var(--accent)", color: "#fff", padding: 12, borderRadius: 8, textAlign: "center", fontWeight: 600 }}>
                        {curVideo.script.cta_text}
                      </div>
                    )}
                  </div>

                  {/* Scene timeline */}
                  <div className="card">
                    <h2>장면 타임라인 ({curVideo.script?.scenes?.length || 0}컷)</h2>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {curVideo.script?.scenes?.map((s: any, i: number) => {
                        const totalDur = curVideo.script?.total_duration || 30;
                        const pct = (s.duration_sec / totalDur) * 100;
                        return (
                          <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13 }}>
                            <div style={{ width: 28, height: 28, borderRadius: 6, background: "var(--surface-2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>
                              {sceneIcons[s.type] || "🎬"}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                                <strong>{s.type?.replace(/_/g, " ")}</strong>
                                <span style={{ color: "var(--text-secondary)", fontSize: 11 }}>{s.duration_sec}초</span>
                              </div>
                              <div style={{ color: "var(--text-secondary)", fontSize: 11, marginBottom: 4 }}>
                                {s.text_overlay || s.description}
                              </div>
                              {/* Duration bar */}
                              <div style={{ height: 4, background: "var(--border)", borderRadius: 2 }}>
                                <div style={{ height: "100%", width: `${pct}%`, background: "var(--accent)", borderRadius: 2 }} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* === IMAGE CAROUSEL === */}
          {activeSection === "image" && imageVariants.length > 0 && (
            <>
              {/* Variant selector */}
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                {imageVariants.map((v, i) => (
                  <button key={i} onClick={() => setSelectedImage(i)} style={{
                    padding: "8px 16px", fontSize: 13, borderRadius: 8, cursor: "pointer",
                    background: selectedImage === i ? "var(--accent)" : "var(--surface-2)",
                    color: selectedImage === i ? "#fff" : "var(--text-secondary)",
                    border: selectedImage === i ? "none" : "1px solid var(--border)",
                  }}>
                    변형 {v.variant} — {v.template_name}
                  </button>
                ))}
              </div>

              {curImage && (
                <>
                  {/* Slide preview */}
                  <div className="card" style={{ marginBottom: 16 }}>
                    <h2>슬라이드 구성 ({curImage.slide_count}장)</h2>
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.min(curImage.slide_count || 5, 5)}, 1fr)`, gap: 12 }}>
                      {curImage.slides?.map((s: any) => (
                        <div key={s.slide_number} style={{
                          background: "linear-gradient(135deg, var(--surface-2), var(--border))",
                          borderRadius: 8, aspectRatio: "1/1", display: "flex", flexDirection: "column",
                          alignItems: "center", justifyContent: "center", padding: 12, textAlign: "center",
                          position: "relative",
                        }}>
                          <div style={{ position: "absolute", top: 8, left: 8, fontSize: 10, color: "var(--text-secondary)", background: "var(--surface)", padding: "2px 6px", borderRadius: 4 }}>
                            #{s.slide_number}
                          </div>
                          <div style={{ fontSize: 20, marginBottom: 6 }}>
                            {s.slide_type === "cover" ? "🖼️" : s.slide_type === "product" ? "📦" : s.slide_type === "benefit" ? "✨" : s.slide_type === "review" ? "⭐" : s.slide_type === "cta" ? "🔥" : s.slide_type === "spec" ? "📊" : "📄"}
                          </div>
                          <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                            {s.slide_type?.replace(/_/g, " ")}
                          </div>
                          <div style={{ fontSize: 10, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                            {(s.text_overlay || "").slice(0, 40)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Slide details table */}
                  <div className="card">
                    <h2>슬라이드 상세</h2>
                    <table>
                      <thead>
                        <tr>
                          <th style={{ width: 50 }}>#</th>
                          <th>유형</th>
                          <th>텍스트 오버레이</th>
                          <th style={{ width: 80 }}>레이아웃</th>
                        </tr>
                      </thead>
                      <tbody>
                        {curImage.slides?.map((s: any) => (
                          <tr key={s.slide_number}>
                            <td><strong>{s.slide_number}</strong></td>
                            <td>{s.slide_type?.replace(/_/g, " ")}</td>
                            <td style={{ fontSize: 12 }}>{s.text_overlay || "-"}</td>
                            <td style={{ fontSize: 11 }}>{s.layout || "center"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}

          {/* === TREND ANALYSIS === */}
          {activeSection === "trend" && analysisResult && (
            <div className="grid grid-2">
              <div className="card">
                <h2>영상 트렌드</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {[
                    { label: "최적 영상 길이", value: `${analysisResult.video_pattern?.optimal_duration?.[0]}-${analysisResult.video_pattern?.optimal_duration?.[1]}초` },
                    { label: "훅 유형", value: analysisResult.video_pattern?.top_hook_type },
                    { label: "훅 텍스트 비율", value: `${((analysisResult.video_pattern?.hook_text_rate || 0) * 100).toFixed(0)}%` },
                    { label: "CTA 포함 비율", value: `${((analysisResult.video_pattern?.cta_rate || 0) * 100).toFixed(0)}%` },
                    { label: "페이싱", value: analysisResult.video_pattern?.pacing },
                    { label: "트렌디 음악 사용", value: `${((analysisResult.video_pattern?.trending_music_rate || 0) * 100).toFixed(0)}%` },
                  ].map((item) => (
                    <div key={item.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                      <span style={{ color: "var(--text-secondary)" }}>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <h2>참여율 & 최적 시간</h2>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>평균 참여율</div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: "var(--green)" }}>
                      {((analysisResult.engagement?.avg_engagement_rate || 0) * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>평균 조회수</div>
                    <div style={{ fontSize: 28, fontWeight: 700 }}>
                      {(analysisResult.engagement?.avg_views || 0).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 6 }}>최적 게시 시간</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {analysisResult.engagement?.best_post_times?.map((t: string, i: number) => (
                      <span key={i} className="badge badge-green">{t}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 6 }}>최적 게시 요일</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {analysisResult.engagement?.best_post_days?.map((d: string, i: number) => (
                      <span key={i} className="badge badge-yellow">{d}</span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Image pattern */}
              <div className="card">
                <h2>이미지 트렌드</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {[
                    { label: "평균 이미지 수", value: `${analysisResult.image_pattern?.avg_image_count}장` },
                    { label: "텍스트 오버레이 비율", value: `${((analysisResult.image_pattern?.text_overlay_rate || 0) * 100).toFixed(0)}%` },
                    { label: "인기 색상 톤", value: analysisResult.image_pattern?.top_color_tone },
                    { label: "캐러셀 최적 장수", value: `${analysisResult.image_pattern?.carousel_optimal_count}장` },
                  ].map((item) => (
                    <div key={item.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                      <span style={{ color: "var(--text-secondary)" }}>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>
              </div>

              {/* Platform tips */}
              {analysisResult.platform_tips && (
                <div className="card">
                  <h2>플랫폼 팁 — {platformLabel[platform] || platform}</h2>
                  <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 8 }}>
                    {Object.entries(analysisResult.platform_tips).map(([key, val]) => (
                      <div key={key} style={{ display: "flex", gap: 8 }}>
                        <span style={{ color: "var(--accent)" }}>💡</span>
                        <span>{String(val)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* === CAPTION / HASHTAGS === */}
          {activeSection === "caption" && (
            <div className="grid grid-2">
              {/* Captions from image variants */}
              <div className="card">
                <h2>게시물 캡션</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {imageVariants.map((v, i) => (
                    <div key={i}>
                      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, color: "var(--accent)" }}>
                        변형 {v.variant} 캡션
                      </div>
                      <div style={{ background: "var(--surface-2)", padding: 12, borderRadius: 8, fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                        {v.caption?.caption || "캡션이 생성되지 않았습니다."}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hashtags */}
              <div>
                <div className="card" style={{ marginBottom: 16 }}>
                  <h2>추천 해시태그</h2>
                  {analysisResult?.caption_pattern?.top_hashtags?.length > 0 ? (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {analysisResult.caption_pattern.top_hashtags.map((tag: string, i: number) => (
                        <span key={i} style={{
                          padding: "5px 12px", background: "var(--surface-2)", borderRadius: 16,
                          fontSize: 12, border: "1px solid var(--border)", cursor: "pointer",
                        }}>
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {product.split(" ").filter(Boolean).map((kw, i) => (
                        <span key={i} style={{ padding: "5px 12px", background: "var(--surface-2)", borderRadius: 16, fontSize: 12, border: "1px solid var(--border)" }}>
                          #{kw}
                        </span>
                      ))}
                      {["추천", "인기", "리뷰", "일상", "꿀팁"].map((tag, i) => (
                        <span key={`extra-${i}`} style={{ padding: "5px 12px", background: "var(--surface-2)", borderRadius: 16, fontSize: 12, border: "1px solid var(--border)" }}>
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card">
                  <h2>캡션 작성 가이드</h2>
                  <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-secondary)" }}>최적 캡션 길이</span>
                      <strong>{analysisResult?.caption_pattern?.avg_length || 150}자</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-secondary)" }}>해시태그 수</span>
                      <strong>{analysisResult?.caption_pattern?.avg_hashtags || 15}개</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-secondary)" }}>이모지 사용</span>
                      <span className={`badge ${(analysisResult?.caption_pattern?.emoji_rate || 0) > 0.5 ? "badge-green" : "badge-yellow"}`}>
                        {((analysisResult?.caption_pattern?.emoji_rate || 0) * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-secondary)" }}>추천 톤</span>
                      <strong>{analysisResult?.caption_pattern?.top_tone || "캐주얼"}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
