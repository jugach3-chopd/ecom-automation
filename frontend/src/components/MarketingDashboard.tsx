"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { load, save } from "@/lib/browserStore";
import { resultFor } from "@/lib/contentResult";

const STATE_KEY = "marketing-current-v1";
const muted = { color: "var(--text-secondary)" };
const won = (n: number) => `${Math.round(n).toLocaleString()}원`;
const digits = (text: string) => Number(text.replace(/\D/g, "")) || 0;

async function post(path: string, body: unknown) {
  const res = await fetch(`/api/v1${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

type Form = { product: string; price: string; cost: string; fee: string; budget: string };
type Row = { name: string; views: string; clicks: string; orders: string; spend: string };
type Saved = { form: Form; result: any; rows: Row[]; section: string; keyword?: string };

const BLANK_FORM: Form = { product: "", price: "", cost: "", fee: "6", budget: "1000000" };
const BLANK_ROW: Row = { name: "", views: "", clicks: "", orders: "", spend: "" };

function CopyButton({ text, label = "복사" }: { text: string; label?: string }) {
  const [note, setNote] = useState("");
  return (
    <button type="button" style={{ fontSize: 12, padding: "4px 12px", flexShrink: 0 }} onClick={async () => {
      await navigator.clipboard.writeText(text).then(() => setNote("복사됨"), () => setNote("복사 실패"));
      setTimeout(() => setNote(""), 1500);
    }}>{note || label}</button>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return (
    <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
      <span style={muted}>{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ padding: "10px 14px", width: "100%", boxSizing: "border-box" }} />
    </label>
  );
}

function Lines({ title, limit, items }: { title: string; limit: number; items: string[] }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      {items.map((text) => (
        <div key={text} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderTop: "1px solid var(--border)", fontSize: 15 }}>
          <span style={{ flex: 1 }}>{text}</span>
          <span style={{ fontSize: 12, ...muted }}>{text.length}/{limit}자</span>
          <CopyButton text={text} />
        </div>
      ))}
    </div>
  );
}

/** What to do with one ad, from its own numbers. */
function verdict(row: Row, margin: number): { text: string; color: string } {
  const [views, clicks, orders, spend] = [row.views, row.clicks, row.orders, row.spend].map(digits);
  if (!clicks) return views >= 1000 ? { text: "1,000번 보여도 클릭이 없습니다. 첫 화면과 첫 문장을 바꾸세요.", color: "var(--red)" } : { text: "숫자를 넣으면 판단해 드립니다.", color: "var(--text-secondary)" };
  if (clicks < 100) return { text: `아직 판단하기 이릅니다. 클릭 ${100 - clicks}번을 더 모으세요.`, color: "var(--yellow)" };
  if (!orders) return { text: "클릭은 오는데 사지 않습니다. 광고보다 상세페이지 첫 화면, 가격, 후기를 먼저 고치세요.", color: "var(--red)" };
  if (margin <= 0) return { text: "판매가와 원가를 넣으면 남는지 계산해 드립니다.", color: "var(--text-secondary)" };
  const left = margin * orders - spend;
  return left > 0
    ? { text: `광고비를 빼고 ${won(left)} 남았습니다. 하루 예산을 20%씩 올려 보세요.`, color: "var(--green)" }
    : { text: `광고비를 빼면 ${won(-left)} 손해입니다. 클릭 비용을 낮추거나 끄세요.`, color: "var(--red)" };
}

export default function MarketingDashboard({ sharedKeyword }: { sharedKeyword?: string }) {
  const [form, setForm] = useState(BLANK_FORM);
  const [result, setResult] = useState<any>(null);
  const [rows, setRows] = useState<Row[]>([BLANK_ROW]);
  const [section, setSection] = useState("ads");
  const [restored, setRestored] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const keyword = useRef<string | undefined>(undefined);
  const set = (changes: Partial<Form>) => setForm((old) => ({ ...old, ...changes }));

  useEffect(() => {
    let cancelled = false;
    load<Saved>(STATE_KEY).then((saved) => {
      if (cancelled) return;
      if (saved) {
        setForm(saved.form); setResult(saved.result); setRows(saved.rows); setSection(saved.section);
        keyword.current = saved.keyword;
      }
      setRestored(true);
    }, () => { if (!cancelled) { setSaveFailed(true); setRestored(true); } });
    return () => { cancelled = true; };
  }, []);

  // Only a keyword newly sent from another tab replaces the product. The old one's price and cost go with it.
  useEffect(() => {
    if (!restored || !sharedKeyword || sharedKeyword === keyword.current) return;
    keyword.current = sharedKeyword;
    setForm((old) => (old.product === sharedKeyword ? old : { ...old, product: sharedKeyword, price: "", cost: "" }));
  }, [restored, sharedKeyword]);

  useEffect(() => {
    if (!restored) return;
    save(STATE_KEY, { form, result, rows, section, keyword: sharedKeyword }).catch(() => setSaveFailed(true));
  }, [restored, form, result, rows, section, sharedKeyword]);

  const run = async () => {
    const name = form.product.trim();
    if (!name || stage || !restored) return;
    setError("");
    setStage("판매 전략을 확인하고 있습니다.");
    try {
      const content = await resultFor(name);
      const price = digits(form.price) || content?.info.price || 0;
      if (price && !digits(form.price)) set({ price: String(price) });
      const facts = { product_name: name, usps: content?.info.usps || [], specs: content?.info.specs || {}, price };
      const strategy = content?.strategy || await post("/content/strategy", facts);
      const body = { ...facts, plan: strategy.plan, unit_cost: digits(form.cost), fee_pct: Number(form.fee) || 0, budget_krw: digits(form.budget) };
      setStage("광고 문구와 4주 실행안을 쓰고 있습니다.");
      const playbook = await post("/marketing/playbook", body);
      setResult({ product: name, ...playbook });
      if (result?.product !== name) setRows([BLANK_ROW]);
      setStage("블로그 글을 쓰고 있습니다. 다른 결과는 먼저 볼 수 있습니다.");
      const blog = await post("/marketing/blog", body);
      setResult({ product: name, ...playbook, blog });
    } catch {
      setError("마케팅 자료를 만들지 못했습니다. 서버가 켜져 있는지 확인하고 다시 시도하세요.");
    }
    setStage("");
  };

  const money = result?.economics;
  const blogText = result?.blog ? [result.blog.title, ...result.blog.sections.map((s: any) => `${s.title}\n\n${s.body}`)].join("\n\n\n") : "";
  const tabs = { ads: "광고 문구", weeks: "4주 실행안", blog: "블로그 글", money: "손익 계산", check: "성과 점검" };
  const box = (label: string, value: string, note?: ReactNode) => (
    <div className="card"><h2>{label}</h2><div className="value">{value}</div>{note && <div style={{ fontSize: 12, lineHeight: 1.6, ...muted }}>{note}</div>}</div>
  );

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700 }}>마케팅</h2>
        <p style={{ fontSize: 13, margin: 0, ...muted }}>제품 콘텐츠의 판매 전략으로 바로 쓸 광고 문구, 블로그 글, 4주 실행안을 만들고 광고비를 얼마까지 써도 되는지 계산합니다.</p>
      </div>

      <form className="card" style={{ marginBottom: 20 }} onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, alignItems: "end" }}>
          <Field label="제품명" value={form.product} onChange={(product) => set({ product })} placeholder="예: 스테인리스 텀블러" />
          <Field label="판매가 (원)" value={form.price} onChange={(price) => set({ price })} placeholder="예: 24900" />
          <Field label="개당 원가+배송비 (원)" value={form.cost} onChange={(cost) => set({ cost })} placeholder="예: 9000" />
          <Field label="판매 수수료 (%)" value={form.fee} onChange={(fee) => set({ fee })} />
          <Field label="한 달 광고비 (원)" value={form.budget} onChange={(budget) => set({ budget })} />
          <button type="submit" disabled={!!stage || !restored || !form.product.trim()} style={{ padding: "11px 20px", fontSize: 15 }}>{stage ? "만드는 중..." : "마케팅 자료 만들기"}</button>
        </div>
        {stage && <p role="status" style={{ margin: "12px 0 0", fontSize: 13, ...muted }}>{stage}</p>}
        {error && <p role="alert" style={{ margin: "12px 0 0", fontSize: 13, color: "var(--red)" }}>{error}</p>}
        {saveFailed && <p role="alert" style={{ margin: "12px 0 0", fontSize: 13, color: "var(--red)" }}>브라우저에 저장하지 못했습니다. 새로고침하면 결과가 사라질 수 있습니다.</p>}
      </form>

      {result && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
            {Object.entries(tabs).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={section === key} onClick={() => setSection(key)} style={{
                padding: "8px 16px", fontSize: 13, borderRadius: 8, border: "1px solid var(--border)",
                background: section === key ? "var(--accent)" : "var(--surface-2)", color: section === key ? "#fff" : "var(--text-secondary)",
              }}>{label}</button>
            ))}
            <span style={{ fontSize: 13, marginLeft: "auto", ...muted }}>{result.product}</span>
          </div>

          {section === "ads" && (
            <div style={{ display: "grid", gap: 16 }}>
              <div className="grid grid-2">
                <Lines title="네이버 검색광고 제목" limit={15} items={result.ads.search_titles} />
                <Lines title="네이버 검색광고 설명" limit={45} items={result.ads.search_texts} />
              </div>
              <div className="grid grid-3">
                {result.ads.social.map((ad: any) => (
                  <div className="card" key={ad.angle}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <h2 style={{ margin: 0 }}>SNS 광고 · {ad.angle}</h2><CopyButton text={`${ad.text}\n\n${ad.headline}`} />
                    </div>
                    <p style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{ad.text}</p>
                    <p style={{ fontSize: 16, fontWeight: 700 }}>{ad.headline}</p>
                    <p style={{ fontSize: 12, margin: 0, ...muted }}>어울리는 이미지: {ad.image}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === "weeks" && (
            <div className="grid grid-2">
              {result.weeks.map((w: any) => (
                <div className="card" key={w.week}>
                  <h2>{w.week}주차 · {w.title}</h2>
                  <p style={{ fontSize: 14, margin: "0 0 10px" }}>{w.goal}</p>
                  <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.8 }}>{w.tasks.map((t: string) => <li key={t}>{t}</li>)}</ol>
                  <p style={{ fontSize: 13, lineHeight: 1.7, margin: "12px 0 0", ...muted }}>
                    광고비: {w.budget_krw ? won(w.budget_krw) : "쓰지 않기"}<br />다음 주로 넘어가는 기준: {w.done_when}
                  </p>
                </div>
              ))}
            </div>
          )}

          {section === "blog" && (result.blog ? (
            <div className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 12 }}>
                <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.4 }}>{result.blog.title}</div><CopyButton text={blogText} label="전체 복사" />
              </div>
              <p style={{ fontSize: 12, ...muted }}>{blogText.length.toLocaleString()}자 · 중간중간 직접 찍은 사진을 넣고, 겪은 이야기를 한두 문장 더하면 좋습니다.</p>
              <div style={{ maxWidth: 680 }}>
                {result.blog.sections.map((s: any) => (
                  <section key={s.title}>
                    <h3 style={{ fontSize: 17, margin: "28px 0 10px" }}>{s.title}</h3>
                    <p style={{ fontSize: 15, lineHeight: 1.9, whiteSpace: "pre-wrap", margin: 0 }}>{s.body}</p>
                  </section>
                ))}
              </div>
            </div>
          ) : <div className="card" style={{ fontSize: 14, ...muted }}>{stage || "블로그 글이 없습니다. 다시 만들어 주세요."}</div>)}

          {section === "money" && (!money ? (
            <div className="card" style={{ fontSize: 14 }}>판매가와 원가를 넣고 다시 만들면, 광고비를 얼마까지 써도 되는지 계산해 드립니다.</div>
          ) : (
            <div style={{ display: "grid", gap: 16 }}>
              {!money.has_cost && <p role="status" style={{ fontSize: 13, margin: 0, color: "var(--yellow)" }}>원가가 비어 있어 실제보다 많이 남는 것으로 나옵니다. 원가와 배송비를 꼭 넣어 주세요.</p>}
              {money.margin <= 0 ? (
                <div className="card" style={{ fontSize: 15, color: "var(--red)" }}>한 개 팔 때마다 {won(-money.margin)} 손해입니다. 광고하기 전에 가격이나 원가부터 조정해야 합니다.</div>
              ) : (
                <>
                  <div className="grid grid-3">
                    {box("한 개 팔면 남는 돈", won(money.margin), `판매가 ${won(money.price)} − 원가 ${won(money.unit_cost)} − 수수료 ${won(money.fee)}`)}
                    {box("광고비를 되찾는 주문 수", `${money.break_even_orders.toLocaleString()}건`, "한 달 광고비를 모두 썼을 때 손해가 나지 않는 주문 수")}
                    {box("손해가 아닌 광고 수익률", `${money.break_even_roas}%`, "광고 화면의 ROAS가 이 숫자를 넘어야 남습니다")}
                  </div>
                  <div className="card">
                    <h2>클릭 한 번에 낼 수 있는 최대 금액</h2>
                    <table><thead><tr><th>100명이 들어와서</th><th>최대 클릭 비용</th></tr></thead>
                      <tbody>{money.clicks.map((c: any) => <tr key={c.rate_pct}><td>{c.rate_pct}명이 살 때</td><td><strong>{won(c.max_cpc)}</strong></td></tr>)}</tbody></table>
                    <p style={{ fontSize: 12, margin: "12px 0 0", lineHeight: 1.6, ...muted }}>몇 명이 살지는 가정입니다. 광고를 시작하면 &quot;성과 점검&quot;에 실제 숫자를 넣어 확인하세요. 반품과 부가세는 빠져 있습니다.</p>
                  </div>
                </>
              )}
            </div>
          ))}

          {section === "check" && (
            <div className="card">
              <h2>내 광고, 계속할까요?</h2>
              <p style={{ fontSize: 13, margin: "0 0 14px", ...muted }}>광고 관리 화면에 나온 숫자를 옮겨 적으면 다음에 할 일을 알려 드립니다.</p>
              {rows.map((row, i) => {
                const change = (changes: Partial<Row>) => setRows(rows.map((old, j) => (j === i ? { ...old, ...changes } : old)));
                const result = verdict(row, money?.has_cost ? money.margin : 0);
                const [views, clicks, orders, spend] = [row.views, row.clicks, row.orders, row.spend].map(digits);
                return (
                  <div key={i} style={{ padding: "14px 0", borderTop: "1px solid var(--border)" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8, alignItems: "end" }}>
                      <Field label="광고 이름" value={row.name} onChange={(name) => change({ name })} placeholder="예: 영상 A" />
                      <Field label="노출" value={row.views} onChange={(v) => change({ views: v })} />
                      <Field label="클릭" value={row.clicks} onChange={(v) => change({ clicks: v })} />
                      <Field label="주문" value={row.orders} onChange={(v) => change({ orders: v })} />
                      <Field label="쓴 광고비" value={row.spend} onChange={(v) => change({ spend: v })} />
                      <button type="button" aria-label={`광고 ${i + 1} 삭제`} disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))} style={{ fontSize: 12, padding: "10px" }}>삭제</button>
                    </div>
                    <p style={{ fontSize: 14, margin: "10px 0 0", color: result.color }}>{result.text}</p>
                    {clicks > 0 && (
                      <p style={{ fontSize: 12, margin: "4px 0 0", ...muted }}>
                        {[views > 0 && `클릭률 ${(clicks / views * 100).toFixed(2)}%`, `구매율 ${(orders / clicks * 100).toFixed(1)}%`, spend > 0 && `클릭당 ${won(spend / clicks)}`, spend > 0 && orders > 0 && `주문당 광고비 ${won(spend / orders)}`].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                );
              })}
              <button type="button" onClick={() => setRows([...rows, BLANK_ROW])} style={{ fontSize: 13, padding: "8px 14px", marginTop: 8 }}>+ 광고 추가</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
