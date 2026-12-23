"use client";

const SCHEDULES = [
  { id: "kr_ranking_6h", desc: "국내 카테고리 TOP100 랭킹", cron: "매 6시간", region: "한국", platform: "스마트스토어", ip: "국내 IP" },
  { id: "kr_coupang_6h", desc: "쿠팡 카테고리 TOP100 랭킹", cron: "매 6시간", region: "한국", platform: "쿠팡", ip: "국내 IP" },
  { id: "us_ranking_6h", desc: "미국 Amazon TOP100", cron: "매 6시간", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP" },
  { id: "jp_ranking_6h", desc: "일본 Amazon TOP100", cron: "매 6시간", region: "일본", platform: "Amazon", ip: "일본 레지덴셜 IP" },
  { id: "kr_daily", desc: "국내 베스트셀러 + 신규상품", cron: "매일 02:00", region: "한국", platform: "스마트스토어", ip: "국내 IP" },
  { id: "us_daily", desc: "미국 베스트셀러", cron: "매일 10:00", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP" },
  { id: "jp_daily", desc: "일본 베스트셀러", cron: "매일 01:00", region: "일본", platform: "Amazon", ip: "일본 레지덴셜 IP" },
  { id: "cn_daily", desc: "중국 1688 인기상품", cron: "매일 03:00", region: "중국", platform: "1688", ip: "중국 레지덴셜 IP" },
  { id: "kr_competitor", desc: "국내 경쟁사 상세페이지", cron: "주 2회 (월,목)", region: "한국", platform: "스마트스토어", ip: "국내 IP" },
  { id: "us_competitor", desc: "미국 경쟁사 상세페이지", cron: "주 2회 (화,금)", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP" },
  { id: "kr_keyword", desc: "국내 키워드 광고현황", cron: "주 1회 (월)", region: "한국", platform: "스마트스토어", ip: "국내 IP" },
  { id: "us_keyword", desc: "미국 키워드 광고현황", cron: "주 1회 (화)", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP" },
  { id: "kr_seller_map", desc: "국내 셀러 전체 맵", cron: "월 1회", region: "한국", platform: "스마트스토어", ip: "국내 IP" },
  { id: "us_seller_map", desc: "미국 셀러 전체 맵", cron: "월 1회", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP" },
];

const regionColor: Record<string, string> = {
  "한국": "badge-green",
  "미국": "badge-yellow",
  "일본": "badge-red",
  "중국": "badge-yellow",
};

export default function CrawlSchedule() {
  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 16 }}>주기적 데이터 수집 스케줄</h2>
      <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 16 }}>
        해외 사이트는 해당 국가의 레지덴셜 IP로 크롤링하여 현지 소비자와 동일한 데이터를 수집합니다.
      </p>
      <div className="card" style={{ overflow: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>수집 작업</th>
              <th>주기</th>
              <th>지역</th>
              <th>플랫폼</th>
              <th>IP 설정</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {SCHEDULES.map((s) => (
              <tr key={s.id}>
                <td>{s.desc}</td>
                <td>{s.cron}</td>
                <td><span className={`badge ${regionColor[s.region] || "badge-green"}`}>{s.region}</span></td>
                <td>{s.platform}</td>
                <td style={{ fontSize: 12 }}>{s.ip}</td>
                <td><span className="badge badge-green">활성</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
