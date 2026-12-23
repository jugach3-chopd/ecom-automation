"use client";

import { useState } from "react";

export default function ProductSearch() {
  const [keyword, setKeyword] = useState("");
  const [platform, setPlatform] = useState("smartstore");
  const [region, setRegion] = useState("kr");
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!keyword.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/market/search?keyword=${encodeURIComponent(keyword)}&platform=${platform}&region=${region}`);
      const data = await res.json();
      setProducts(data.products || []);
    } catch {
      setProducts([]);
    }
    setLoading(false);
  };

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 16 }}>제품 검색 (실시간 크롤링)</h2>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <input
          placeholder="검색 키워드 입력..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
          style={{ flex: 1 }}
        />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
          <option value="smartstore">스마트스토어</option>
          <option value="coupang">쿠팡</option>
          <option value="amazon">Amazon</option>
        </select>
        <select value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="kr">한국</option>
          <option value="us">미국</option>
          <option value="jp">일본</option>
          <option value="de">독일</option>
        </select>
        <button onClick={search} disabled={loading}>
          {loading ? "검색 중..." : "검색"}
        </button>
      </div>

      {products.length > 0 && (
        <div className="card" style={{ overflow: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>상품명</th>
                <th style={{ textAlign: "right" }}>가격</th>
                <th style={{ textAlign: "right" }}>리뷰 수</th>
                <th>셀러</th>
                <th>플랫폼</th>
              </tr>
            </thead>
            <tbody>
              {products.slice(0, 50).map((p, i) => (
                <tr key={i}>
                  <td style={{ color: "var(--text-secondary)" }}>{i + 1}</td>
                  <td style={{ maxWidth: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</td>
                  <td style={{ textAlign: "right" }}>{(p.price || 0).toLocaleString()}</td>
                  <td style={{ textAlign: "right" }}>{(p.review_count || 0).toLocaleString()}</td>
                  <td>{p.seller_name || "-"}</td>
                  <td><span className="badge badge-green">{p.platform}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
