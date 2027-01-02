"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import BrandFolder from "@/components/BrandFolder";
import { brandFacts, brandPhotos } from "@/lib/brand";
import DemoNotice from "@/components/DemoNotice";
import {
  type Copy, COPY_FIELDS, CopyEditor, EditField, PageEditor, ResetButton, SEO_FIELDS, sellerSections, SeoEditor, tidyCopy, tidyPage,
} from "@/components/ContentEditors";
import { load, loadAll, remove, save } from "@/lib/browserStore";
import { downloadFile, downloadZip, drawSquare, pngBytes, safeName, textBytes } from "@/lib/exportFiles";
import StrategyPanel, { AiNotice } from "@/components/StrategyPanel";
import { AI_FOLDER, CONTENT_RESULT_KEY, IMAGE_TYPES, type ImageEntry, PHOTO_FOLDER, readContentExport, restoreFile } from "@/lib/contentResult";
import { ImportError } from "@/lib/importFiles";

const RESULT_KEY = CONTENT_RESULT_KEY;
const CURRENT_KEY = "content-current-v1";

async function post(path: string, body: unknown) {
  const res = await fetch(`/api/v1/content${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** "소재: 스테인리스" lines to { 소재: "스테인리스" }. Lines without a colon are skipped. */
function parseSpecs(text: string): Record<string, string> {
  return Object.fromEntries(text.split("\n").flatMap((line) => {
    const [, key, value] = line.match(/^\s*([^:：]+?)\s*[:：]\s*(.+?)\s*$/) || [];
    return key && value ? [[key, value]] : [];
  }));
}

/** Swap server image paths for data URLs, so a downloaded page still shows them. */
async function inlineImages(html: string): Promise<string> {
  const paths = [...new Set([...html.matchAll(/src="(\/[^"]+)"/g)].map((m) => m[1]))];
  for (const path of paths) {
    const res = await fetch(path);
    if (!res.ok) continue;
    const blob = await res.blob();
    const data = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
    html = html.replaceAll(`src="${path}"`, `src="${data}"`);
  }
  return html;
}

/** Results saved before the product details became editable have them only in `info`. */
const withSpec = (entry: any) => {
  const items = Object.entries(entry.info.specs).map(([name, value]) => ({ name, value }));
  const fill = (copy: any) => (copy.page.spec ? copy : { ...copy, page: { ...copy.page, spec: { items } } });
  return {
    ...entry,
    copyResult: { ...entry.copyResult, copy: fill(entry.copyResult.copy) },
    ...(entry.original && { original: { ...entry.original, copy: fill(entry.original.copy) } }),
  };
};

const originalOf = (entry: any) => ({ copy: entry.copyResult.copy, texts: entry.thumbnailVariants?.map((v: any) => v.text) });

const imageOf = (v: any): string | undefined => v.photo || v.generated_image?.url;

function ThumbnailArt({ variant: v, name, square }: { variant: any; name: string; square?: boolean }) {
  const image = imageOf(v);
  return (
    // html2canvas ignores object-fit, so the picture is a background.
    <div data-thumb={v.variant} style={{
      position: "relative", aspectRatio: "1/1", borderRadius: square ? 0 : 12, overflow: "hidden",
      background: image ? `#fff url("${image}") center / cover no-repeat` : v.color,
    }}>
      {v.badge && (
        <div style={{
          position: "absolute", zIndex: 1, top: 16, left: 16, background: "#D92D20", color: "#fff",
          padding: "6px 14px", borderRadius: 6, fontSize: 14, fontWeight: 800,
        }}>{v.badge}</div>
      )}
      {!image && (
        <div style={{ position: "absolute", inset: "0 20px 90px", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", color: "#fff", fontSize: 13, lineHeight: 1.6 }}>
          {v.generated_image?.failed ? "이미지를 만들지 못했습니다. 제품 사진을 올리면 그 사진으로 만듭니다." : "AI 이미지를 만드는 중입니다"}
        </div>
      )}
      {v.text && (
        <div style={{
          position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 20, color: "#fff",
          // Covers the whole picture, because a shade starting midway leaves a thin line in the PNG.
          background: "linear-gradient(to top, rgba(0,0,0,0.72), rgba(0,0,0,0) 45%)",
        }}>
          <div style={{ fontSize: 24, fontWeight: 900, lineHeight: 1.25, wordBreak: "keep-all" }}>{v.text}</div>
          {v.text !== name && <div style={{ fontSize: 13, marginTop: 6 }}>{name}</div>}
        </div>
      )}
    </div>
  );
}

type Inputs = {
  product: string; category: string; platform: string; usps: string; price: string; originalPrice: string; specs: string;
  uploadedImages: { url: string; filename: string }[];
};

/** A new history entry for these inputs. `info` is what the server is told about the product. */
const newEntry = (inputs: Inputs) => ({
  id: Date.now(), product: inputs.product, category: inputs.category, platform: inputs.platform, createdAt: new Date().toISOString(), inputs,
  info: {
    product_name: inputs.product,
    platform: inputs.platform,
    category_type: inputs.category === "auto" ? "" : inputs.category,
    usps: inputs.usps.split(",").map((u) => u.trim()).filter(Boolean),
    specs: parseSpecs(inputs.specs),
    price: +inputs.price || 0,
    original_price: +inputs.originalPrice || 0,
  },
});

interface ContentStudioProps {
  sharedKeyword?: string;
}

export default function ContentStudio({ sharedKeyword }: ContentStudioProps) {
  const [product, setProduct] = useState("");
  const [category, setCategory] = useState("auto");
  const [usps, setUsps] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [specs, setSpecs] = useState("");
  const [error, setError] = useState("");
  const [missingSections, setMissingSections] = useState<string[]>([]);
  // Which history entry is on screen; results that arrive later for another one must not replace it.
  const shownRef = useRef(0);
  const [shownName, setShownName] = useState("");
  const [shownId, setShownId] = useState(0);
  const [restored, setRestored] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const keywordRef = useRef<string | undefined>(undefined);
  const runningRef = useRef(new Set<number>());
  // The newest state of every result. Edits and pictures arrive separately, and neither may overwrite the other.
  const latestRef = useRef(new Map<number, any>());
  const detailRunRef = useRef(new Map<number, number>());
  const detailTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [stage, setStage] = useState("");
  const [ai, setAi] = useState<any>(null);
  const [platform, setPlatform] = useState("smartstore");
  const [loading, setLoading] = useState(false);
  const [activeSection, setActiveSection] = useState("thumbnail");

  const [thumbnailVariants, setThumbnailVariants] = useState<any[]>([]);
  const [detailHtml, setDetailHtml] = useState("");
  const [detailSections, setDetailSections] = useState<string[]>([]);
  const [copyResult, setCopyResult] = useState<any>(null);
  const [uploadedImages, setUploadedImages] = useState<{ url: string; filename: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const exportArea = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState("");
  const importInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState("");
  const [savedHistory, setSavedHistory] = useState<any[]>([]);
  const [copiedField, setCopiedField] = useState("");
  const [competitorUrl, setCompetitorUrl] = useState("");
  const [competitorLoading, setCompetitorLoading] = useState(false);
  const [competitorData, setCompetitorData] = useState<any>(null);

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedField(field);
    setTimeout(() => setCopiedField(""), 1500);
  };

  const detailPage = async () => {
    const title = shownName.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title} - 상세페이지</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;}</style></head><body>${await inlineImages(detailHtml)}</body></html>`;
  };

  const downloadDetailHtml = async () => {
    if (!detailHtml) return;
    const url = URL.createObjectURL(new Blob([await detailPage()], { type: "text/html" }));
    downloadFile(url, `${safeName(shownName)}_상세페이지.html`);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  // Marketplaces ask for 1000px square pictures.
  const drawThumbnail = async (index: number) => {
    await document.fonts.ready;
    return drawSquare(exportArea.current!.children[index] as HTMLElement, 1000);
  };

  const downloadThumbnailPng = async (index: number) => {
    try {
      const canvas = await drawThumbnail(index);
      downloadFile(canvas.toDataURL("image/png"), `${safeName(shownName)}_썸네일_${thumbnailVariants[index].variant}.png`);
    } catch {
      alert("이미지를 저장하지 못했습니다. 다시 시도하세요.");
    }
  };

  const shown = savedHistory.find((h) => h.id === shownId);
  const copy: Copy | null = copyResult?.copy ? tidyCopy(copyResult.copy) : null;
  const imagesPending = thumbnailVariants.some((v) => !imageOf(v) && !v.generated_image?.failed);

  const exportResult = async () => {
    const id = shownId;
    setExporting(true);
    setExportNote("");
    try {
      const files: Record<string, Uint8Array> = {};
      if (!copy) throw new Error("nothing to export");
      files["판매 문구.txt"] = textBytes(([
        ["제목", copy.title], ["부제목", copy.sub_title], ["상세 설명", copy.description],
        ["태그", (copy.tags || []).map((t: string) => `#${t}`).join(" ")],
        ["SEO 제목", copy.seo_title], ["SEO 설명", copy.seo_description],
      ] as [string, string][]).filter(([, text]) => text).map(([label, text]) => `■ ${label}\n\n${text}`).join("\n\n\n"));

      const entry = savedHistory.find((h) => h.id === id);
      const originals = new Map<string, string>();
      entry.inputs.uploadedImages
        .forEach((img: any, i: number) => originals.set(img.url, `${PHOTO_FOLDER}/${i + 1}`));
      thumbnailVariants.forEach((v) => {
        const url = imageOf(v);
        if (url && !originals.has(url)) originals.set(url, v.photo ? `${PHOTO_FOLDER}/1` : `${AI_FOLDER}/${v.variant}`);
      });
      const found = new Set<string>();
      const images: ImageEntry[] = [];
      for (const [url, name] of originals) {
        const blob = await fetch(url).then((res) => (res.ok ? res.blob() : null), () => null);
        const extension = blob && IMAGE_TYPES[blob.type];
        if (!extension) continue;
        const path = `${name}.${extension}`;
        files[path] = new Uint8Array(await blob.arrayBuffer());
        images.push({ url, path, type: blob.type });
        found.add(url);
      }
      Object.assign(files, restoreFile(entry, images));

      const page = await detailPage();
      files["상세페이지.html"] = new TextEncoder().encode(page);

      let drawn = 0;
      for (const [i, v] of thumbnailVariants.entries()) {
        const url = imageOf(v);
        // Without its picture a thumbnail is only a colored box.
        if (!url || !found.has(url)) continue;
        files[`썸네일/${v.variant}.png`] = await pngBytes(await drawThumbnail(i));
        drawn++;
      }
      // The thumbnails are drawn from the screen, so they must still belong to this result.
      if (shownRef.current !== id) throw new Error("another result was opened");

      const day = new Date(id);
      await downloadZip(files, `${safeName(shownName)}_제품콘텐츠_${day.getMonth() + 1}월${day.getDate()}일.zip`);
      const skipped = thumbnailVariants.length - drawn;
      if (skipped || /src="\//.test(page)) {
        setExportNote(`ZIP을 내려받았지만 이미지가 없어 빠진 것이 있습니다${skipped ? ` (썸네일 ${skipped}장)` : ""}.`);
      }
    } catch (error) {
      console.error("export failed", error);
      setExportNote("파일로 내보내지 못했습니다. 다시 시도해 주세요.");
    }
    setExporting(false);
  };

  const importResult = async (file: File) => {
    setImporting(true);
    setImportNote("");
    try {
      const { lost, inputs: saved, ...result } = await readContentExport(file);
      const { brand, ...kept } = result;
      const fresh = newEntry(saved);
      const entry = withSpec({ ...fresh, info: { ...fresh.info, brand }, ...kept });
      latestRef.current.set(entry.id, entry);
      await save(RESULT_KEY + entry.id, entry).catch(() => setSaveFailed(true));
      setSavedHistory((prev) => [entry, ...prev]);
      loadFromHistory(entry);
      setImportNote(`"${entry.product}" 결과를 불러왔습니다.${lost ? ` 파일에 없는 이미지 ${lost}장은 빠졌고, AI 이미지는 다시 만듭니다.` : ""}`);
    } catch (error) {
      if (!(error instanceof ImportError)) console.error("import failed", error);
      setImportNote(error instanceof ImportError ? error.message : "파일을 불러오지 못했습니다. 서버가 켜져 있는지 확인하고 다시 시도해 주세요.");
    }
    setImporting(false);
  };

  const show = (entry: any) => {
    shownRef.current = entry.id;
    if (entry.id !== shownId) { setExportNote(""); setDetailError(false); }
    setShownId(entry.id);
    setShownName(entry.product);
    setThumbnailVariants(entry.thumbnailVariants || []);
    setDetailHtml(entry.detailHtml || "");
    setDetailSections(entry.detailSections || []);
    setMissingSections(entry.missingSections || []);
    setCopyResult(entry.copyResult || null);
  };

  const inputs: Inputs = { product, category, platform, usps, price, originalPrice, specs, uploadedImages };

  const fillInputs = (saved: Inputs) => {
    setProduct(saved.product);
    setCategory(saved.category);
    setPlatform(saved.platform);
    setUsps(saved.usps);
    setPrice(saved.price);
    setOriginalPrice(saved.originalPrice);
    setSpecs(saved.specs);
    setUploadedImages(saved.uploadedImages);
  };

  const loadFromHistory = (entry: any) => {
    fillInputs(entry.inputs);
    show(entry);
    setActiveSection(entry.strategy ? "strategy" : "thumbnail");
    finish(entry).catch(() => setError("남은 콘텐츠를 만들지 못했습니다. 잠시 뒤 히스토리에서 다시 여세요."));
  };

  const deleteFromHistory = (entry: any) => {
    if (!confirm(`"${entry.product}" 결과를 삭제할까요? 되돌릴 수 없습니다.`)) return;
    latestRef.current.delete(entry.id);
    setSavedHistory((prev) => prev.filter((h) => h.id !== entry.id));
    remove(RESULT_KEY + entry.id).catch(() => setSaveFailed(true));
    if (shownRef.current === entry.id) show({ id: 0, product: "" });
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadAll<any>(RESULT_KEY), load<any>(CURRENT_KEY)]).then(([rows, current]) => {
      if (cancelled) return;
      const entries = rows.map((row) => withSpec(row.value)).sort((a, b) => b.id - a.id);
      entries.forEach((e) => latestRef.current.set(e.id, e));
      setSavedHistory(entries);
      if (current) {
        keywordRef.current = current.keyword;
        fillInputs(current.inputs);
        setCompetitorUrl(current.competitorUrl);
        setCompetitorData(current.competitorData);
        const entry = entries.find((e) => e.id === current.id);
        if (entry) {
          show(entry);
          setActiveSection(current.section);
          finish(entry).catch(() => setError("남은 콘텐츠를 만들지 못했습니다. 잠시 뒤 히스토리에서 다시 여세요."));
        } else if (current.loading) {
          setError("문구를 쓰는 도중에 페이지가 새로고침되어 생성이 중단되었습니다. 콘텐츠 생성을 다시 눌러주세요.");
        }
      }
      setRestored(true);
    }).catch(() => {
      if (cancelled) return;
      setSaveFailed(true);
      setRestored(true);
    });
    return () => { cancelled = true; };
  }, []);

  // Only a keyword newly sent from another tab replaces the product; a refresh brings the same one back.
  useEffect(() => {
    if (!restored || !sharedKeyword || sharedKeyword === keywordRef.current) return;
    keywordRef.current = sharedKeyword;
    if (shownId && product === shownName && product !== sharedKeyword) {
      // These describe the previous product and are saved with its result.
      setUsps(""); setPrice(""); setOriginalPrice(""); setSpecs(""); setUploadedImages([]);
    }
    setProduct(sharedKeyword);
  }, [restored, sharedKeyword]);

  useEffect(() => {
    if (!restored) return;
    save(CURRENT_KEY, {
      id: shownId, section: activeSection, loading, keyword: sharedKeyword, inputs, competitorUrl, competitorData,
    }).catch(() => setSaveFailed(true));
  }, [restored, shownId, activeSection, loading, sharedKeyword, product, category, platform, usps, price, originalPrice, specs,
    uploadedImages, competitorUrl, competitorData]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    const formData = new FormData();
    Array.from(files).slice(0, 5).forEach((f) => formData.append("files", f));
    try {
      const res = await fetch("/api/v1/uploads/product-images", { method: "POST", body: formData });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.images?.length) setUploadedImages((prev) => [...prev, ...data.images].slice(0, 5));
      else alert("올릴 수 있는 이미지가 없습니다. JPG, PNG, WebP 파일(10MB 이하)인지 확인하세요.");
    } catch { alert("이미지를 올리지 못했습니다. 다시 시도하세요."); }
    setUploading(false);
    e.target.value = "";
  };

  const removeImage = (filename: string) => {
    setUploadedImages((prev) => prev.filter((img) => img.filename !== filename));
    // A saved result may still show this photo.
    if (savedHistory.some((h) => h.inputs.uploadedImages.some((img: any) => img.filename === filename))) return;
    fetch(`/api/v1/uploads/product-image/${filename}`, { method: "DELETE" }).catch(() => {});
  };

  const analyzeCompetitor = async () => {
    if (!competitorUrl.trim()) return;
    setCompetitorLoading(true);
    try {
      const res = await fetch("/api/v1/competitor/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: competitorUrl }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        alert(err.detail || "경쟁사 페이지를 분석할 수 없습니다.");
        setCompetitorLoading(false);
        return;
      }
      const data = await res.json();
      setCompetitorData(data);
      if (data.product?.product_name && !product.trim()) {
        setProduct(data.product.product_name);
      }
    } catch { alert("경쟁사 분석 중 오류가 발생했습니다."); }
    setCompetitorLoading(false);
  };

  const patch = (id: number, changes: any) => {
    const old = latestRef.current.get(id);
    if (!old) return; // deleted meanwhile
    const entry = { ...old, ...changes };
    latestRef.current.set(id, entry);
    if (shownRef.current === id) show(entry);
    setSavedHistory((prev) => prev.map((h) => (h.id === id ? entry : h)));
    save(RESULT_KEY + id, entry).catch(() => setSaveFailed(true));
  };

  /** Build the detail page from the newest copy and picture. An older build that finishes later is dropped. */
  const buildDetail = async (id: number) => {
    const entry = latestRef.current.get(id);
    if (!entry) return;
    const run = (detailRunRef.current.get(id) || 0) + 1;
    detailRunRef.current.set(id, run);
    const photos = entry.inputs.uploadedImages.map((img: any) => img.url);
    const made = (entry.thumbnailVariants || []).map((v: any) => v.generated_image?.url).filter(Boolean);
    const images = photos.length ? photos : made;
    const { copy, category } = entry.copyResult;
    const d = await post("/detail-page/generate", { ...entry.info, usps: [], highlights: entry.info.usps, category_type: category, copy_data: tidyPage(copy.page), images });
    if (detailRunRef.current.get(id) !== run) return;
    patch(id, { detailHtml: d.html, detailSections: d.sections, missingSections: d.missing, detailImages: images.length, detailStale: false });
  };

  const rebuildDetail = (id: number) => {
    setDetailError(false);
    buildDetail(id).catch(() => { if (shownRef.current === id) setDetailError(true); });
  };

  /** Change the copy of the result on screen, keeping the first version so it can be brought back. */
  const editCopy = (changes: Partial<Copy>) => {
    const entry = latestRef.current.get(shownId);
    if (!entry) return;
    const { copyResult: old } = entry;
    let { inputs: saved } = entry;
    if (changes.page && changes.page.spec !== old.copy.page.spec) {
      // The next generation reads the form, so it must know the corrected details too.
      const text = tidyPage(changes.page).spec.items.map((s: any) => `${s.name.trim()}: ${s.value.trim()}`).join("\n");
      saved = { ...saved, specs: text };
      if (product.trim() === entry.product) setSpecs(text);
    }
    patch(shownId, {
      inputs: saved,
      copyResult: { ...old, copy: { ...old.copy, ...changes } },
      original: entry.original || originalOf(entry),
      ...(changes.page && { detailStale: true }),
    });
    if (!changes.page) return;
    // An older build must not land on top of this edit while the timer waits.
    detailRunRef.current.set(shownId, (detailRunRef.current.get(shownId) || 0) + 1);
    clearTimeout(detailTimerRef.current);
    detailTimerRef.current = setTimeout(rebuildDetail, 600, shownId);
  };

  const editThumbnail = (index: number, text: string) => {
    const entry = latestRef.current.get(shownId);
    if (!entry) return;
    patch(shownId, {
      thumbnailVariants: entry.thumbnailVariants.map((v: any, i: number) => (i === index ? { ...v, text } : v)),
      original: entry.original?.texts ? entry.original : { ...originalOf(entry), ...entry.original, texts: originalOf(entry).texts },
    });
  };

  /** Makes whatever the entry still lacks, so a run cut off by a refresh picks up where it stopped. */
  const finish = async (saved: any) => {
    const { id } = saved;
    if (runningRef.current.has(id)) return;
    runningRef.current.add(id);
    const latest = () => latestRef.current.get(id) || saved;
    const { info, copyResult: copy } = saved;
    const photos: string[] = saved.inputs.uploadedImages.map((img: any) => img.url);

    // The seller's own photo is always better than an AI picture, so AI fills in only without one.
    const makeImages = async () => {
      if (photos.length) return;
      const addToDetail = () => buildDetail(id).catch(() => {});
      if (latest().thumbnailVariants.filter((v: any) => v.generated_image?.url).length > (latest().detailImages || 0)) await addToDetail();
      // One after another: the later pictures show the product of the first one.
      for (const [i, v] of latest().thumbnailVariants.entries()) {
        if (v.generated_image) continue;
        let image: any = { failed: true };
        try {
          if (v.prompt) {
            const reference = latest().thumbnailVariants.find((other: any) => other.generated_image?.url)?.generated_image.url || "";
            const made = await post("/image/generate", {
              prompt: v.prompt, edit_prompt: v.edit_prompt, reference, width: v.dimensions[0], height: v.dimensions[1], product_name: saved.product,
            });
            if (made.url) image = { url: made.url };
          }
        } catch { /* shown as failed */ }
        patch(id, { thumbnailVariants: latest().thumbnailVariants.map((pv: any, pi: number) => (pi === i ? { ...pv, generated_image: image } : pv)) });
        if (image.url) await addToDetail();
      }
    };

    try {
      await Promise.all([
        saved.thumbnailVariants || post("/thumbnail/generate", { ...info, texts: copy.copy.thumbnail_texts })
          .then((d) => patch(id, { thumbnailVariants: d.variants.map((v: any) => ({ ...v, photo: photos[0] })) })),
        (saved.detailHtml && !saved.detailStale) || buildDetail(id),
      ]);
    } catch (error) {
      runningRef.current.delete(id);
      throw error;
    }
    // Pictures take minutes; the caller does not wait for them.
    makeImages().finally(() => runningRef.current.delete(id));
  };

  const generateAll = async (overrideProduct?: string, overrideSpecs?: string) => {
    const productName = (overrideProduct || product).trim();
    if (!productName || loading || !restored) return;
    setLoading(true);
    setError("");

    // Photos kept in the brand folder for this product, when none were added here.
    let pictures = uploadedImages;
    if (!pictures.length) {
      const kept = (await brandPhotos(productName)).slice(0, 5);
      if (kept.length) {
        const form = new FormData();
        kept.forEach((p) => form.append("files", p.file, p.name));
        const sent = await fetch("/api/v1/uploads/product-images", { method: "POST", body: form }).then((res) => (res.ok ? res.json() : null), () => null);
        pictures = sent?.images || [];
        setUploadedImages(pictures);
      }
    }
    let entry: any = newEntry({ ...inputs, product: productName, specs: overrideSpecs ?? specs, uploadedImages: pictures });
    entry.info.brand = await brandFacts();
    const { info } = entry;
    const before = latestRef.current.get(shownRef.current);
    show(entry);

    try {
      setStage("사람들이 실제로 검색하는 말을 모아 판매 전략을 세우고 있습니다.");
      const strategy = await post("/strategy", info);
      setAi(strategy.ai);
      entry = { ...entry, strategy };
      setStage("전략에 맞춰 판매 문구와 상세페이지를 쓰고 있습니다.");
      const isDemo = competitorData?.product?.is_demo;
      const copy = await post("/copy/generate", { ...info, plan: strategy.plan, improve: isDemo ? [] : competitorData?.analysis?.weaknesses || [] });
      if (before?.product === productName) Object.assign(copy.copy.page, sellerSections(before.copyResult.copy.page));
      entry = withSpec({ ...entry, copyResult: copy });
      latestRef.current.set(entry.id, entry);
      setSavedHistory((prev) => [entry, ...prev]);
      save(RESULT_KEY + entry.id, entry).catch(() => setSaveFailed(true));
      if (shownRef.current === entry.id) show(entry);
      await finish(entry);
      if (shownRef.current === entry.id) {
        setActiveSection("strategy");
        setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 200);
      }
    } catch {
      setError("콘텐츠를 만들지 못했습니다. 서버가 켜져 있는지 확인하고 다시 시도하세요.");
    }
    setLoading(false);
  };

  const hasResult = thumbnailVariants.length > 0 || detailHtml || copyResult;

  const sections = [
    ...(shown?.strategy ? [{ key: "strategy", label: "판매 전략" }] : []),
    { key: "thumbnail", label: "썸네일 디자인" },
    { key: "copy", label: "판매 카피" },
    { key: "detail", label: "상세페이지" },
    { key: "seo", label: "SEO/태그" },
  ];

  const sectionLabels: Record<string, string> = {
    hero: "맨 위 이미지", empathy: "고객의 불편", checklist: "사기 전에 확인할 것", howto: "오래 쓰는 방법", usp_3: "핵심 장점", spec: "상품 정보", scenario: "이런 분께 추천합니다",
    comparison: "경쟁 비교", review_highlight: "리뷰", certification: "인증", bundle: "구성품",
    brand: "브랜드 이야기", qa: "자주 묻는 질문", cta: "구매 유도",
  };

  const platformRules: Record<string, { title: number; tags: number; desc: number; tips: string }> = {
    smartstore: { title: 100, tags: 10, desc: 5000, tips: "네이버 검색 최적화: 주요 키워드를 제목 앞부분에 배치" },
    coupang: { title: 100, tags: 0, desc: 3000, tips: "카테고리+브랜드+특징+규격 순서로 제목 작성" },
    amazon: { title: 200, tags: 7, desc: 2000, tips: "Backend keywords 활용, 제목에 핵심 스펙 포함" },
  };

  const rules = platformRules[shown?.platform || platform] || platformRules.smartstore;

  const resetOf = (fields: string[]) => {
    const first = shown?.original?.copy;
    const pick = (from: any) => Object.fromEntries(fields.map((f) => [f, from[f]]));
    return (
      <ResetButton disabled={!first || JSON.stringify(pick(first)) === JSON.stringify(pick(copyResult.copy))} onClick={() => editCopy(pick(first))} />
    );
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, color: "var(--text-tertiary)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Product Content</div>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700, letterSpacing: "-0.03em" }}>제품 콘텐츠 생성</h2>
        <p style={{ color: "var(--text-secondary)", fontSize: 13, marginBottom: 0 }}>
          실제 검색어로 고객의 고민을 찾아 판매 전략을 세우고, 그 전략으로 썸네일, 판매 카피, 상세페이지를 만듭니다. 장점과 상품 정보를 넣을수록 잘 팔리는 문구가 나옵니다.
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10, fontSize: 13 }}>
          <button type="button" onClick={() => importInput.current?.click()} disabled={!restored || loading || exporting || importing} style={{
            fontSize: 12, padding: "6px 14px", borderRadius: 6, background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-secondary)",
          }}>{importing ? "불러오는 중..." : "ZIP 불러오기"}</button>
          <input ref={importInput} type="file" accept=".zip,application/zip" aria-label="내보낸 제품 콘텐츠 ZIP 파일" tabIndex={-1}
            style={{ position: "absolute", width: 0, height: 0, opacity: 0 }}
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) importResult(file); }} />
          <span role="status">{importNote}</span>
        </div>
      </div>

      <BrandFolder product={product} />

      {/* Input */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto", gap: 8, alignItems: "flex-end" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>제품명</span>
            <input
              placeholder="예: 무선 블루투스 이어폰"
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && generateAll()}
              style={{ fontSize: 15, padding: "10px 14px" }}
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>카테고리</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: "10px 14px" }}>
              <option value="auto">자동 선택</option>
              <option value="electronics">전자제품</option>
              <option value="fashion">패션</option>
              <option value="food">식품</option>
              <option value="beauty">뷰티</option>
              <option value="home">홈/리빙</option>
              <option value="general">기타</option>
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
            <span style={{ color: "var(--text-secondary)" }}>플랫폼</span>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ padding: "10px 14px" }}>
              <option value="smartstore">스마트스토어</option>
              <option value="coupang">쿠팡</option>
              <option value="amazon">Amazon</option>
            </select>
          </label>
          <button onClick={() => generateAll()} disabled={loading || importing || !restored} style={{ padding: "10px 24px", fontSize: 15 }}>
            {loading ? "생성 중..." : "콘텐츠 생성"}
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8, marginTop: 12, fontSize: 13 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ color: "var(--text-secondary)" }}>제품 장점 (쉼표로 구분, 선택)</span>
            <input value={usps} onChange={(e) => setUsps(e.target.value)} placeholder="예: 가벼운 무게, 넓은 입구" style={{ padding: "10px 14px" }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ color: "var(--text-secondary)" }}>판매가 (선택)</span>
            <input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="예: 19900" style={{ padding: "10px 14px" }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ color: "var(--text-secondary)" }}>할인 전 가격 (선택)</span>
            <input type="number" min={0} value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} placeholder="예: 29900" style={{ padding: "10px 14px" }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, gridColumn: "1 / -1" }}>
            <span style={{ color: "var(--text-secondary)" }}>상품 정보 (한 줄에 하나씩 &quot;항목: 내용&quot;, 선택)</span>
            <textarea value={specs} onChange={(e) => setSpecs(e.target.value)} rows={3} placeholder={"예: 소재: 스테인리스\n용량: 500ml"}
              style={{ padding: "10px 14px", font: "inherit", resize: "vertical", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }} />
          </label>
        </div>
        {loading && (
          <p role="status" style={{ marginTop: 12, fontSize: 13, color: "var(--text-secondary)" }}>
            {stage} 다른 탭을 봐도 계속 만들어집니다.
          </p>
        )}
        <AiNotice ai={ai} />
        {saveFailed && <p role="alert" style={{ marginTop: 12, fontSize: 13, color: "var(--red)" }}>브라우저에 저장하지 못했습니다. 새로고침하면 결과가 사라질 수 있으니 필요한 파일은 내려받으세요.</p>}
        {error && <p role="alert" style={{ marginTop: 12, fontSize: 13, color: "var(--red)" }}>{error}</p>}
        {/* Image upload area */}
        <div style={{ marginTop: 12, padding: "12px 0", borderTop: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <span style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 500 }}>제품 이미지</span>
            <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} style={{
              fontSize: 12, padding: "5px 14px", borderRadius: 6, cursor: "pointer",
              background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-secondary)",
              transition: "all 0.2s",
            }}>
              {uploading ? "업로드 중..." : "+ 이미지 추가"}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleImageUpload} style={{ position: "absolute", width: 0, height: 0, opacity: 0, overflow: "hidden" }} disabled={uploading} />
            <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>최대 5장 · JPG, PNG, WebP (10MB 이하)</span>
          </div>
          {uploadedImages.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {uploadedImages.map((img, i) => (
                <div key={img.filename} style={{
                  position: "relative", width: 80, height: 80, borderRadius: 8, overflow: "hidden",
                  border: i === 0 ? "2px solid var(--accent)" : "1px solid var(--border)",
                }}>
                  <img src={img.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {i === 0 && (
                    <div style={{
                      position: "absolute", bottom: 0, left: 0, right: 0, background: "var(--accent)",
                      color: "#fff", fontSize: 9, textAlign: "center", padding: "1px 0", fontWeight: 600,
                    }}>대표</div>
                  )}
                  <button onClick={() => removeImage(img.filename)} style={{
                    position: "absolute", top: 2, right: 2, width: 18, height: 18, borderRadius: "50%",
                    background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", cursor: "pointer",
                    fontSize: 10, display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1,
                  }}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Competitor URL input */}
        <div style={{ marginTop: 12, padding: "12px 0", borderTop: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 500, whiteSpace: "nowrap" }}>경쟁사 분석</span>
            <input
              value={competitorUrl}
              onChange={(e) => setCompetitorUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && analyzeCompetitor()}
              placeholder="경쟁사 제품 URL 또는 제품명 입력 (예: 블루투스 이어폰)"
              style={{ flex: 1, fontSize: 13, padding: "8px 12px", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--text-primary)" }}
            />
            <button onClick={analyzeCompetitor} disabled={competitorLoading} style={{
              fontSize: 12, padding: "8px 16px", background: "linear-gradient(135deg, #f59e0b, #d97706)", border: "none",
              borderRadius: 8, color: "#fff", cursor: "pointer", fontWeight: 600, whiteSpace: "nowrap", opacity: competitorLoading ? 0.6 : 1,
            }}>
              {competitorLoading ? "분석 중..." : "경쟁사 분석"}
            </button>
          </div>

          {competitorData && (
            <div style={{ marginTop: 12, padding: 16, background: "var(--surface)", borderRadius: 12, border: "1px solid var(--border)" }}>
              {competitorData.product.is_demo ? (
                <DemoNotice>제품명으로는 아직 실제 검색을 하지 않습니다. 아래 제품, 가격, 점수는 모두 예시입니다. 실제 분석은 상품 주소를 입력하세요.</DemoNotice>
              ) : competitorData.market?.is_demo && (
                <DemoNotice>이 상품의 정보는 주소에서 가져온 실제 값입니다. 아래 &quot;시장 비교&quot;와 &quot;경쟁 제품 TOP 5&quot;는 예시입니다.</DemoNotice>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>경쟁사 제품 분석</h3>
                <div style={{
                  fontSize: 20, fontWeight: 800,
                  color: competitorData.analysis.score >= 70 ? "#10b981" : competitorData.analysis.score >= 40 ? "#f59e0b" : "#ef4444",
                }}>{competitorData.analysis.score}점</div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 12 }}>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginBottom: 4 }}>제품명</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{competitorData.product.product_name}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginBottom: 4 }}>가격</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    {competitorData.product.price ? `${competitorData.product.price.toLocaleString()}원` : "정보 없음"}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginBottom: 4 }}>이미지</div>
                  <div style={{ fontSize: 13 }}>{competitorData.product.image_count}장</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginBottom: 4 }}>리뷰</div>
                  <div style={{ fontSize: 13 }}>
                    {competitorData.product.review_count > 0
                      ? `${competitorData.product.review_count}건 (${competitorData.product.rating}점)`
                      : "정보 없음"}
                  </div>
                </div>
              </div>

              {/* Competitor images preview */}
              {competitorData.product.images.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginBottom: 6 }}>경쟁사 이미지</div>
                  <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>
                    {competitorData.product.images.slice(0, 5).map((src: string, i: number) => (
                      <img key={i} src={src} alt={`경쟁사${i + 1}`} style={{
                        width: 64, height: 64, objectFit: "cover", borderRadius: 6, border: "1px solid var(--border)", flexShrink: 0,
                      }} onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, color: "#10b981", fontWeight: 600, marginBottom: 4 }}>강점</div>
                  {competitorData.analysis.strengths.map((s: string, i: number) => (
                    <div key={i} style={{ fontSize: 11, color: "var(--text-secondary)", padding: "2px 0" }}>✓ {s}</div>
                  ))}
                </div>
                <div>
                  <div style={{ fontSize: 12, color: "#ef4444", fontWeight: 600, marginBottom: 4 }}>약점 (공략 포인트)</div>
                  {competitorData.analysis.weaknesses.map((w: string, i: number) => (
                    <div key={i} style={{ fontSize: 11, color: "var(--text-secondary)", padding: "2px 0" }}>✗ {w}</div>
                  ))}
                </div>
              </div>

              {/* Market comparison */}
              {competitorData.market && (
                <div style={{ marginTop: 12, padding: 10, background: "var(--surface-2)", borderRadius: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>시장 비교</div>
                  <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--text-secondary)" }}>
                    <span>평균가: {competitorData.market.avg_price?.toLocaleString()}원</span>
                    <span>최저: {competitorData.market.price_range?.min?.toLocaleString()}원</span>
                    <span>최고: {competitorData.market.price_range?.max?.toLocaleString()}원</span>
                    <span>경쟁사: {competitorData.market.competitor_count}개</span>
                  </div>
                </div>
              )}

              {/* Competitor product images */}
              {competitorData.competitors && competitorData.competitors.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>경쟁 제품 TOP 5</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {competitorData.competitors.map((c: any, i: number) => (
                      <div key={i} style={{
                        display: "flex", alignItems: "center", gap: 10, padding: 8,
                        background: "var(--surface-2)", borderRadius: 8, fontSize: 12,
                      }}>
                        {c.image && (
                          <img src={c.image} alt="" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 6, flexShrink: 0 }}
                            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                        )}
                        <div style={{ flex: 1, overflow: "hidden" }}>
                          <div style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</div>
                          <div style={{ color: "var(--text-tertiary)", fontSize: 11 }}>{c.mall}</div>
                        </div>
                        <div style={{ fontWeight: 700, color: "var(--accent)", whiteSpace: "nowrap" }}>
                          {c.price?.toLocaleString()}원
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ marginTop: 16, display: "flex", gap: 12, alignItems: "center" }}>
                <button
                  onClick={() => {
                    // Keep the seller's own product name; the competitor's only fills an empty box.
                    const name = product.trim() || competitorData.product.product_name;
                    setProduct(name);
                    generateAll(name);
                  }}
                  disabled={loading}
                  style={{
                    flex: 1, padding: "14px 24px", fontSize: 15, fontWeight: 700,
                    background: "linear-gradient(135deg, #f97316, #ef4444)",
                    color: "#fff", border: "none", borderRadius: 10, cursor: "pointer",
                    boxShadow: "0 4px 16px rgba(249,115,22,0.35)",
                    transition: "all 0.2s ease",
                  }}
                >
                  {loading ? "⏳ 생성 중..." : "🚀 경쟁사보다 낫게 자동 생성"}
                </button>
              </div>
              <div style={{ marginTop: 8, padding: 10, background: "linear-gradient(135deg, rgba(99,102,241,0.1), rgba(168,85,247,0.1))", borderRadius: 8, fontSize: 12, color: "var(--text-secondary)" }}>
                💡 경쟁사의 약점을 분석하여 더 나은 썸네일, 상세페이지, 판매 카피를 한번에 자동 생성합니다.
              </div>
            </div>
          )}
        </div>
      </div>

      {hasResult && (
        <div ref={resultRef}>
          {/* Section tabs */}
          <div style={{ display: "flex", gap: 2, marginBottom: 24, padding: 4, background: "var(--surface)", borderRadius: 12, border: "1px solid var(--border)" }}>
            {sections.map((s) => (
              <button key={s.key} onClick={() => setActiveSection(s.key)} style={{
                background: activeSection === s.key ? "var(--accent-gradient)" : "transparent",
                color: activeSection === s.key ? "#fff" : "var(--text-secondary)",
                fontSize: 12, padding: "8px 14px", border: "none", borderRadius: 8, cursor: "pointer",
                fontWeight: activeSection === s.key ? 600 : 500, boxShadow: activeSection === s.key ? "0 2px 8px rgba(99,102,241,0.25)" : "none", transition: "all 0.2s ease",
              }}>
                {s.label}
              </button>
            ))}
            <button type="button" onClick={exportResult} disabled={exporting || loading || imagesPending || shown?.detailStale || !copyResult?.copy || !detailHtml}
              title={imagesPending ? "이미지가 모두 만들어지면 내보낼 수 있습니다" : undefined}
              style={{ marginLeft: "auto", fontSize: 12, padding: "8px 14px" }}>
              {exporting ? "내보내는 중..." : imagesPending ? "이미지 완성 후 내보내기" : "전체 내보내기 (ZIP)"}
            </button>
          </div>
          {exportNote && <p role="alert" style={{ fontSize: 13, margin: "0 0 16px" }}>{exportNote}</p>}

          {/* Source indicator */}
          {copyResult?.copy && (
            <div style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
              <span className={`badge ${["template", "notes"].includes(copyResult.copy.source) ? "badge-yellow" : "badge-green"}`} style={{ fontSize: 10 }}>
                {copyResult.copy.source === "notes" ? "전문 자료 기반" : copyResult.copy.source === "template" ? "기본 문구" : "AI 작성"}
              </span>
              <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                {copyResult.copy.source === "notes" && !copyResult.has_facts
                  ? "제품의 장점이 비어 있어 이 제품을 사야 할 이유가 아직 없습니다. 장점을 입력하거나 판매 전략 탭의 질문에 답하고 다시 만들어 주세요."
                  : copyResult.copy.source === "notes"
                  ? "입력한 장점과 이 제품군의 판매 자료로 썼습니다. 내 제품과 맞는지 확인하고 쓰세요. 장점과 상품 정보를 더 넣으면 문구가 구체적으로 바뀝니다."
                  : copyResult.copy.source === "template"
                  ? "AI가 답하지 않아 입력한 내용만으로 만들었습니다. 잠시 뒤 다시 생성해 보세요."
                  : !copyResult.has_facts
                  ? "제품 장점과 상품 정보가 비어 있어 AI가 일반적인 특징으로 썼습니다. 실제와 다른 내용이 있는지 꼭 확인하고, 장점을 입력해 다시 만드는 것을 권합니다."
                  : "AI가 쓴 문구와 이미지는 실제 제품과 다를 수 있습니다. 게시하기 전에 사실인지 확인하세요."}
              </span>
              {shown && (
                <button type="button" aria-pressed={editing} onClick={() => setEditing(!editing)} style={{ marginLeft: "auto", flexShrink: 0, fontSize: 12, padding: "6px 14px" }}>
                  {editing ? "수정 마치기" : "문구 수정"}
                </button>
              )}
            </div>
          )}

          {activeSection === "strategy" && shown?.strategy && (
            <StrategyPanel key={shown.id} strategy={shown.strategy} busy={loading} answered={shown.inputs.specs}
              onAnswer={(lines) => {
                const merged = [shown.inputs.specs.trim(), lines].filter(Boolean).join("\n");
                fillInputs({ ...shown.inputs, specs: merged });
                generateAll(shown.product, merged);
              }} />
          )}

          {/* === THUMBNAIL === */}
          {activeSection === "thumbnail" && thumbnailVariants.length > 0 && (
            <>
              {/* Thumbnail A/B/C cards */}
              <div className="grid grid-3">
                {thumbnailVariants.map((v: any) => (
                  <div className="card" key={v.variant}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <h2 style={{ margin: 0 }}>
                        변형 {v.variant}
                      </h2>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>{v.concept}</span>
                    </div>
                    {/* Professional thumbnail mockup */}
                    <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
                      <button onClick={() => downloadThumbnailPng(thumbnailVariants.indexOf(v))} style={{
                        fontSize: 10, padding: "3px 10px", background: "var(--surface-2)", border: "1px solid var(--border)",
                        borderRadius: 4, cursor: "pointer", color: "var(--text-secondary)",
                      }}>PNG 다운로드</button>
                    </div>
                    <ThumbnailArt variant={v} name={shownName} />
                    {/* Amazon does not allow text on the main picture. */}
                    {editing && shown && shown.platform !== "amazon" && (
                      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
                        <EditField label="썸네일 문구 (비우면 문구 없이 나옵니다)" value={v.text} onChange={(text) => editThumbnail(thumbnailVariants.indexOf(v), text)} />
                        <ResetButton disabled={!shown.original?.texts || shown.original.texts[thumbnailVariants.indexOf(v)] === v.text}
                          onClick={() => editThumbnail(thumbnailVariants.indexOf(v), shown.original.texts[thumbnailVariants.indexOf(v)])} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* === COPY === */}
          {activeSection === "copy" && copy && (
            <div className="grid grid-2">
              {/* Main copy */}
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2>판매 제목 & 카피</h2>
                  <button onClick={() => copyToClipboard(
                    `[제목]\n${copy.title}\n\n[부제목]\n${copy.sub_title}\n\n[상세 설명]\n${copy.description}\n\n[태그]\n${(copy.tags || []).map((t: string) => `#${t}`).join(" ")}`,
                    "all"
                  )} style={{ fontSize: 11, padding: "5px 12px", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6, cursor: "pointer", color: "var(--text-secondary)" }}>
                    {copiedField === "all" ? "복사됨!" : "전체 복사"}
                  </button>
                </div>
                {editing ? (
                  <CopyEditor copy={copyResult.copy} onChange={editCopy} reset={resetOf(COPY_FIELDS)} titleLimit={rules.title} descriptionLimit={rules.desc} />
                ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 16, fontSize: 14 }}>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>제목 ({copy.title?.length || 0}/{rules.title}자)</span>
                      <button onClick={() => copyToClipboard(copy.title, "title")} style={{ fontSize: 10, padding: "2px 8px", background: "none", border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer", color: "var(--text-secondary)" }}>
                        {copiedField === "title" ? "복사됨!" : "복사"}
                      </button>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 700, padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                      {copy.title}
                    </div>
                  </div>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>부제목</span>
                      <button onClick={() => copyToClipboard(copy.sub_title, "subtitle")} style={{ fontSize: 10, padding: "2px 8px", background: "none", border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer", color: "var(--text-secondary)" }}>
                        {copiedField === "subtitle" ? "복사됨!" : "복사"}
                      </button>
                    </div>
                    <div style={{ fontSize: 15, padding: 12, background: "var(--surface-2)", borderRadius: 8 }}>
                      {copy.sub_title}
                    </div>
                  </div>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>상세 설명</span>
                      <button onClick={() => copyToClipboard(copy.description, "desc")} style={{ fontSize: 10, padding: "2px 8px", background: "none", border: "1px solid var(--border)", borderRadius: 4, cursor: "pointer", color: "var(--text-secondary)" }}>
                        {copiedField === "desc" ? "복사됨!" : "복사"}
                      </button>
                    </div>
                    <div style={{ fontSize: 13, padding: 12, background: "var(--surface-2)", borderRadius: 8, whiteSpace: "pre-wrap", maxHeight: 400, overflow: "auto", lineHeight: 1.7 }}>
                      {copy.description}
                    </div>
                  </div>
                  <div style={{
                    background: "var(--accent)", color: "white", padding: "10px 20px",
                    borderRadius: 8, fontWeight: 600, textAlign: "center", fontSize: 15,
                  }}>
                    {copy.cta_text}
                  </div>
                </div>
                )}
              </div>

              {/* Bullet points & platform rules */}
              <div>
                <div className="card" style={{ marginBottom: 16 }}>
                  <h2>핵심 셀링포인트</h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {copy.bullet_points?.map((bp: string, i: number) => (
                      <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13 }}>
                        <span style={{ color: "var(--green)", fontWeight: 700, flexShrink: 0 }}>✓</span>
                        <span>{bp}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card">
                  <h2>플랫폼 가이드라인</h2>
                  <div style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-secondary)" }}>제목 길이</span>
                      <span className={`badge ${(copy.title?.length || 0) <= rules.title ? "badge-green" : "badge-red"}`}>
                        {copy.title?.length || 0}/{rules.title}자
                      </span>
                    </div>
                    {rules.tags > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--text-secondary)" }}>태그 수</span>
                        <span className={`badge ${(copy.tags?.length || 0) <= rules.tags ? "badge-green" : "badge-red"}`}>
                          {copy.tags?.length || 0}/{rules.tags}개
                        </span>
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--text-secondary)" }}>설명 길이</span>
                      <span className={`badge ${(copy.description?.length || 0) <= rules.desc ? "badge-green" : "badge-red"}`}>
                        {copy.description?.length || 0}/{rules.desc}자
                      </span>
                    </div>
                    <div style={{ marginTop: 8, padding: 8, background: "var(--surface-2)", borderRadius: 6, fontSize: 11, color: "var(--text-secondary)" }}>
                      💡 {rules.tips}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* === DETAIL PAGE === */}
          {activeSection === "detail" && detailHtml && (
            <div className="grid grid-2">
              {/* Section list */}
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2>상세페이지 구성 ({detailSections.length}개 섹션)</h2>
                  <button onClick={downloadDetailHtml} style={{ fontSize: 11, padding: "5px 12px", background: "var(--accent)", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: 600 }}>
                    HTML 다운로드
                  </button>
                </div>
                {editing ? (
                  <PageEditor page={copyResult.copy.page} onChange={(page) => editCopy({ page })} reset={resetOf(["page"])} sections={detailSections} labels={sectionLabels} />
                ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {detailSections.map((s, i) => (
                    <div key={s} style={{
                      display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
                      background: "var(--surface-2)", borderRadius: 6, fontSize: 13,
                    }}>
                      <span style={{ color: "var(--accent)", fontWeight: 700, fontSize: 11, width: 20 }}>{i + 1}</span>
                      <span style={{ flex: 1 }}>{sectionLabels[s] || s}</span>
                      <span className="badge badge-green" style={{ fontSize: 10 }}>포함</span>
                    </div>
                  ))}
                </div>
                )}
                {missingSections.length > 0 && (
                  <div style={{ marginTop: 12, fontSize: 12, lineHeight: 1.6, color: "var(--text-secondary)" }}>
                    넣지 않은 섹션: {missingSections.map((s) => sectionLabels[s] || s).join(", ")}.
                    지어내면 허위 광고가 되므로 비워 두었습니다. &quot;문구 수정&quot;에서 실제 내용으로 넣을 수 있습니다.
                  </div>
                )}
              </div>
              {/* Preview, kept in view next to a long form */}
              <div className="card" style={{ position: "sticky", top: 16, alignSelf: "start" }}>
                <h2>미리보기{shown?.detailStale && !detailError && <span role="status" style={{ marginLeft: 8, fontSize: 12, fontWeight: 400, color: "var(--text-secondary)" }}>수정 내용 반영 중...</span>}</h2>
                {detailError && (
                  <p role="alert" style={{ fontSize: 13, color: "var(--red)" }}>
                    수정 내용을 미리보기에 반영하지 못했습니다. 수정한 문구는 저장되어 있습니다.{" "}
                    <button type="button" onClick={() => rebuildDetail(shownId)} style={{ fontSize: 12, padding: "4px 10px" }}>다시 반영</button>
                  </p>
                )}
                <div style={{
                  background: "#fff", borderRadius: 8, overflow: "auto", maxHeight: 600, border: "1px solid var(--border)",
                }} dangerouslySetInnerHTML={{ __html: detailHtml }} />
              </div>
            </div>
          )}

          {/* === SEO / TAGS === */}
          {activeSection === "seo" && copy && (
            <>
              <div className="grid grid-2" style={{ marginBottom: 20 }}>
                {editing ? (
                <div className="card">
                  <h2>SEO와 태그 수정</h2>
                  <SeoEditor copy={copyResult.copy} onChange={editCopy} reset={resetOf(SEO_FIELDS)} />
                </div>
                ) : (
                <div className="card">
                  <h2>SEO 제목</h2>
                  <div style={{ fontSize: 16, fontWeight: 600, padding: 12, background: "var(--surface-2)", borderRadius: 8, marginBottom: 12 }}>
                    {copy.seo_title}
                  </div>
                  <h2>SEO 메타 설명</h2>
                  <div style={{ fontSize: 13, padding: 12, background: "var(--surface-2)", borderRadius: 8, color: "var(--text-secondary)" }}>
                    {copy.seo_description}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 8 }}>
                    {copy.seo_description?.length || 0}/160자
                  </div>
                </div>
                )}
                <div className="card">
                  <h2>검색 미리보기</h2>
                  <div style={{ padding: 16, background: "#fff", borderRadius: 8, border: "1px solid #ddd" }}>
                    <div style={{ color: "#1a0dab", fontSize: 16, fontWeight: 500, marginBottom: 4, cursor: "pointer" }}>
                      {copy.seo_title}
                    </div>
                    <div style={{ color: "#006621", fontSize: 13, marginBottom: 4 }}>
                      {platform === "smartstore" ? "smartstore.naver.com" : platform === "coupang" ? "www.coupang.com" : "www.amazon.com"} › ...
                    </div>
                    <div style={{ color: "#545454", fontSize: 13, lineHeight: 1.5 }}>
                      {copy.seo_description}
                    </div>
                  </div>
                </div>
              </div>
              {/* Tags */}
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2>판매 태그 ({copy.tags?.length || 0}개)</h2>
                  <button onClick={() => copyToClipboard((copy.tags || []).map((t: string) => `#${t}`).join(" "), "tags")} style={{ fontSize: 11, padding: "5px 12px", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: 6, cursor: "pointer", color: "var(--text-secondary)" }}>
                    {copiedField === "tags" ? "복사됨!" : "태그 복사"}
                  </button>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                  {copy.tags?.map((t: string, i: number) => (
                    <span key={i} style={{
                      padding: "6px 14px", background: "var(--surface-2)", borderRadius: 20,
                      fontSize: 13, border: "1px solid var(--border)", cursor: "pointer",
                    }} onClick={() => copyToClipboard(`#${t}`, `tag-${i}`)}>
                      {copiedField === `tag-${i}` ? "복사됨!" : `#${t}`}
                    </span>
                  ))}
                </div>
                {/* Keyword density */}
                <h2>키워드 포함 현황</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {shownName.split(" ").filter(Boolean).map((kw, i) => {
                    const title = copy.title || "";
                    const desc = copy.description || "";
                    const inTitle = title.includes(kw);
                    const inDesc = desc.includes(kw);
                    const inTags = copy.tags?.some((t: string) => t.includes(kw));
                    return (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13 }}>
                        <strong style={{ width: 100 }}>{kw}</strong>
                        <span className={`badge ${inTitle ? "badge-green" : "badge-red"}`} style={{ fontSize: 10 }}>
                          제목 {inTitle ? "✓" : "✗"}
                        </span>
                        <span className={`badge ${inDesc ? "badge-green" : "badge-red"}`} style={{ fontSize: 10 }}>
                          설명 {inDesc ? "✓" : "✗"}
                        </span>
                        <span className={`badge ${inTags ? "badge-green" : "badge-red"}`} style={{ fontSize: 10 }}>
                          태그 {inTags ? "✓" : "✗"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* === HISTORY === */}
      {savedHistory.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <h2 style={{ fontSize: 16, marginBottom: 12, fontWeight: 700, letterSpacing: "-0.03em" }}>생성 히스토리</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {savedHistory.map((entry) => (
              <div key={entry.id} className="card" style={{
                display: "flex", alignItems: "center", gap: 12, padding: "10px 16px", cursor: "pointer",
              }} onClick={() => loadFromHistory(entry)}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{entry.product}</div>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                    {({ electronics: "전자제품", fashion: "패션", food: "식품", beauty: "뷰티", home: "홈/리빙", general: "기타", auto: "자동 선택" } as Record<string,string>)[entry.category] || entry.category}
                    {" · "}
                    {new Date(entry.createdAt).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  {entry.thumbnailVariants?.length > 0 && <span className="badge badge-green" style={{ fontSize: 9 }}>썸네일</span>}
                  {entry.copyResult && <span className="badge badge-green" style={{ fontSize: 9 }}>카피</span>}
                  {entry.detailHtml && <span className="badge badge-green" style={{ fontSize: 9 }}>상세</span>}
                </div>
                <button onClick={(e) => {
                  e.stopPropagation();
                  deleteFromHistory(entry);
                }} aria-label={`${entry.product} 결과 삭제`} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-tertiary)", fontSize: 14 }}>✕</button>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Thumbnails at a fixed size for PNG and ZIP. In <body>, so they can be drawn even when this tab is hidden. */}
      {thumbnailVariants.length > 0 && createPortal(
        <div ref={exportArea} aria-hidden="true" style={{ position: "fixed", top: 0, left: -10000, width: 320, pointerEvents: "none" }}>
          {thumbnailVariants.map((v) => <ThumbnailArt key={v.variant} variant={v} name={shownName} square />)}
        </div>, document.body)}
    </div>
  );
}
