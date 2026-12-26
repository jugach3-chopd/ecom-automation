"use client";

import { useState } from "react";
import DemoNotice from "@/components/DemoNotice";

const SCHEDULES = [
  { id: "kr_ranking_6h", desc: "국내 카테고리 TOP100 랭킹", cron: "매 6시간", region: "한국", platform: "스마트스토어", ip: "국내 IP", status: "active", lastRun: "2시간 전", nextRun: "4시간 후", items: 1200, success: 98.5 },
  { id: "kr_coupang_6h", desc: "쿠팡 카테고리 TOP100 랭킹", cron: "매 6시간", region: "한국", platform: "쿠팡", ip: "국내 IP", status: "active", lastRun: "3시간 전", nextRun: "3시간 후", items: 850, success: 97.2 },
  { id: "us_ranking_6h", desc: "미국 Amazon TOP100", cron: "매 6시간", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP", status: "active", lastRun: "1시간 전", nextRun: "5시간 후", items: 2400, success: 95.8 },
  { id: "jp_ranking_6h", desc: "일본 Amazon TOP100", cron: "매 6시간", region: "일본", platform: "Amazon", ip: "일본 레지덴셜 IP", status: "active", lastRun: "2시간 전", nextRun: "4시간 후", items: 1800, success: 96.1 },
  { id: "kr_daily", desc: "국내 베스트셀러 + 신규상품", cron: "매일 02:00", region: "한국", platform: "스마트스토어", ip: "국내 IP", status: "active", lastRun: "어제 02:00", nextRun: "내일 02:00", items: 500, success: 99.0 },
  { id: "us_daily", desc: "미국 베스트셀러", cron: "매일 10:00", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP", status: "active", lastRun: "오늘 10:00", nextRun: "내일 10:00", items: 300, success: 94.5 },
  { id: "jp_daily", desc: "일본 베스트셀러", cron: "매일 01:00", region: "일본", platform: "Amazon", ip: "일본 레지덴셜 IP", status: "active", lastRun: "오늘 01:00", nextRun: "내일 01:00", items: 280, success: 95.0 },
  { id: "cn_daily", desc: "중국 1688 인기상품", cron: "매일 03:00", region: "중국", platform: "1688", ip: "중국 레지덴셜 IP", status: "paused", lastRun: "3일 전", nextRun: "—", items: 0, success: 0 },
  { id: "kr_competitor", desc: "국내 경쟁사 상세페이지", cron: "주 2회 (월,목)", region: "한국", platform: "스마트스토어", ip: "국내 IP", status: "active", lastRun: "월요일", nextRun: "목요일", items: 150, success: 100 },
  { id: "us_competitor", desc: "미국 경쟁사 상세페이지", cron: "주 2회 (화,금)", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP", status: "active", lastRun: "화요일", nextRun: "금요일", items: 120, success: 93.2 },
  { id: "kr_keyword", desc: "국내 키워드 광고현황", cron: "주 1회 (월)", region: "한국", platform: "스마트스토어", ip: "국내 IP", status: "active", lastRun: "월요일", nextRun: "다음 월요일", items: 80, success: 100 },
  { id: "us_keyword", desc: "미국 키워드 광고현황", cron: "주 1회 (화)", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP", status: "active", lastRun: "화요일", nextRun: "다음 화요일", items: 60, success: 97.0 },
  { id: "kr_seller_map", desc: "국내 셀러 전체 맵", cron: "월 1회", region: "한국", platform: "스마트스토어", ip: "국내 IP", status: "active", lastRun: "12/01", nextRun: "01/01", items: 5000, success: 92.0 },
  { id: "us_seller_map", desc: "미국 셀러 전체 맵", cron: "월 1회", region: "미국", platform: "Amazon", ip: "미국 레지덴셜 IP", status: "active", lastRun: "12/01", nextRun: "01/01", items: 8000, success: 89.5 },
];

const LOGS = [
  { time: "14:32", task: "미국 Amazon TOP100", status: "success", items: 2400, duration: "3분 42초" },
  { time: "14:00", task: "국내 카테고리 TOP100 랭킹", status: "success", items: 1200, duration: "1분 55초" },
  { time: "12:15", task: "일본 Amazon TOP100", status: "success", items: 1800, duration: "4분 10초" },
  { time: "10:00", task: "미국 베스트셀러", status: "success", items: 300, duration: "2분 30초" },
  { time: "08:00", task: "국내 카테고리 TOP100 랭킹", status: "success", items: 1200, duration: "2분 01초" },
  { time: "06:00", task: "쿠팡 카테고리 TOP100 랭킹", status: "partial", items: 820, duration: "5분 12초" },
  { time: "02:00", task: "국내 베스트셀러 + 신규상품", status: "success", items: 500, duration: "1분 48초" },
  { time: "01:00", task: "일본 베스트셀러", status: "success", items: 280, duration: "3분 05초" },
  { time: "어제 22:00", task: "미국 Amazon TOP100", status: "failed", items: 0, duration: "0초" },
  { time: "어제 20:00", task: "국내 카테고리 TOP100 랭킹", status: "success", items: 1200, duration: "1분 50초" },
];

const PROXIES = [
  { region: "한국", type: "데이터센터", count: 10, provider: "KT/SKT IDC", latency: "5ms", status: "active", uptime: 99.9 },
  { region: "미국", type: "레지덴셜", count: 50, provider: "Bright Data", latency: "120ms", status: "active", uptime: 98.5 },
  { region: "일본", type: "레지덴셜", count: 30, provider: "Bright Data", latency: "85ms", status: "active", uptime: 97.8 },
  { region: "중국", type: "레지덴셜", count: 20, provider: "922 Proxy", latency: "150ms", status: "paused", uptime: 0 },
];

const regionColor: Record<string, string> = { "한국": "badge-green", "미국": "badge-yellow", "일본": "badge-red", "중국": "badge-yellow" };

export default function CrawlSchedule() {
  const [activeSection, setActiveSection] = useState("schedule");

  const sections = [
    { key: "schedule", label: "스케줄 현황" },
    { key: "logs", label: "수집 로그" },
    { key: "proxy", label: "IP/프록시 설정" },
    { key: "stats", label: "수집 통계" },
  ];

  const activeCount = SCHEDULES.filter(s => s.status === "active").length;
  const totalItems = SCHEDULES.reduce((s, t) => s + t.items, 0);
  const avgSuccess = SCHEDULES.filter(s => s.status === "active").reduce((s, t) => s + t.success, 0) / activeCount;

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Data Collection</div>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700, letterSpacing: "-0.03em" }}>데이터 수집 스케줄</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 0 }}>
          해외 사이트를 해당 국가의 IP로 주기적으로 수집하는 계획을 보여줍니다.
        </p>
      </div>
      <DemoNotice>
        수집 계획을 보여주는 화면입니다. 아직 실제 수집은 실행되지 않으며, 수집량·성공률·로그·프록시 수는 모두 예시입니다.
      </DemoNotice>

      {/* KPI summary */}
      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <div className="card">
          <h2>활성 작업</h2>
          <div className="value">{activeCount}개</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>전체 {SCHEDULES.length}개 중</div>
        </div>
        <div className="card">
          <h2>최근 수집량</h2>
          <div className="value">{totalItems.toLocaleString()}</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>최근 주기 기준</div>
        </div>
        <div className="card">
          <h2>평균 성공률</h2>
          <div className="value" style={{ color: avgSuccess >= 95 ? "var(--green)" : "var(--yellow)" }}>{avgSuccess.toFixed(1)}%</div>
        </div>
        <div className="card">
          <h2>프록시 풀</h2>
          <div className="value">{PROXIES.reduce((s, p) => s + (p.status === "active" ? p.count : 0), 0)}개</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{PROXIES.filter(p => p.status === "active").length}개 지역 활성</div>
        </div>
      </div>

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

      {/* === SCHEDULE === */}
      {activeSection === "schedule" && (
        <div className="card" style={{ overflow: "auto" }}>
          <table>
            <thead>
              <tr><th>수집 작업</th><th>주기</th><th>지역</th><th>플랫폼</th><th>IP 설정</th><th style={{ textAlign: "right" }}>마지막 실행</th><th style={{ textAlign: "right" }}>다음 실행</th><th style={{ textAlign: "right" }}>수집량</th><th style={{ textAlign: "right" }}>성공률</th><th>상태</th></tr>
            </thead>
            <tbody>
              {SCHEDULES.map((s) => (
                <tr key={s.id} style={{ opacity: s.status === "paused" ? 0.5 : 1 }}>
                  <td><strong>{s.desc}</strong></td>
                  <td style={{ fontSize: 12, whiteSpace: "nowrap" }}>{s.cron}</td>
                  <td><span className={`badge ${regionColor[s.region] || "badge-green"}`}>{s.region}</span></td>
                  <td>{s.platform}</td>
                  <td style={{ fontSize: 11 }}>{s.ip}</td>
                  <td style={{ textAlign: "right", fontSize: 12 }}>{s.lastRun}</td>
                  <td style={{ textAlign: "right", fontSize: 12 }}>{s.nextRun}</td>
                  <td style={{ textAlign: "right" }}>{s.items > 0 ? s.items.toLocaleString() : "—"}</td>
                  <td style={{ textAlign: "right" }}>
                    {s.success > 0 ? <span style={{ color: s.success >= 95 ? "var(--green)" : "var(--yellow)" }}>{s.success}%</span> : "—"}
                  </td>
                  <td><span className={`badge ${s.status === "active" ? "badge-green" : "badge-red"}`}>{s.status === "active" ? "활성" : "중지"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* === LOGS === */}
      {activeSection === "logs" && (
        <div className="card">
          <h2>오늘 수집 로그</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {LOGS.map((log, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: 12, padding: "8px 12px",
                background: "var(--surface-2)", borderRadius: 8,
                borderLeft: `3px solid ${log.status === "success" ? "var(--green)" : log.status === "partial" ? "var(--yellow)" : "var(--red)"}`,
              }}>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", minWidth: 70, fontFamily: "monospace" }}>{log.time}</div>
                <div style={{ flex: 1 }}>
                  <strong style={{ fontSize: 13 }}>{log.task}</strong>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{log.duration}</div>
                <div style={{ fontSize: 12, minWidth: 60, textAlign: "right" }}>
                  {log.items > 0 ? `${log.items.toLocaleString()}건` : "—"}
                </div>
                <span className={`badge ${log.status === "success" ? "badge-green" : log.status === "partial" ? "badge-yellow" : "badge-red"}`}>
                  {log.status === "success" ? "성공" : log.status === "partial" ? "일부" : "실패"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === PROXY === */}
      {activeSection === "proxy" && (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <h2>프록시 풀 현황</h2>
            <table>
              <thead>
                <tr><th>지역</th><th>유형</th><th style={{ textAlign: "right" }}>IP 수</th><th>제공사</th><th style={{ textAlign: "right" }}>평균 지연</th><th style={{ textAlign: "right" }}>가동률</th><th>상태</th></tr>
              </thead>
              <tbody>
                {PROXIES.map((p) => (
                  <tr key={p.region} style={{ opacity: p.status === "paused" ? 0.5 : 1 }}>
                    <td><span className={`badge ${regionColor[p.region] || "badge-green"}`}>{p.region}</span></td>
                    <td>{p.type}</td>
                    <td style={{ textAlign: "right" }}><strong>{p.count}개</strong></td>
                    <td>{p.provider}</td>
                    <td style={{ textAlign: "right" }}>{p.latency}</td>
                    <td style={{ textAlign: "right" }}>
                      {p.uptime > 0 ? <span style={{ color: p.uptime >= 98 ? "var(--green)" : "var(--yellow)" }}>{p.uptime}%</span> : "—"}
                    </td>
                    <td><span className={`badge ${p.status === "active" ? "badge-green" : "badge-red"}`}>{p.status === "active" ? "활성" : "중지"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h2>IP 로테이션 정책</h2>
            <div className="grid grid-2">
              {[
                { label: "로테이션 방식", value: "요청 단위 자동 로테이션" },
                { label: "재시도 정책", value: "최대 3회 (다른 IP로 전환)" },
                { label: "차단 감지", value: "CAPTCHA / 403 응답 자동 감지" },
                { label: "차단 시 조치", value: "해당 IP 10분 쿨다운" },
                { label: "요청 간격", value: "2~5초 랜덤 딜레이" },
                { label: "User-Agent", value: "브라우저별 랜덤 로테이션" },
              ].map((item) => (
                <div key={item.label} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", background: "var(--surface-2)", borderRadius: 6 }}>
                  <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{item.label}</span>
                  <strong style={{ fontSize: 13 }}>{item.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* === STATS === */}
      {activeSection === "stats" && (
        <>
          {/* By region */}
          <div className="grid grid-2" style={{ marginBottom: 16 }}>
            <div className="card">
              <h2>지역별 수집 현황</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {["한국", "미국", "일본", "중국"].map((region) => {
                  const tasks = SCHEDULES.filter(s => s.region === region);
                  const active = tasks.filter(s => s.status === "active").length;
                  const items = tasks.reduce((s, t) => s + t.items, 0);
                  const avg = tasks.filter(t => t.success > 0);
                  const avgRate = avg.length > 0 ? avg.reduce((s, t) => s + t.success, 0) / avg.length : 0;
                  return (
                    <div key={region}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                        <span><span className={`badge ${regionColor[region]}`}>{region}</span> {active}/{tasks.length}개 활성</span>
                        <span><strong>{items.toLocaleString()}</strong>건</span>
                      </div>
                      <div style={{ height: 8, background: "var(--border)", borderRadius: 4 }}>
                        <div style={{ height: "100%", width: `${Math.min(avgRate, 100)}%`, background: avgRate >= 95 ? "var(--green)" : "var(--yellow)", borderRadius: 4 }} />
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-secondary)", textAlign: "right", marginTop: 2 }}>성공률 {avgRate.toFixed(1)}%</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card">
              <h2>플랫폼별 수집 현황</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {["스마트스토어", "쿠팡", "Amazon", "1688"].map((platform) => {
                  const tasks = SCHEDULES.filter(s => s.platform === platform);
                  const active = tasks.filter(s => s.status === "active").length;
                  const items = tasks.reduce((s, t) => s + t.items, 0);
                  return (
                    <div key={platform} style={{ display: "flex", justifyContent: "space-between", padding: "10px 12px", background: "var(--surface-2)", borderRadius: 8 }}>
                      <div>
                        <strong style={{ fontSize: 14 }}>{platform}</strong>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{active}개 작업 활성</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 18, fontWeight: 700 }}>{items.toLocaleString()}</div>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>최근 수집</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Daily timeline */}
          <div className="card">
            <h2>일일 수집 타임라인</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {[
                { time: "01:00", tasks: ["일본 베스트셀러"] },
                { time: "02:00", tasks: ["국내 베스트셀러 + 신규상품"] },
                { time: "03:00", tasks: ["중국 1688 인기상품"] },
                { time: "06:00", tasks: ["국내 TOP100", "쿠팡 TOP100", "미국 TOP100", "일본 TOP100"] },
                { time: "10:00", tasks: ["미국 베스트셀러"] },
                { time: "12:00", tasks: ["국내 TOP100", "쿠팡 TOP100", "미국 TOP100", "일본 TOP100"] },
                { time: "18:00", tasks: ["국내 TOP100", "쿠팡 TOP100", "미국 TOP100", "일본 TOP100"] },
                { time: "00:00", tasks: ["국내 TOP100", "쿠팡 TOP100", "미국 TOP100", "일본 TOP100"] },
              ].map((slot) => (
                <div key={slot.time} style={{ display: "flex", gap: 12, alignItems: "center", padding: "6px 12px", background: "var(--surface-2)", borderRadius: 6 }}>
                  <div style={{ fontSize: 13, fontFamily: "monospace", fontWeight: 700, minWidth: 50, color: "var(--accent)" }}>{slot.time}</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {slot.tasks.map((t, i) => (
                      <span key={i} style={{ fontSize: 11, padding: "2px 8px", background: "var(--border)", borderRadius: 10 }}>{t}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
