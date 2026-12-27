import { useState } from "react";

const muted = { color: "var(--text-secondary)" };

/** Says why the writing may be plain, and what would make it better. */
export function AiNotice({ ai }: { ai: any }) {
  if (!ai || ai.provider !== "pollinations") return null;
  return (
    <p role="status" style={{ margin: "12px 0 0", padding: "10px 14px", fontSize: 13, lineHeight: 1.7, background: "var(--surface-2)", borderRadius: 8 }}>
      지금은 제품군별 판매 자료에 입력한 장점을 합쳐 씁니다. 키 없이 쓰는 무료 AI는 문장이 어색하고 없는 기능을 지어내서 문구에는 쓰지 않습니다.{" "}
      {ai.key_error === 402 ? "저장된 AI 키는 결제용 프로젝트의 잔액이 없어 거절됐습니다. 무료 등급 프로젝트에서 만든 키로 바꿔 주세요. "
        : ai.key_error ? "저장된 AI 키가 거절됐습니다. 키를 빠짐없이 복사했는지 확인해 주세요. " : ""}
      Google AI Studio에서 무료 Gemini 키를 받아 backend 폴더의 .env 파일에 GEMINI_API_KEY=키 형태로 넣고 서버를 다시 켜면 더 좋은 AI가 씁니다.
    </p>
  );
}

export default function StrategyPanel({ strategy, busy, answered, onAnswer }: {
  strategy: any; busy: boolean; answered: string; onAnswer: (lines: string) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const { plan, searches } = strategy;
  const questions = plan.questions.filter((q: any) => !answered.split("\n").some((line) => line.split(/[:：]/)[0].trim() === q.label));
  const lines = questions.filter((q: any) => answers[q.label]?.trim())
    .map((q: any) => `${q.label}: ${answers[q.label].trim().replace(/\s+/g, " ")}`).join("\n");

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <h2>모든 콘텐츠가 전하는 한 문장</h2>
        <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.4, margin: "4px 0 8px" }}>{plan.message}</div>
        <p style={{ fontSize: 13, margin: 0, ...muted }}>{plan.reason}</p>
        <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, margin: "20px 0 0", fontSize: 14 }}>
          {[["살 사람", plan.target.who], ["필요한 순간", plan.target.moment], ["바라는 결과", plan.target.want]].map(([label, text]) => (
            <div key={label}><dt style={{ fontSize: 12, ...muted }}>{label}</dt><dd style={{ margin: "4px 0 0", lineHeight: 1.6 }}>{text}</dd></div>
          ))}
        </dl>
      </div>

      {questions.length > 0 && (
        <div className="card" style={{ border: "1px solid var(--accent)" }}>
          <h2>답하면 더 잘 팔리는 질문 {questions.length}가지</h2>
          <p style={{ fontSize: 13, margin: "0 0 14px", lineHeight: 1.6, ...muted }}>
            구매자가 사기 직전에 확인하는 내용입니다. 아는 것만 답해 주세요. 답은 상품 정보에 들어가고 문구를 다시 만듭니다.
          </p>
          <div style={{ display: "grid", gap: 14 }}>
            {questions.map((q: any) => (
              <label key={q.label} style={{ display: "grid", gap: 4, fontSize: 14 }}>
                <strong>{q.ask}</strong>
                <span style={{ fontSize: 12, ...muted }}>{q.why}</span>
                <input aria-label={q.label} value={answers[q.label] || ""} onChange={(e) => setAnswers({ ...answers, [q.label]: e.target.value })} style={{ fontSize: 14, padding: "9px 12px" }} />
              </label>
            ))}
          </div>
          <button type="button" disabled={!lines || busy} onClick={() => onAnswer(lines)} style={{ marginTop: 14, padding: "10px 20px", fontSize: 14 }}>
            {busy ? "만드는 중..." : "답을 넣고 다시 만들기"}
          </button>
        </div>
      )}

      <div className="grid grid-2">
        <div className="card">
          <h2>고객의 불편과 우리의 답</h2>
          {plan.pains.map((p: any) => (
            <div key={p.pain} style={{ padding: "12px 0", borderTop: "1px solid var(--border)", fontSize: 14, lineHeight: 1.6 }}>
              <strong>{p.pain}</strong>
              {p.answer && <div style={muted}>→ {p.answer}</div>}
              {p.search && <div style={{ fontSize: 12, marginTop: 4, color: "var(--green)" }}>실제 검색어: {p.search}</div>}
            </div>
          ))}
        </div>
        <div className="card">
          <h2>사기 직전에 망설이는 이유</h2>
          {plan.worries.map((w: any) => (
            <div key={w.worry} style={{ padding: "12px 0", borderTop: "1px solid var(--border)", fontSize: 14, lineHeight: 1.6 }}>
              <strong>{w.worry}</strong><div style={muted}>→ {w.answer}</div>
            </div>
          ))}
        </div>
        <div className="card">
          <h2>시험해 볼 광고 방향 3가지</h2>
          {plan.angles.map((a: any) => (
            <div key={a.name} style={{ padding: "12px 0", borderTop: "1px solid var(--border)", fontSize: 14, lineHeight: 1.6 }}>
              <span style={{ fontSize: 12, ...muted }}>{a.name}</span>
              <div><strong>&ldquo;{a.hook}&rdquo;</strong></div><div style={muted}>{a.story}</div>
            </div>
          ))}
        </div>
        <div className="card">
          <h2>사람들이 실제로 검색하는 말</h2>
          {searches.length === 0 && <p style={{ fontSize: 13, ...muted }}>검색어를 가져오지 못했습니다. 인터넷 연결을 확인하고 다시 생성해 보세요.</p>}
          <p style={{ fontSize: 12, margin: "0 0 10px", ...muted }}>네이버와 구글 자동완성에서 모았습니다. 검색량 순서는 아닙니다. 진한 것은 살 마음이 있는 검색어입니다.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {[...plan.keywords, ...searches.filter((s: string) => !plan.keywords.includes(s))].slice(0, 40).map((s: string) => (
              <span key={s} style={{
                fontSize: 12, padding: "4px 10px", borderRadius: 14, border: "1px solid var(--border)",
                ...(plan.keywords.includes(s) ? { fontWeight: 700, background: "var(--surface-2)" } : muted),
              }}>{s}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
