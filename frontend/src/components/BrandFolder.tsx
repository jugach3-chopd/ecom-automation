"use client";

import { useEffect, useId, useRef, useState } from "react";
import { BLANK_BRAND, type Brand, BRAND_EVENT, loadBrand, MAX_BRAND_PHOTOS, saveBrand } from "@/lib/brand";

const muted = { color: "var(--text-secondary)" };
const plain = { fontSize: 13, padding: "6px 14px", background: "var(--surface-2)", color: "var(--text-secondary)", border: "1px solid var(--border)" } as const;

const FIELDS: { key: "name" | "story" | "tone" | "banned"; label: string; example: string; rows?: number; max: number }[] = [
  { key: "name", label: "브랜드 이름", example: "예: 젤라켈리", max: 40 },
  { key: "tone", label: "말투", example: "예: 친한 언니가 알려 주듯 편하게", max: 100 },
  { key: "story", label: "브랜드 이야기 (누가, 왜, 어디서 만드는지. 사실만)", example: "예: 두 자매가 만듭니다. 전북 진안의 공장에서 생산합니다.", rows: 3, max: 300 },
  { key: "banned", label: "쓰면 안 되는 말 (쉼표로 구분)", example: "예: 최고, 기적, 대박", max: 300 },
];

/** Entered once, used by every product and promotion piece. `product` is the one being worked on. */
export default function BrandFolder({ product }: { product: string }) {
  const [brand, setBrand] = useState<Brand>(BLANK_BRAND);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [urls, setUrls] = useState<Record<string, string>>({});
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(brand);
  const panel = useId();
  const name = product.trim();

  useEffect(() => {
    // The other tab has this same folder open, so follow its changes.
    const read = () => loadBrand().then((saved) => { latest.current = saved; setBrand(saved); }, () => setNote("브랜드 폴더를 불러오지 못했습니다."));
    read();
    window.addEventListener(BRAND_EVENT, read);
    return () => window.removeEventListener(BRAND_EVENT, read);
  }, []);

  useEffect(() => {
    const made = Object.fromEntries(brand.photos.map((p) => [p.id, URL.createObjectURL(p.file)]));
    setUrls(made);
    return () => Object.values(made).forEach((url) => URL.revokeObjectURL(url));
  }, [brand.photos]);

  const change = (changes: Partial<Brand>) => {
    latest.current = { ...latest.current, ...changes };
    setBrand(latest.current);
    saveBrand(latest.current).catch(() => setNote("브라우저에 저장하지 못했습니다."));
  };

  const addPhotos = async (files: File[]) => {
    setNote("");
    const good: File[] = [];
    for (const file of files) {
      const ok = /^image\/(jpeg|png|webp)$/.test(file.type) && await createImageBitmap(file).then((b) => { b.close(); return true; }, () => false);
      if (ok) good.push(file);
    }
    const room = MAX_BRAND_PHOTOS - latest.current.photos.length;
    change({ photos: [...latest.current.photos, ...good.slice(0, room).map((file) => ({ id: crypto.randomUUID(), product: name, name: file.name, file }))] });
    if (good.length < files.length) setNote("열 수 없는 파일은 뺐습니다. JPG, PNG, WebP로 올려 주세요.");
    else if (good.length > room) setNote(`사진은 모두 합쳐 ${MAX_BRAND_PHOTOS}장까지 넣을 수 있습니다.`);
  };

  const filled = [brand.name, brand.story && "이야기", brand.tone && "말투", brand.photos.length > 0 && `사진 ${brand.photos.length}장`].filter(Boolean).join(" · ");

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0 }}>브랜드 폴더</h2>
          <span style={{ fontSize: 13, ...muted }}>{filled || "한 번만 넣어 두면 모든 콘텐츠에 같은 이름, 이야기, 말투, 사진이 들어갑니다."}</span>
        </div>
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} style={plain}>{open ? "닫기" : filled ? "수정" : "채우기"}</button>
      </div>
      {open && (
        <div id={panel} style={{ display: "grid", gap: 12, marginTop: 16, fontSize: 13 }}>
          {FIELDS.map(({ key, label, example, rows, max }) => (
            <label key={key} style={{ display: "grid", gap: 4 }}>
              <span style={muted}>{label}</span>
              {rows
                ? <textarea rows={rows} maxLength={max} value={brand[key]} placeholder={example} onChange={(e) => change({ [key]: e.target.value })} style={{ width: "100%", boxSizing: "border-box", resize: "vertical", font: "inherit", fontSize: 14, padding: "10px 14px" }} />
                : <input maxLength={max} value={brand[key]} placeholder={example} onChange={(e) => change({ [key]: e.target.value })} style={{ width: "100%", boxSizing: "border-box" }} />}
            </label>
          ))}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <button type="button" disabled={!name || brand.photos.length >= MAX_BRAND_PHOTOS} onClick={() => input.current?.click()} style={plain}>
                {name ? `"${name}" 사진 넣기` : "제품 사진 넣기"}
              </button>
              <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="브랜드 폴더 제품 사진" tabIndex={-1} style={{ position: "absolute", width: 0, height: 0, opacity: 0 }}
                onChange={(e) => { const files = Array.from(e.target.files || []); e.target.value = ""; addPhotos(files); }} />
              <span style={muted}>{name ? "이 제품명으로 만들 때 자동으로 쓰입니다. 다른 제품에는 들어가지 않습니다." : "아래에 제품명을 먼저 입력하세요."}</span>
            </div>
            {brand.photos.length > 0 && (
              <ul style={{ listStyle: "none", margin: "12px 0 0", padding: 0, display: "flex", gap: 12, flexWrap: "wrap" }}>
                {brand.photos.map((p) => (
                  <li key={p.id} style={{ display: "grid", gap: 4, justifyItems: "center", width: 88 }}>
                    {urls[p.id] && <img src={urls[p.id]} alt={`${p.product} 사진 ${p.name}`} style={{ width: 88, height: 88, objectFit: "cover", borderRadius: 8 }} />}
                    <span style={{ fontSize: 12, textAlign: "center", overflowWrap: "anywhere", ...muted }}>{p.product}</span>
                    <button type="button" aria-label={`${p.product} 사진 ${p.name} 빼기`} onClick={() => change({ photos: latest.current.photos.filter((x) => x.id !== p.id) })} style={{ ...plain, fontSize: 12, padding: "2px 8px" }}>빼기</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <span style={{ fontSize: 12, ...muted }}>이 브라우저에 자동 저장됩니다. 이미 만든 결과는 바뀌지 않고, 다음에 만드는 것부터 적용됩니다.</span>
        </div>
      )}
      {note && <p role="alert" style={{ fontSize: 13, margin: "10px 0 0" }}>{note}</p>}
    </div>
  );
}
