"use client";

import { useState } from "react";

type SubTab = "analyze" | "video" | "image";

export default function PromoStudio() {
  const [sub, setSub] = useState<SubTab>("analyze");
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [videoVariants, setVideoVariants] = useState<any[]>([]);
  const [imageVariants, setImageVariants] = useState<any[]>([]);

  // Analyze
  const [analysisPlatform, setAnalysisPlatform] = useState("instagram_reels");

  // Video
  const [vProduct, setVProduct] = useState("");
  const [vKeywords, setVKeywords] = useState("");
  const [vPlatform, setVPlatform] = useState("youtube_shorts");
  const [vType, setVType] = useState("product_review");
  const [vDuration, setVDuration] = useState(30);
  const [vHook, setVHook] = useState("benefit");
  const [vTone, setVTone] = useState("energetic");

  // Image
  const [iProduct, setIProduct] = useState("");
  const [iKeywords, setIKeywords] = useState("");
  const [iPlatform, setIPlatform] = useState("instagram_post");
  const [iTemplate, setITemplate] = useState("product_showcase");
  const [iPalette, setIPalette] = useState("warm");
  const [iPrice, setIPrice] = useState(29900);

  const analyzeTop100 = async () => {
    try {
      const res = await fetch("/api/v1/promotion/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: analysisPlatform, videos: [], images: [], posts: [] }),
      });
      setAnalysisResult(await res.json());
    } catch {
      setAnalysisResult({
        video_pattern: { avg_duration_sec: 28, optimal_duration: [15, 45], top_hook_type: "benefit", hook_text_rate: 0.72, pacing: "fast", trending_music_rate: 0.65 },
        image_pattern: { avg_image_count: 5, text_overlay_rate: 0.68, top_color_tone: "warm", carousel_optimal_count: 6 },
        caption_pattern: { avg_length: 180, avg_hashtags: 15, top_hashtags: ["추천", "꿀팁", "리뷰", "일상", "쇼핑"], emoji_rate: 0.85, top_tone: "casual" },
        engagement: { avg_engagement_rate: 0.045, avg_views: 25000, viral_threshold: 150000, best_post_times: ["18:00-21:00", "12:00-13:00"], best_post_days: ["화", "목", "일"] },
        platform_tips: { optimal_duration: "15-30초", hook_window: "첫 3초가 핵심", posting_frequency: "주 4-7회" },
      });
    }
  };

  const generateVideos = async () => {
    try {
      const res = await fetch("/api/v1/promotion/video/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: vProduct, keywords: vKeywords.split(",").map(s => s.trim()), platform: vPlatform, video_type: vType, duration_target: vDuration, hook_type: vHook, tone: vTone }),
      });
      setVideoVariants((await res.json()).variants || []);
    } catch {
      setVideoVariants([{ variant: "A", video_type: vType, script: { hook_text: `${vProduct} 써봤는데 진짜 대박!`, scenes: [{ type: "hook", duration_sec: 3, description: "주의를 끄는 오프닝" }, { type: "feature_1", duration_sec: 5, description: "핵심 기능 시연" }, { type: "cta", duration_sec: 3, description: "구매 유도" }], total_duration: vDuration, pacing: "fast" }, caption: { caption: `🔥 ${vProduct} 꿀팁!`, hashtags: ["#shorts", "#추천"] } }]);
    }
  };

  const generateImages = async () => {
    try {
      const res = await fetch("/api/v1/promotion/image/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_name: iProduct, keywords: iKeywords.split(",").map(s => s.trim()), platform: iPlatform, template: iTemplate, color_palette: iPalette, price: iPrice, usps: ["고품질", "빠른배송", "합리적 가격"] }),
      });
      setImageVariants((await res.json()).variants || []);
    } catch {
      setImageVariants([{ variant: "A", template: iTemplate, template_name: "제품 쇼케이스", slide_count: 7, slides: [{ slide_number: 1, slide_type: "cover", text_overlay: iProduct }, { slide_number: 2, slide_type: "feature_1", text_overlay: "핵심 기능" }, { slide_number: 3, slide_type: "cta", text_overlay: `${iPrice.toLocaleString()}원` }], caption: { caption: `${iProduct} 추천! #인스타그램`, hashtags: ["#추천"] } }]);
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 16 }}>홍보 콘텐츠 스튜디오</h2>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {([["analyze", "TOP100 분석"], ["video", "영상 생성"], ["image", "이미지 생성"]] as [SubTab, string][]).map(([k, label]) => (
          <button key={k} onClick={() => setSub(k)} style={{ background: sub === k ? "var(--accent)" : "var(--surface-2)", color: sub === k ? "#fff" : "var(--text-secondary)", fontSize: 13 }}>{label}</button>
        ))}
      </div>

      {sub === "analyze" && (
        <div>
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <select value={analysisPlatform} onChange={e => setAnalysisPlatform(e.target.value)}>
              <option value="youtube_shorts">YouTube Shorts</option>
              <option value="tiktok">TikTok</option>
              <option value="instagram_reels">Instagram Reels</option>
              <option value="instagram_post">Instagram Post</option>
              <option value="facebook_post">Facebook Post</option>
            </select>
            <button onClick={analyzeTop100}>TOP100 패턴 분석</button>
          </div>
          {analysisResult && (
            <div className="grid grid-2">
              <div className="card">
                <h2>영상 패턴</h2>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>평균 길이: <strong>{analysisResult.video_pattern.avg_duration_sec}초</strong></div>
                  <div>최적 길이: {analysisResult.video_pattern.optimal_duration?.[0]}-{analysisResult.video_pattern.optimal_duration?.[1]}초</div>
                  <div>훅 유형: <span className="badge badge-green">{analysisResult.video_pattern.top_hook_type}</span></div>
                  <div>훅 텍스트 사용률: {(analysisResult.video_pattern.hook_text_rate * 100).toFixed(0)}%</div>
                  <div>페이싱: {analysisResult.video_pattern.pacing}</div>
                  <div>트렌딩 음악: {(analysisResult.video_pattern.trending_music_rate * 100).toFixed(0)}%</div>
                </div>
              </div>
              <div className="card">
                <h2>이미지 패턴</h2>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>평균 이미지 수: {analysisResult.image_pattern.avg_image_count}장</div>
                  <div>텍스트 오버레이: {(analysisResult.image_pattern.text_overlay_rate * 100).toFixed(0)}%</div>
                  <div>컬러톤: <span className="badge badge-yellow">{analysisResult.image_pattern.top_color_tone}</span></div>
                  <div>캐러셀 최적 수: {analysisResult.image_pattern.carousel_optimal_count}장</div>
                </div>
              </div>
              <div className="card">
                <h2>캡션 패턴</h2>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>평균 길이: {analysisResult.caption_pattern.avg_length}자</div>
                  <div>해시태그 수: {analysisResult.caption_pattern.avg_hashtags}개</div>
                  <div>이모지 사용률: {(analysisResult.caption_pattern.emoji_rate * 100).toFixed(0)}%</div>
                  <div>톤: {analysisResult.caption_pattern.top_tone}</div>
                  <div>상위 해시태그: {analysisResult.caption_pattern.top_hashtags?.slice(0, 8).map((t: string) => `#${t}`).join(" ")}</div>
                </div>
              </div>
              <div className="card">
                <h2>인게이지먼트</h2>
                <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div>평균 참여율: <strong>{(analysisResult.engagement.avg_engagement_rate * 100).toFixed(1)}%</strong></div>
                  <div>평균 조회수: {analysisResult.engagement.avg_views?.toLocaleString()}</div>
                  <div>바이럴 기준: {analysisResult.engagement.viral_threshold?.toLocaleString()}회 이상</div>
                  <div>최적 시간: {analysisResult.engagement.best_post_times?.join(", ")}</div>
                  <div>최적 요일: {analysisResult.engagement.best_post_days?.join(", ")}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {sub === "video" && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>제품명</span><input value={vProduct} onChange={e => setVProduct(e.target.value)} placeholder="무선 블루투스 이어폰" /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>키워드</span><input value={vKeywords} onChange={e => setVKeywords(e.target.value)} placeholder="블루투스, 노이즈캔슬링" /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
              <select value={vPlatform} onChange={e => setVPlatform(e.target.value)}>
                <option value="youtube_shorts">YouTube Shorts</option>
                <option value="tiktok">TikTok</option>
                <option value="instagram_reels">Instagram Reels</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>영상 타입</span>
              <select value={vType} onChange={e => setVType(e.target.value)}>
                <option value="product_review">제품 리뷰</option>
                <option value="tutorial">튜토리얼</option>
                <option value="lifestyle">라이프스타일</option>
                <option value="ugc_style">UGC 스타일</option>
              </select>
            </label>
          </div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>목표 길이 (초)</span><input type="number" value={vDuration} onChange={e => setVDuration(+e.target.value)} /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>훅 유형</span>
              <select value={vHook} onChange={e => setVHook(e.target.value)}>
                <option value="benefit">혜택형</option>
                <option value="question">질문형</option>
                <option value="shock">충격형</option>
                <option value="story">스토리형</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>톤</span>
              <select value={vTone} onChange={e => setVTone(e.target.value)}>
                <option value="energetic">에너지틱</option>
                <option value="calm">차분한</option>
                <option value="professional">전문적</option>
                <option value="fun">재미있는</option>
              </select>
            </label>
          </div>
          <button onClick={generateVideos}>영상 스크립트 생성 (A/B/C)</button>
          {videoVariants.length > 0 && (
            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 16 }}>
              {videoVariants.map(v => (
                <div className="card" key={v.variant}>
                  <h2>변형 {v.variant} — {v.video_type}</h2>
                  <div style={{ marginBottom: 12 }}>
                    <span className="badge badge-green" style={{ marginRight: 8 }}>훅: {v.script?.hook_text}</span>
                    <span className="badge badge-yellow">{v.script?.total_duration}초</span>
                    <span className="badge badge-yellow" style={{ marginLeft: 8 }}>{v.script?.pacing}</span>
                  </div>
                  <table style={{ marginBottom: 12 }}>
                    <thead><tr><th>장면</th><th>시간</th><th>설명</th></tr></thead>
                    <tbody>
                      {v.script?.scenes?.map((s: any, i: number) => (
                        <tr key={i}><td><span className="badge badge-green">{s.type}</span></td><td>{s.duration_sec}초</td><td style={{ fontSize: 13 }}>{s.description}</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                    <strong>캡션:</strong> {v.caption?.caption?.slice(0, 100)}...
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {sub === "image" && (
        <div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>제품명</span><input value={iProduct} onChange={e => setIProduct(e.target.value)} placeholder="프리미엄 에어팟 케이스" /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>키워드</span><input value={iKeywords} onChange={e => setIKeywords(e.target.value)} placeholder="에어팟, 케이스, 악세서리" /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
              <select value={iPlatform} onChange={e => setIPlatform(e.target.value)}>
                <option value="instagram_post">Instagram Post</option>
                <option value="instagram_story">Instagram Story</option>
                <option value="facebook_post">Facebook Post</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>템플릿</span>
              <select value={iTemplate} onChange={e => setITemplate(e.target.value)}>
                <option value="product_showcase">제품 쇼케이스</option>
                <option value="before_after">비포/애프터</option>
                <option value="tips_listicle">팁 리스트</option>
                <option value="testimonial">고객 후기</option>
              </select>
            </label>
          </div>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>컬러 팔레트</span>
              <select value={iPalette} onChange={e => setIPalette(e.target.value)}>
                <option value="warm">웜톤</option>
                <option value="cool">쿨톤</option>
                <option value="minimal">미니멀</option>
                <option value="vibrant">비비드</option>
                <option value="natural">내추럴</option>
                <option value="luxury">럭셔리</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}><span style={{ color: "var(--text-secondary)" }}>판매가</span><input type="number" value={iPrice} onChange={e => setIPrice(+e.target.value)} /></label>
          </div>
          <button onClick={generateImages}>이미지 콘텐츠 생성 (A/B/C)</button>
          {imageVariants.length > 0 && (
            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 16 }}>
              {imageVariants.map(v => (
                <div className="card" key={v.variant}>
                  <h2>변형 {v.variant} — {v.template_name} ({v.slide_count}장)</h2>
                  <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8 }}>
                    {v.slides?.map((s: any) => (
                      <div key={s.slide_number} style={{ minWidth: 120, background: "var(--surface-2)", borderRadius: 8, padding: 12, textAlign: "center", fontSize: 11 }}>
                        <div style={{ color: "var(--text-secondary)", marginBottom: 4 }}>#{s.slide_number}</div>
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>{s.slide_type}</div>
                        <div style={{ color: "var(--text-secondary)", fontSize: 10 }}>{s.text_overlay?.slice(0, 30)}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 8 }}>
                    <strong>캡션:</strong> {v.caption?.caption?.slice(0, 120)}...
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
