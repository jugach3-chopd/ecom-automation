"use client";

import { useState } from "react";

export default function PromoStudio() {
  const [product, setProduct] = useState("");
  const [platform, setPlatform] = useState("instagram_reels");
  const [loading, setLoading] = useState(false);

  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [videoVariants, setVideoVariants] = useState<any[]>([]);
  const [imageVariants, setImageVariants] = useState<any[]>([]);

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
          product_name: product,
          keywords,
          platform: platform.includes("instagram") ? "instagram_reels" : platform,
          video_type: "product_review",
          duration_target: 30,
          hook_type: "benefit",
          tone: "energetic",
        }),
      }).then((r) => r.json()),
      fetch("/api/v1/promotion/image/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_name: product,
          keywords,
          platform: "instagram_post",
          template: "product_showcase",
          color_palette: "warm",
          price: 29900,
          usps: ["고품질", "빠른배송", "합리적 가격"],
        }),
      }).then((r) => r.json()),
    ]);

    if (analysisRes.status === "fulfilled") setAnalysisResult(analysisRes.value);
    if (videoRes.status === "fulfilled") setVideoVariants(videoRes.value.variants || []);
    if (imageRes.status === "fulfilled") setImageVariants(imageRes.value.variants || []);

    setLoading(false);
  };

  const platformLabel: Record<string, string> = {
    youtube_shorts: "YouTube Shorts",
    tiktok: "TikTok",
    instagram_reels: "Instagram Reels",
    instagram_post: "Instagram Post",
    facebook_post: "Facebook",
  };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 8 }}>홍보 콘텐츠 생성</h2>
      <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
        제품명만 입력하면 영상 스크립트와 이미지 콘텐츠를 한꺼번에 생성합니다.
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input
          placeholder="제품명 입력 (예: 무선 블루투스 이어폰)"
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && generateAll()}
          style={{ flex: 1, fontSize: 15, padding: "10px 14px" }}
        />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ padding: "10px 14px" }}>
          {Object.entries(platformLabel).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <button onClick={generateAll} disabled={loading} style={{ padding: "10px 24px", fontSize: 15 }}>
          {loading ? "생성 중..." : "콘텐츠 생성"}
        </button>
      </div>

      {(analysisResult || videoVariants.length > 0 || imageVariants.length > 0) && (
        <>
          {/* 트렌드 요약 */}
          {analysisResult && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h2>플랫폼 트렌드 분석</h2>
              <div className="grid grid-4" style={{ gap: 16 }}>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>최적 영상 길이</div>
                  <div style={{ fontSize: 20, fontWeight: 700 }}>
                    {analysisResult.video_pattern?.optimal_duration?.[0]}-
                    {analysisResult.video_pattern?.optimal_duration?.[1]}초
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>평균 참여율</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: "var(--green)" }}>
                    {((analysisResult.engagement?.avg_engagement_rate || 0) * 100).toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>최적 게시 시간</div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {analysisResult.engagement?.best_post_times?.[0]}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>추천 주간 게시 횟수</div>
                  <div style={{ fontSize: 20, fontWeight: 700 }}>4-7회</div>
                </div>
              </div>
            </div>
          )}

          {/* 영상 스크립트 */}
          {videoVariants.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: 16, marginBottom: 12 }}>영상 스크립트 A/B/C</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {videoVariants.map((v) => (
                  <div className="card" key={v.variant}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <h2 style={{ margin: 0 }}>변형 {v.variant} — {v.video_type}</h2>
                      <div>
                        <span className="badge badge-yellow" style={{ marginRight: 6 }}>{v.script?.total_duration}초</span>
                        <span className="badge badge-green">{v.script?.pacing}</span>
                      </div>
                    </div>
                    <div style={{ background: "var(--surface-2)", padding: "8px 12px", borderRadius: 8, marginBottom: 12, fontSize: 14 }}>
                      훅: "{v.script?.hook_text}"
                    </div>
                    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                      {v.script?.scenes?.map((s: any, i: number) => (
                        <div
                          key={i}
                          style={{
                            minWidth: 130,
                            background: "var(--surface-2)",
                            borderRadius: 8,
                            padding: "8px 10px",
                            fontSize: 11,
                          }}
                        >
                          <div style={{ fontWeight: 600, marginBottom: 2 }}>{s.type}</div>
                          <div style={{ color: "var(--text-secondary)" }}>{s.duration_sec}초</div>
                          <div style={{ color: "var(--text-secondary)", fontSize: 10, marginTop: 2 }}>
                            {s.text_overlay || s.description}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 이미지 캐러셀 */}
          {imageVariants.length > 0 && (
            <div>
              <h3 style={{ fontSize: 16, marginBottom: 12 }}>이미지 캐러셀 A/B/C</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {imageVariants.map((v) => (
                  <div className="card" key={v.variant}>
                    <h2>
                      변형 {v.variant} — {v.template_name} ({v.slide_count}장)
                    </h2>
                    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8, marginBottom: 8 }}>
                      {v.slides?.map((s: any) => (
                        <div
                          key={s.slide_number}
                          style={{
                            minWidth: 100,
                            background: "var(--surface-2)",
                            borderRadius: 8,
                            padding: 10,
                            textAlign: "center",
                            fontSize: 11,
                          }}
                        >
                          <div style={{ fontWeight: 600, marginBottom: 4 }}>
                            #{s.slide_number} {s.slide_type}
                          </div>
                          <div style={{ color: "var(--text-secondary)", fontSize: 10 }}>
                            {s.text_overlay?.slice(0, 25)}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                      {v.caption?.caption?.slice(0, 150)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
