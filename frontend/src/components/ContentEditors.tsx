import { type ReactNode, useState } from "react";

/** Copy as the seller typed it. Half-typed values stay as they are; `tidyCopy` cleans them for use. */
export type Copy = {
  title: string; sub_title: string; description: string; seo_title: string; seo_description: string; cta_text: string;
  bullet_points: string[]; tags: string[]; [key: string]: any;
};

export const tidyCopy = (raw: Copy): Copy => ({
  ...raw,
  bullet_points: raw.bullet_points.map((b) => b.trim()).filter(Boolean),
  tags: [...new Set(raw.tags.flatMap((t) => t.split(/[\s,#]+/)).filter(Boolean))],
});

/** Leave out the items whose text was cleared. */
export const tidyPage = (page: any) => {
  const keep = (section: any, fields: string[]) =>
    ({ items: (section?.items || []).filter((item: any) => fields.every((f) => item[f]?.trim())) });
  return {
    ...page, empathy: { ...page.empathy, ...keep(page.empathy, ["text"]) }, checklist: keep(page.checklist, ["title"]), howto: keep(page.howto, ["title"]),
    usp_3: keep(page.usp_3, ["title"]), scenario: keep(page.scenario, ["text"]), qa: keep(page.qa, ["question", "answer"]),
    spec: keep(page.spec, ["name", "value"]), certification: keep(page.certification, ["text"]), review_highlight: keep(page.review_highlight, ["text"]), bundle: keep(page.bundle, ["name"]),
    comparison: { ...page.comparison, ...keep(page.comparison, ["feature", "ours", "theirs"]) },
  };
};

/** The sections only the seller can write. They stay when the same product is generated again. */
export const sellerSections = (page: any) =>
  Object.fromEntries(["certification", "review_highlight", "bundle", "comparison"].filter((s) => page?.[s]).map((s) => [s, page[s]]));

export const COPY_FIELDS = ["title", "sub_title", "description", "cta_text", "bullet_points"];
export const SEO_FIELDS = ["seo_title", "seo_description", "tags"];

export function EditField({ label, value, onChange, rows, autoFocus }: {
  label: string; value: string; onChange: (value: string) => void; rows?: number; autoFocus?: boolean;
}) {
  const style = { width: "100%", boxSizing: "border-box" as const, fontSize: 13, lineHeight: 1.6, padding: "8px 12px" };
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "var(--text-secondary)" }}>
      {label}
      {rows
        ? <textarea rows={rows} value={value} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} style={{ ...style, resize: "vertical" }} />
        : <input value={value} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} style={style} />}
    </label>
  );
}

export function ResetButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} style={{
      alignSelf: "flex-start", fontSize: 12, padding: "5px 12px", borderRadius: 6,
      background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-secondary)",
    }}>처음 문구로 되돌리기</button>
  );
}

type EditorProps = { copy: Copy; onChange: (changes: Partial<Copy>) => void; reset: ReactNode };
const column = { display: "flex", flexDirection: "column" as const, gap: 14 };

export function CopyEditor({ copy, onChange, reset, titleLimit, descriptionLimit }: EditorProps & { titleLimit: number; descriptionLimit: number }) {
  return (
    <div style={column}>
      <EditField label={`제목 (${copy.title.length}/${titleLimit}자)`} value={copy.title} onChange={(title) => onChange({ title })} />
      <EditField label="부제목" value={copy.sub_title} onChange={(sub_title) => onChange({ sub_title })} />
      <EditField label={`상세 설명 (${copy.description.length}/${descriptionLimit}자)`} rows={14} value={copy.description} onChange={(description) => onChange({ description })} />
      <EditField label="구매 유도 문구" value={copy.cta_text} onChange={(cta_text) => onChange({ cta_text })} />
      <EditField label="핵심 셀링포인트 (한 줄에 하나씩)" rows={5} value={copy.bullet_points.join("\n")} onChange={(text) => onChange({ bullet_points: text.split("\n") })} />
      {reset}
    </div>
  );
}

export function SeoEditor({ copy, onChange, reset }: EditorProps) {
  return (
    <div style={column}>
      <EditField label="SEO 제목" value={copy.seo_title} onChange={(seo_title) => onChange({ seo_title })} />
      <EditField label={`SEO 메타 설명 (${copy.seo_description.length}/160자)`} rows={3} value={copy.seo_description} onChange={(seo_description) => onChange({ seo_description })} />
      <EditField label="판매 태그 (띄어쓰기나 쉼표로 구분)" rows={3} value={copy.tags.join(" ")} onChange={(text) => onChange({ tags: [text] })} />
      {reset}
    </div>
  );
}

// The same limits are in detail_page_generator.py.
const SECTIONS: Record<string, { title: string; item: string; max: number; blank: Record<string, string>; hint?: string }> = {
  usp_3: { title: "핵심 장점", item: "장점", max: 6, blank: { title: "", desc: "" } },
  empathy: { title: "고객의 불편", item: "불편", max: 6, blank: { text: "" }, hint: "고객이 속으로 하는 말로 쓰면 좋습니다." },
  checklist: { title: "사기 전에 확인할 것", item: "기준", max: 6, blank: { title: "", desc: "" } },
  howto: { title: "오래 쓰는 방법", item: "방법", max: 6, blank: { title: "", desc: "" } },
  scenario: { title: "이런 분께 추천합니다", item: "추천", max: 8, blank: { text: "" } },
  qa: { title: "자주 묻는 질문", item: "질문", max: 10, blank: { question: "", answer: "" } },
  spec: { title: "상품 정보", item: "정보", max: 30, blank: { name: "", value: "" }, hint: "위쪽 입력칸의 상품 정보도 함께 바뀝니다. 판매 카피의 상세 설명에 적힌 내용은 따로 고쳐 주세요." },
  certification: { title: "인증", item: "인증", max: 6, blank: { text: "", number: "" }, hint: "실제로 받은 인증만 쓰세요. 인증번호를 함께 쓰면 구매자가 확인할 수 있습니다." },
  review_highlight: { title: "구매자 리뷰", item: "리뷰", max: 6, blank: { text: "", reviewer: "", stars: "" }, hint: "실제 구매자가 남긴 리뷰만 옮겨 쓰세요. 지어낸 리뷰는 허위 광고가 됩니다." },
  bundle: { title: "구성품", item: "구성품", max: 10, blank: { name: "", qty: "" } },
  comparison: { title: "경쟁 비교", item: "비교", max: 8, blank: { feature: "", ours: "", theirs: "" }, hint: "확인할 수 있는 사실만 쓰세요. 근거 없이 다른 제품을 낮추면 부당한 비교 광고가 될 수 있습니다." },
};

/** Same rule as detail_page_generator.py, so a move shows at once. */
const inOrder = (sections: string[], order?: string[]) => {
  const middle = sections.filter((s) => s !== "hero" && s !== "cta");
  const place = (s: string) => (order?.includes(s) ? order.indexOf(s) : order?.length || 0);
  return order ? middle.sort((a, b) => place(a) - place(b)) : middle;
};

export function PageEditor({ page, onChange, reset, sections, labels }: {
  page: any; onChange: (page: any) => void; reset: ReactNode;
  /** The sections now on the page, and their names. */
  sections: string[]; labels: Record<string, string>;
}) {
  const [added, setAdded] = useState("");
  const set = (section: string, changes: any) => onChange({ ...page, [section]: { ...page[section], ...changes } });
  const group = (title: string, children: ReactNode) => (
    <fieldset style={{ ...column, gap: 8, border: "none", margin: 0, padding: 0, minWidth: 0 }}>
      <legend style={{ fontSize: 13, fontWeight: 700, padding: 0, marginBottom: 6 }}>{title}</legend>
      {children}
    </fieldset>
  );
  const small = { fontSize: 12, padding: "5px 12px", borderRadius: 6, background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-secondary)" };

  /** A section whose items can be added and removed. */
  const itemGroup = (section: string, fields: (item: any, change: (changes: any) => void, focus: boolean, label: string) => ReactNode) => {
    const { title, item: name, max, blank, hint } = SECTIONS[section];
    const items: any[] = page[section]?.items || [];
    const removeItem = (index: number) => {
      const filled = Object.values(items[index]).some((v: any) => v.trim());
      if (filled && !confirm(`${name} ${index + 1} 항목을 삭제할까요?`)) return;
      set(section, { items: items.filter((_, i) => i !== index) });
    };
    const moveItem = (from: number, to: number) => {
      const next = [...items];
      [next[from], next[to]] = [next[to], next[from]];
      setAdded("");
      set(section, { items: next });
    };
    return group(`${title} (${items.length}/${max})`, <>
      {hint && <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{hint}</span>}
      {items.map((item, i) => (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 220px", minWidth: 0 }}>
            {fields(item, (changes) => set(section, { items: items.map((old, j) => (j === i ? { ...old, ...changes } : old)) }), added === `${section}-${i}`, `${name} ${i + 1}`)}
          </div>
          {([["위로", "↑", i - 1], ["아래로", "↓", i + 1]] as const).map(([label, arrow, to]) => (
            <button key={label} type="button" aria-label={`${name} ${i + 1} ${label} 옮기기`} title={`${label} 옮기기`} disabled={to < 0 || to >= items.length}
              onClick={() => moveItem(i, to)} style={{ ...small, flexShrink: 0, padding: "9px 10px" }}>{arrow}</button>
          ))}
          <button type="button" aria-label={`${name} ${i + 1} 삭제`} onClick={() => removeItem(i)} style={{ ...small, flexShrink: 0, padding: "9px 12px" }}>삭제</button>
        </div>
      ))}
      <button type="button" disabled={items.length >= max} style={{ ...small, alignSelf: "flex-start" }}
        onClick={() => { setAdded(`${section}-${items.length}`); set(section, { items: [...items, blank] }); }}>
        {items.length >= max ? `최대 ${max}개까지 넣을 수 있습니다` : `+ ${name} 추가`}
      </button>
    </>);
  };

  const titleAndText = (x: any, change: (changes: any) => void, focus: boolean, label: string) => (
    <div style={{ ...column, gap: 6 }}>
      <EditField label={label} autoFocus={focus} value={x.title} onChange={(title) => change({ title })} />
      <EditField label="설명" rows={3} value={x.desc} onChange={(desc) => change({ desc })} />
    </div>
  );

  const arranged = inOrder(sections, page.order);
  const moveSection = (from: number, to: number) => {
    const order = [...arranged];
    [order[from], order[to]] = [order[to], order[from]];
    onChange({ ...page, order });
  };

  return (
    <div style={column}>
      {arranged.length > 1 && group("섹션 순서", <>
        {arranged.map((s, i) => (
          <div key={s} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 6px 6px 12px", background: "var(--surface-2)", borderRadius: 6, fontSize: 13 }}>
            <span style={{ flex: 1 }}>{i + 1}. {labels[s] || s}</span>
            {([["위로", "↑", i - 1], ["아래로", "↓", i + 1]] as const).map(([label, arrow, to]) => (
              <button key={label} type="button" aria-label={`${labels[s] || s} 섹션 ${label} 옮기기`} title={`${label} 옮기기`}
                disabled={to < 0 || to >= arranged.length} onClick={() => moveSection(i, to)} style={{ ...small, padding: "5px 10px" }}>{arrow}</button>
            ))}
          </div>
        ))}
        <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>맨 위 이미지와 맨 아래 구매 유도는 자리가 고정됩니다.</span>
      </>)}
      {group("맨 위 문구", <>
        <EditField label="큰 제목" value={page.hero.headline} onChange={(headline) => set("hero", { headline })} />
        <EditField label="설명" value={page.hero.sub_headline} onChange={(sub_headline) => set("hero", { sub_headline })} />
      </>)}
      {itemGroup("empathy", (p, change, focus, label) => (
        <EditField label={label} autoFocus={focus} value={p.text} onChange={(text) => change({ text })} />
      ))}
      {page.empathy?.items?.length > 0 && (
        <EditField label="제품으로 이어 주는 말" value={page.empathy.closing || ""} onChange={(closing) => set("empathy", { closing })} />
      )}
      {itemGroup("usp_3", titleAndText)}
      {itemGroup("checklist", titleAndText)}
      {itemGroup("howto", titleAndText)}
      {itemGroup("scenario", (s, change, focus, label) => (
        <EditField label={label} autoFocus={focus} value={s.text} onChange={(text) => change({ text })} />
      ))}
      {itemGroup("qa", (q, change, focus, label) => (
        <div style={{ ...column, gap: 6 }}>
          <EditField label={label} autoFocus={focus} value={q.question} onChange={(question) => change({ question })} />
          <EditField label="답변" rows={2} value={q.answer} onChange={(answer) => change({ answer })} />
        </div>
      ))}
      {itemGroup("spec", (s, change, focus, label) => (
        <div style={{ display: "grid", gridTemplateColumns: "2fr 3fr", gap: 8 }}>
          <EditField label={`${label} 항목`} autoFocus={focus} value={s.name} onChange={(name) => change({ name })} />
          <EditField label="내용" value={s.value} onChange={(value) => change({ value })} />
        </div>
      ))}
      {itemGroup("certification", (c, change, focus, label) => (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <EditField label={label} autoFocus={focus} value={c.text} onChange={(text) => change({ text })} />
          <EditField label="인증번호 (선택)" value={c.number} onChange={(number) => change({ number })} />
        </div>
      ))}
      {itemGroup("review_highlight", (v, change, focus, label) => (
        <div style={{ ...column, gap: 6 }}>
          <EditField label={label} autoFocus={focus} rows={2} value={v.text} onChange={(text) => change({ text })} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <EditField label="작성자 (선택)" value={v.reviewer} onChange={(reviewer) => change({ reviewer })} />
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: "var(--text-secondary)" }}>
              별점 (선택)
              <select value={v.stars} onChange={(e) => change({ stars: e.target.value })} style={{ fontSize: 13, lineHeight: 1.6, padding: "8px 12px" }}>
                <option value="">표시 안 함</option>
                {["5", "4", "3", "2", "1"].map((n) => <option key={n} value={n}>{"★".repeat(+n)}</option>)}
              </select>
            </label>
          </div>
        </div>
      ))}
      {itemGroup("bundle", (b, change, focus, label) => (
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 8 }}>
          <EditField label={label} autoFocus={focus} value={b.name} onChange={(name) => change({ name })} />
          <EditField label="수량 (선택)" value={b.qty} onChange={(qty) => change({ qty })} />
        </div>
      ))}
      {itemGroup("comparison", (c, change, focus, label) => (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
          <EditField label={`${label} 기준`} autoFocus={focus} value={c.feature} onChange={(feature) => change({ feature })} />
          <EditField label="내 제품" value={c.ours} onChange={(ours) => change({ ours })} />
          <EditField label="비교 대상" value={c.theirs} onChange={(theirs) => change({ theirs })} />
        </div>
      ))}
      {page.comparison?.items?.length > 0 && (
        <EditField label="비교 대상 이름 (비우면 '일반 제품')" value={page.comparison.label || ""} onChange={(label) => set("comparison", { label })} />
      )}
      {group("맨 아래 문구", <EditField label="구매 유도 문구" value={page.cta.headline} onChange={(headline) => set("cta", { headline })} />)}
      <p style={{ fontSize: 12, margin: 0, color: "var(--text-secondary)" }}>
        빈 항목은 상세페이지에 나오지 않습니다. 질문은 답변까지, 상품 정보와 비교는 칸을 모두 써야 나옵니다.
      </p>
      {reset}
    </div>
  );
}
