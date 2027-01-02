"use client";

import { type ChangeEvent, type Ref, useEffect, useRef, useState } from "react";
import { load, loadAll, remove, save } from "@/lib/browserStore";
import { downloadFile, downloadZip, drawSquare, pngBytes, safeName, textBytes } from "@/lib/exportFiles";
import { ImportError } from "@/lib/importFiles";
import { resultFor } from "@/lib/contentResult";
import BrandFolder from "@/components/BrandFolder";
import { brandFacts, brandPhotos, learnFromScores, type Learned, loadScore, saveScore, type Score } from "@/lib/brand";
import {
  ADDED_SCENE, blankResult, MAX_PHOTOS, readExport, restoreFiles,
  type Film, type ImageFiles, type ImageJob, type ImageState, type Result, type SavedPhoto, type Status, type Text, type Viral,
} from "@/lib/promoResult";

interface PromoStudioProps {
  sharedKeyword?: string;
}

type Edit = { text: Text; edited: boolean; onEdit: (value: Text) => void; onReset: () => void };
type Field = { key: string; label: string; rows?: number; numeric?: boolean };
type Photo = SavedPhoto & { url: string };

const PLATFORMS: Record<string, string> = {
  instagram_reels: "Instagram Reels", youtube_shorts: "YouTube Shorts", tiktok: "TikTok",
};

const VIDEO_TYPES: Record<string, string> = {
  pain: "불편 공감형", proof: "확인 시연형", guide: "고르는 법", product_review: "제품 리뷰", tutorial: "사용법", lifestyle: "라이프스타일", ugc_style: "UGC",
};

const typeName = (v: any): string => VIDEO_TYPES[v.video_type] || v.angle || v.video_type;

const TIP_LABELS: Record<string, string> = {
  optimal_duration: "권장 길이", aspect_ratio: "화면 비율", resolution: "해상도", hook_window: "훅 구간",
  cta: "행동 유도", posting_frequency: "게시 빈도", trend_cycle: "트렌드",
};

const SOURCES: Record<string, string> = { notes: "전문 자료", gemini: "Gemini", openai: "GPT", pollinations: "무료 AI" };

async function post(path: string, body: unknown) {
  const res = await fetch(`/api/v1${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const VARIANTS = 3;
// Change the version when the saved shape changes, so old data is not restored into new code.
const RESULT_KEY = "promo-result-v2:";
const PHOTOS_KEY = "promo-result-photos-v2:";
const IMAGES_KEY = "promo-result-images-v2:";
const CURRENT_KEY = "promo-current-v2";
// The first saved version kept a single result under these keys.
const OLD_STATE_KEY = "promo-state-v1";
const OLD_PHOTOS_KEY = "promo-photos-v1";

type SavedItem = { id: string; name: string; createdAt: number };

/** A picture the server can use: its own address, or the file itself for photos that stay in the browser. */
async function pictureForServer(url: string): Promise<string> {
  if (!url.startsWith("blob:")) return url;
  const img = new Image();
  img.src = url;
  await img.decode();
  const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.92);
}

const newId = () => `${Date.now()}-${Math.random()}`;

const keysOf = (id: string) => [RESULT_KEY + id, PHOTOS_KEY + id, IMAGES_KEY + id];

const nameOf = (result: { resultName: string; product: string }) => result.resultName || result.product.trim();

async function moveOldResult() {
  const old = await load<Result>(OLD_STATE_KEY);
  if (!old) return;
  const id = newId();
  await save(RESULT_KEY + id, { ...old, createdAt: Date.now() });
  await save(PHOTOS_KEY + id, (await load(OLD_PHOTOS_KEY)) || []);
  await save(CURRENT_KEY, { id });
  await remove(OLD_STATE_KEY, OLD_PHOTOS_KEY);
}

// Shared, because React runs mount effects twice in development.
let moved: Promise<void> | undefined;

async function loadSaved() {
  await (moved ??= moveOldResult());
  const [rows, current] = await Promise.all([loadAll<Result>(RESULT_KEY), load<{ id: string; keyword?: string }>(CURRENT_KEY)]);
  const items = rows.map(({ key, value }) => ({ id: key.slice(RESULT_KEY.length), name: nameOf(value), createdAt: value.createdAt }))
    .sort((a, b) => b.createdAt - a.createdAt);
  return { items, current };
}
const BLANK_SCENE = { duration_sec: 3 };

// Photos stay in the browser. Decoding first rejects formats it cannot show, such as HEIC.
async function readPhoto(file: File): Promise<Photo | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { id: newId(), name: file.name, url, file };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

const muted = { color: "var(--text-secondary)" };

function Notice({ status, loading, error }: { status: Status; loading: string; error: string }) {
  if (status !== "loading" && status !== "error") return null;
  return (
    <div className="card" role="status" style={{ textAlign: "center", padding: 32, fontSize: 14, ...muted }}>
      {status === "loading" ? loading : error}
    </div>
  );
}

function Progress({ status, done }: { status: Status; done: number }) {
  if (status !== "loading" || done === 0) return null;
  return <p role="status" style={{ fontSize: 13, margin: "0 0 12px", ...muted }}>변형 {done}/{VARIANTS}개 완료. 나머지도 완성되는 대로 추가됩니다.</p>;
}

function SourceBadge({ source }: { source: string }) {
  return source === "template"
    ? <span className="badge badge-yellow">기본 템플릿 (AI 응답 실패, 다시 생성해 보세요)</span>
    : <span className="badge badge-green">{SOURCES[source] || source} 작성</span>;
}

function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("복사");
  return (
    <button style={{ fontSize: 12, padding: "4px 12px" }} onClick={async () => {
      try {
        await navigator.clipboard.writeText(text);
        setLabel("복사됨");
      } catch {
        setLabel("복사 실패");
      }
      setTimeout(() => setLabel("복사"), 1500);
    }}>{label}</button>
  );
}

function VariantTabs({ labels, selected, onSelect }: { labels: string[]; selected: number; onSelect: (i: number) => void }) {
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {labels.map((label, i) => (
        <button key={label} onClick={() => onSelect(i)} style={{
          padding: "8px 16px", fontSize: 13, borderRadius: 8,
          background: selected === i ? "var(--accent)" : "var(--surface-2)",
          color: selected === i ? "#fff" : "var(--text-secondary)",
          border: "1px solid var(--border)",
        }}>{label}</button>
      ))}
    </div>
  );
}

function EditToggle({ label, open, onToggle }: { label: string; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-expanded={open} aria-label={label} onClick={onToggle}
      style={{ fontSize: 12, padding: "4px 10px", whiteSpace: "nowrap", background: "var(--surface-2)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}>
      {open ? "수정 닫기" : "수정"}
    </button>
  );
}

function EditFields({ fields, edit, resetLabel = "AI 문구로 되돌리기" }: { fields: Field[]; edit: Edit; resetLabel?: string }) {
  const props = (key: string, numeric = false) => ({
    value: edit.text[key],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      edit.onEdit({ ...edit.text, [key]: numeric ? e.target.value.replace(/[^\d.]/g, "") : e.target.value }),
  });
  return (
    <div style={{ display: "grid", gap: 6, marginTop: 6, fontSize: 12 }}>
      {fields.map(({ key, label, rows, numeric }) => (
        <label key={key} style={{ display: "grid", gap: 4 }}>
          <span style={muted}>{label}</span>
          {rows
            ? <textarea rows={rows} {...props(key)} style={{ width: "100%", fontSize: 13, lineHeight: 1.6, resize: "vertical", boxSizing: "border-box" }} />
            : <input {...props(key, numeric)} inputMode={numeric ? "decimal" : undefined} style={{ width: numeric ? 96 : "100%", fontSize: 13 }} />}
        </label>
      ))}
      <button type="button" onClick={edit.onReset} disabled={!edit.edited}
        style={{ justifySelf: "start", fontSize: 12, padding: "4px 10px", background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border)" }}>
        {resetLabel}
      </button>
    </div>
  );
}

function FilmCard({ film, stale, ready, fileName, onMake }: { film?: Film; stale: boolean; ready: boolean; fileName: string; onMake: () => void }) {
  const running = film?.status === "running";
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "start" }}>
        {film?.url && (
          <video key={film.url} src={film.url} controls playsInline preload="metadata" aria-label="만든 홍보 영상"
            style={{ width: 270, maxWidth: "100%", aspectRatio: "9/16", borderRadius: 12, background: "#000" }} />
        )}
        <div style={{ flex: "1 1 260px", display: "grid", gap: 12, justifyItems: "start", fontSize: 14, lineHeight: 1.7 }}>
          <h2 style={{ margin: 0 }}>실제 영상</h2>
          {running && (
            <div role="status" style={{ width: "100%" }}>
              {film.step || "준비 중"}
              <progress max={film.total || 1} value={film.done || 0} style={{ display: "block", width: "100%", marginTop: 6 }} />
              <span style={{ fontSize: 13, ...muted }}>
                {film.url ? "먼저 볼 수 있는 영상입니다. 장면이 실제로 움직이는 영상으로 곧 바뀝니다." : "1분쯤 뒤에 먼저 볼 수 있는 영상이 나오고, 움직이는 영상은 10분 안팎 걸립니다. 다른 탭을 봐도 계속 만들어집니다."}
              </span>
            </div>
          )}
          {film?.status === "error" && <p role="alert" style={{ margin: 0 }}>{film.step || "영상을 만들지 못했습니다."} 다시 만들면 이미 만든 장면은 그대로 씁니다.</p>}
          {film?.status === "done" && (
            <span style={muted}>{stale ? "대본이 바뀌었습니다. 다시 만들면 바뀐 자막과 음성이 들어갑니다. 장면은 그대로 써서 1분 안에 끝납니다." : "세로 1080×1920 MP4이고 자막과 한국어 음성이 들어 있습니다."}</span>
          )}
          {!film && <span style={muted}>{ready ? "아래 대본으로 자막과 한국어 음성이 들어간 세로 영상을 만듭니다." : "대표 이미지가 완성되면 만들 수 있습니다."}</span>}
          <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {film?.url && film.status === "done" && <a href={film.url} download={fileName} className="button-link" style={{ fontSize: 14, padding: "10px 18px", borderRadius: 8, background: "var(--accent)", color: "#fff", textDecoration: "none" }}>MP4 저장</a>}
            {!running && <button type="button" onClick={onMake} disabled={!ready} style={film?.status === "done" && !stale ? { ...smallButton, fontSize: 14, padding: "10px 18px" } : { fontSize: 14, padding: "10px 18px" }}>{film ? "다시 만들기" : "영상 만들기"}</button>}
          </span>
          <span style={{ fontSize: 12, ...muted }}>화면의 사람과 장면은 AI가 만든 것이라 영상에 &quot;AI로 만든 영상&quot;이라고 표시됩니다. 실제 성능을 보여 주는 장면은 직접 찍은 영상으로 바꿔 주세요.</span>
        </div>
      </div>
    </div>
  );
}

const SCORE_FIELDS = [["views", "노출"], ["clicks", "클릭"], ["orders", "주문"], ["spend", "쓴 광고비(원)"]] as const;

/** Numbers of one posted video. The next scripts lean on the way of telling that sold. */
function ScoreCard({ id, product, type, name }: { id: string; product: string; type: string; name: string }) {
  const [score, setScore] = useState<Score>({ product, type, typeName: name, views: "", clicks: "", orders: "", spend: "" });
  const [learned, setLearned] = useState<Learned>({ lines: [] });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    loadScore(id).then((saved) => { if (saved && !gone) setScore(saved); }, () => {});
    learnFromScores().then((found) => { if (!gone) setLearned(found); });
    return () => { gone = true; };
  }, [id]);
  const change = async (key: string, value: string) => {
    const next = { ...score, [key]: value.replace(/\D/g, "") };
    setScore(next);
    await saveScore(id, next).catch(() => setFailed(true));
    setLearned(await learnFromScores());
  };
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h2 style={{ marginBottom: 4 }}>올린 뒤 성과 적기</h2>
      <p style={{ fontSize: 13, margin: "0 0 12px", ...muted }}>이 영상을 올린 광고 화면의 숫자를 옮겨 적으면, 다음에 만들 때 잘 팔린 방식으로 대본을 하나 더 씁니다.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8, fontSize: 13 }}>
        {SCORE_FIELDS.map(([key, label]) => (
          <label key={key} style={{ display: "grid", gap: 4 }}>
            <span style={muted}>{label}</span>
            <input inputMode="numeric" value={score[key] && Number(score[key]).toLocaleString()} onChange={(e) => change(key, e.target.value)} style={{ width: "100%", boxSizing: "border-box" }} />
          </label>
        ))}
      </div>
      {failed && <p role="alert" style={{ fontSize: 13, margin: "10px 0 0" }}>브라우저에 저장하지 못했습니다.</p>}
      {learned.best ? (
        <div style={{ fontSize: 14, lineHeight: 1.7, marginTop: 12 }}>
          <strong>지금까지는 {learned.best.typeName}이 가장 낫습니다.</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: 20, ...muted }}>{learned.lines.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      ) : <p style={{ fontSize: 12, margin: "10px 0 0", ...muted }}>노출 1,000번이나 클릭 100번이 넘어야 판단합니다. 그보다 적으면 우연일 수 있습니다.</p>}
    </div>
  );
}

function ViralCard({ video, busy, onMake }: { video: Viral; busy: boolean; onMake: () => void }) {
  return (
    <li className="card" style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "start" }}>
      <div style={{ width: 110 }}>
        <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.2 }}>{video.multiple ? `${video.multiple >= 10 ? Math.round(video.multiple).toLocaleString() : video.multiple}배` : "-"}</div>
        <div style={{ fontSize: 12, ...muted }}>{video.multiple ? "이 채널의 평소보다" : "평소 조회수를 모름"}</div>
      </div>
      <div style={{ flex: "1 1 300px", display: "grid", gap: 6, fontSize: 14, lineHeight: 1.6 }}>
        <a href={video.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, overflowWrap: "anywhere", color: "inherit" }}>{video.title}</a>
        <span style={{ fontSize: 13, ...muted }}>
          {[video.channel, `${video.views.toLocaleString()}회`, video.duration_sec ? `${video.duration_sec}초` : "", video.published].filter(Boolean).join(" · ")}
        </span>
        <strong>{video.format_name}</strong>
        <ul style={{ margin: 0, paddingLeft: 20 }}>{video.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        <button type="button" onClick={onMake} disabled={busy} style={{ justifySelf: "start", fontSize: 13, padding: "8px 14px", marginTop: 4 }}>이 공식으로 우리 제품 대본 쓰기</button>
      </div>
    </li>
  );
}

const seconds = (edit: Edit) => Number(edit.text.duration) || 0;

const smallButton = {
  fontSize: 12, padding: "4px 10px", whiteSpace: "nowrap", background: "var(--surface-2)", color: "var(--text-secondary)", border: "1px solid var(--border)",
} as const;

function Scene({ number, count, added, role, edit, onMove, onAdd, onRemove }: {
  number: number; count: number; added: boolean; role?: string; edit: Edit; onMove: (step: number) => void; onAdd: () => void; onRemove: () => void;
}) {
  const { text } = edit;
  const empty = !text.text_overlay && !text.narration && !text.description;
  const [editing, setEditing] = useState(empty);
  return (
    <li style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: "14px 0", borderTop: "1px solid var(--border)", alignItems: "start" }}>
      <div style={{ width: 48, fontSize: 13, ...muted }}>{number}컷<br />{seconds(edit)}초</div>
      {editing ? (
        // Own row at full width, so the fields stay usable on a phone.
        <div style={{ flexBasis: "100%", order: 1 }}>
          <EditFields edit={edit} resetLabel={added ? "내용 지우기" : undefined} fields={[
            { key: "duration", label: "길이(초)", numeric: true }, { key: "text_overlay", label: "자막" }, { key: "narration", label: "내레이션", rows: 2 }, { key: "description", label: "화면", rows: 2 },
          ]} />
        </div>
      ) : (
        <div style={{ flex: "1 1 220px", display: "grid", gap: 4, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {role && <span style={{ fontSize: 12, ...muted }}>{role}</span>}
          <strong style={{ fontSize: 16 }}>{text.text_overlay}</strong>
          {text.narration && <span>{text.narration}</span>}
          {(text.description || empty) && <span style={{ fontSize: 13, ...muted }}>{empty ? "내용 없음" : `화면: ${text.description}`}</span>}
        </div>
      )}
      <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
        {[[-1, "↑", "위로"], [1, "↓", "아래로"]].map(([step, icon, label]) => (
          <button key={label} type="button" aria-label={`${number}컷 ${label} 이동`} onClick={() => onMove(Number(step))}
            disabled={number + Number(step) < 1 || number + Number(step) > count} style={smallButton}>{icon}</button>
        ))}
        <EditToggle label={`${number}컷 수정`} open={editing} onToggle={() => setEditing(!editing)} />
        <button type="button" aria-label={`${number}컷 아래에 추가`} title="아래에 새 컷 추가" onClick={onAdd} style={smallButton}>+ 추가</button>
        <button type="button" aria-label={`${number}컷 삭제`} onClick={onRemove} disabled={count === 1} style={smallButton}>삭제</button>
      </div>
    </li>
  );
}

function Caption({ label, edit }: { label: string; edit: Edit }) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <strong style={{ fontSize: 13 }}>{label}</strong>
        <span style={{ display: "flex", gap: 6 }}>
          <EditToggle label={`${label} 캡션 수정`} open={editing} onToggle={() => setEditing(!editing)} />
          <CopyButton text={edit.text.caption} />
        </span>
      </div>
      {editing
        ? <EditFields edit={edit} fields={[{ key: "caption", label: "캡션과 해시태그", rows: 12 }]} />
        : <div style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{edit.text.caption}</div>}
    </div>
  );
}

const drawSlide = (element: HTMLElement) => drawSquare(element, 1080);

function SlideArt({ ref, slide, text, url }: { ref?: Ref<HTMLDivElement>; slide: any; text: Text; url?: string }) {
  return (
    <div ref={ref} style={{
      position: "relative", aspectRatio: "1/1", overflow: "hidden", color: "#fff",
      background: `linear-gradient(135deg, ${slide.color_primary}, #1a1a2e)`,
    }}>
      {url && (
        // A background, not <img>: html2canvas ignores object-fit and would stretch non-square photos.
        <div style={{ position: "absolute", inset: 0, backgroundImage: `url("${url}")`, backgroundSize: "cover", backgroundPosition: "center" }} />
      )}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, rgba(0,0,0,0.72), rgba(0,0,0,0.35) 45%, rgba(0,0,0,0) 75%)" }} />
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, padding: 20, wordBreak: "keep-all", overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
        <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.3, marginBottom: 8 }}>{text.headline}</div>
        <div style={{ fontSize: 14, lineHeight: 1.5 }}>{text.body}</div>
      </div>
    </div>
  );
}

function Slide({ slide, edit, image, photos, choice, onChoose }: {
  slide: any; edit: Edit; image?: ImageState; photos: Photo[]; choice: string; onChoose: (value: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);

  const download = async () => {
    if (!ref.current) return;
    setSaving(true);
    try {
      downloadFile((await drawSlide(ref.current)).toDataURL("image/png"), `slide-${slide.slide_number}.png`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <SlideArt ref={ref} slide={slide} text={edit.text} url={image?.url} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6, fontSize: 12, ...muted }}>
        <span>
          {slide.slide_number}장
          {image?.status === "loading" && " · 이미지 생성 중"}
          {image?.status === "error" && " · 이미지 생성 실패"}
        </span>
        <span style={{ display: "flex", gap: 6 }}>
          <EditToggle label={`${slide.slide_number}장 문구 수정`} open={editing} onToggle={() => setEditing(!editing)} />
          <button onClick={download} disabled={saving || image?.status === "loading"} style={{ fontSize: 12, padding: "4px 10px" }}>
            {saving ? "저장 중" : "PNG 저장"}
          </button>
        </span>
      </div>
      {editing && <EditFields edit={edit} fields={[{ key: "headline", label: "제목" }, { key: "body", label: "본문", rows: 3 }]} />}
      {photos.length > 0 && (
        <select aria-label={`${slide.slide_number}장 이미지 선택`} value={choice} onChange={(e) => onChoose(e.target.value)}
          style={{ width: "100%", marginTop: 6, fontSize: 12 }}>
          {photos.map((p, i) => <option key={p.id} value={p.id}>사진 {i + 1} · {p.name}</option>)}
          <option value="ai">AI 이미지</option>
        </select>
      )}
    </div>
  );
}

export default function PromoStudio({ sharedKeyword }: PromoStudioProps) {
  const [product, setProduct] = useState("");
  const [platform, setPlatform] = useState("instagram_reels");
  const [usps, setUsps] = useState("");
  const [price, setPrice] = useState("");
  const [section, setSection] = useState("video");

  const [trends, setTrends] = useState<any>(null);
  const [viral, setViral] = useState<Viral[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [carousels, setCarousels] = useState<any[]>([]);
  const [imageJobs, setImageJobs] = useState<ImageJob[]>([]);
  const [images, setImages] = useState<Record<string, ImageState>>({});
  const [status, setStatus] = useState<Record<string, Status>>({ trend: "idle", viral: "idle", video: "idle", image: "idle" });
  const [videoIdx, setVideoIdx] = useState(0);
  const [imageIdx, setImageIdx] = useState(0);
  const runId = useRef(0);
  const [resultName, setResultName] = useState("");
  const [restored, setRestored] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [resultId, setResultId] = useState("");
  const [createdAt, setCreatedAt] = useState(0);
  const [items, setItems] = useState<SavedItem[]>([]);
  const resultIdRef = useRef("");
  resultIdRef.current = resultId;
  const filmWanted = useRef("");
  const mounted = useRef(false);
  const [exportState, setExportState] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const importInput = useRef<HTMLInputElement>(null);
  const exportArea = useRef<HTMLDivElement>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [formulaError, setFormulaError] = useState(false);

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [edits, setEdits] = useState<Record<string, Text>>({});
  // Scenes per script: indexes into the original scenes, or ids from ADDED_SCENE up for new ones.
  const [orders, setOrders] = useState<Record<number, number[]>>({});
  const [beforeRemoval, setBeforeRemoval] = useState<Record<number, number[]>>({});
  const nextScene = useRef(ADDED_SCENE);
  const [films, setFilms] = useState<Record<number, Film>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const photosRef = useRef<Photo[]>([]);
  photosRef.current = photos;
  // Only results opened from a file have these; other AI images stay on the server.
  const [imageFiles, setImageFiles] = useState<ImageFiles>({});
  const imageUrls = useRef<string[]>([]);

  useEffect(() => () => {
    mounted.current = false;
    runId.current += 1;
    [...photosRef.current.map((p) => p.url), ...imageUrls.current].forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const show = (id: string, result: Result, savedPhotos: SavedPhoto[], files: ImageFiles = {}) => {
    runId.current += 1;
    [...photosRef.current.map((p) => p.url), ...imageUrls.current].forEach((url) => URL.revokeObjectURL(url));
    const fromFiles = Object.entries(files).map(([role, file]) => [role, { status: "done" as Status, url: URL.createObjectURL(file) }] as const);
    imageUrls.current = fromFiles.map(([, image]) => image.url);
    setImageFiles(files);
    setPhotos(savedPhotos.map((p) => ({ ...p, url: URL.createObjectURL(p.file) })));
    setPhotoError("");
    setResultId(id); setCreatedAt(result.createdAt);
    setProduct(result.resultName || result.product); setPlatform(result.platform); setUsps(result.usps); setPrice(result.price); setSection(result.section);
    setTrends(result.trends); setViral(result.viral || []); setVideos(result.videos); setCarousels(result.carousels); setImageJobs(result.imageJobs);
    setVideoIdx(result.videoIdx); setImageIdx(result.imageIdx); setResultName(result.resultName);
    setChoices(result.choices); setEdits(result.edits); setOrders(result.orders); setBeforeRemoval(result.beforeRemoval); setFilms(result.films || {});
    nextScene.current = result.nextScene;

    // Requests do not survive leaving the page, so nothing restored can still be loading.
    const settle = (value: Status, done: boolean): Status => (value === "loading" ? (done ? "done" : "error") : value);
    setInterrupted(result.interrupted || Object.values(result.status).includes("loading"));
    setStatus({
      trend: settle(result.status.trend, !!result.trends),
      viral: settle(result.status.viral || "idle", !!result.viral?.length),
      video: settle(result.status.video, result.videos.length > 0),
      image: settle(result.status.image, result.carousels.length > 0),
    });
    setImages({
      ...Object.fromEntries(Object.entries(result.images).map(([role, image]) => [role, { ...image, status: settle(image.status, false) }])),
      ...Object.fromEntries(fromFiles),
    });
    setRestored(true);
  };

  const showBlank = (keyword = "") => show(newId(), { ...blankResult(), product: keyword }, []);

  const openResult = async (id: string) => {
    setRestored(false);
    try {
      const [result, savedPhotos, files] = await Promise.all([
        load<Result>(RESULT_KEY + id), load<SavedPhoto[]>(PHOTOS_KEY + id), load<ImageFiles>(IMAGES_KEY + id),
      ]);
      if (!mounted.current) return;
      if (result) show(id, result, savedPhotos || [], files);
      else showBlank();
    } catch {
      if (!mounted.current) return;
      setSaveFailed(true);
      setRestored(true);
    }
  };

  const removeResult = async (item: SavedItem) => {
    if (!window.confirm(`"${item.name || "이름 없음"}" 결과를 삭제할까요? 수정한 문구와 올린 사진도 함께 지워지며 되돌릴 수 없습니다.`)) return;
    const rest = items.filter((other) => other.id !== item.id);
    // Stop saving the open result first, so it is not written back after the delete.
    if (item.id === resultId) setRestored(false);
    try {
      await remove(...keysOf(item.id));
    } catch {
      setSaveFailed(true);
      setRestored(true);
      return;
    }
    if (!mounted.current) return;
    setItems(rest);
    if (item.id !== resultId) return;
    if (rest.length > 0) openResult(rest[0].id);
    else showBlank();
  };

  useEffect(() => {
    let cancelled = false;
    mounted.current = true;
    loadSaved().then(({ items: found, current }) => {
      if (cancelled) return;
      setItems(found);
      // A keyword newly sent from another tab starts its own result.
      if (sharedKeyword && sharedKeyword !== current?.keyword) showBlank(sharedKeyword);
      else if (current && found.some((item) => item.id === current.id)) openResult(current.id);
      else showBlank();
    }).catch(() => {
      if (cancelled) return;
      setSaveFailed(true);
      showBlank(sharedKeyword);
    });
    return () => { cancelled = true; };
  }, []);

  const currentResult = (): Result => ({
    createdAt, product, platform, usps, price, section, trends, viral, videos, carousels, imageJobs, images, status,
    videoIdx, imageIdx, resultName, interrupted, choices, edits, orders, beforeRemoval, nextScene: nextScene.current, films,
  });

  // An untouched blank form is not worth keeping.
  const worthSaving = !!nameOf({ resultName, product }) || photos.length > 0;

  useEffect(() => {
    if (!restored) return;
    const name = nameOf({ resultName, product });
    setItems((prev) => {
      const old = prev.find((item) => item.id === resultId);
      if (!worthSaving) return old ? prev.filter((item) => item !== old) : prev;
      if (!old) return [{ id: resultId, name, createdAt }, ...prev];
      return old.name === name ? prev : prev.map((item) => (item === old ? { ...item, name } : item));
    });
    (worthSaving ? save(RESULT_KEY + resultId, currentResult()) : remove(...keysOf(resultId))).catch(() => setSaveFailed(true));
  }, [restored, worthSaving, resultId, createdAt, product, platform, usps, price, section, trends, viral, videos, carousels, imageJobs, images, status,
    videoIdx, imageIdx, resultName, interrupted, choices, edits, orders, beforeRemoval, films]);

  useEffect(() => {
    if (!restored) return;
    save(CURRENT_KEY, { id: resultId, keyword: sharedKeyword }).catch(() => setSaveFailed(true));
  }, [restored, resultId, sharedKeyword]);

  useEffect(() => {
    if (!restored || !worthSaving) return;
    save(PHOTOS_KEY + resultId, photos.map(({ id, name, file }) => ({ id, name, file }))).catch(() => setSaveFailed(true));
  }, [restored, worthSaving, resultId, photos]);

  useEffect(() => {
    if (!restored || !worthSaving || Object.keys(imageFiles).length === 0) return;
    save(IMAGES_KEY + resultId, imageFiles).catch(() => setSaveFailed(true));
  }, [restored, worthSaving, resultId, imageFiles]);

  const addPhotos = async (files: File[]) => {
    const room = MAX_PHOTOS - photos.length;
    const picked = files.slice(0, room);
    const read = await Promise.all(picked.map(readPhoto));
    const failed = picked.filter((_, i) => !read[i]).map((f) => f.name);
    setPhotos((prev) => [...prev, ...read.filter((p): p is Photo => p !== null)].slice(0, MAX_PHOTOS));
    setPhotoError([
      failed.length > 0 && `열 수 없는 파일: ${failed.join(", ")}. JPG, PNG, WebP로 올려 주세요.`,
      files.length > room && `사진은 최대 ${MAX_PHOTOS}장까지 쓸 수 있어 나머지는 제외했습니다.`,
    ].filter(Boolean).join(" "));
  };

  const removePhoto = (photo: Photo) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    URL.revokeObjectURL(photo.url);
  };

  const renderImages = async (jobs: ImageJob[], name: string, hero = "") => {
    const run = runId.current;
    setImages((prev) => ({ ...prev, ...Object.fromEntries(jobs.map((j) => [j.role, { status: "loading" as Status }])) }));
    // Every picture shows the product of the first one, or of the seller's photo.
    let reference = photosRef.current[0] ? await pictureForServer(photosRef.current[0].url).catch(() => "") : "";
    if (!reference && !jobs.some((j) => j.role === "hero")) reference = images.hero?.url || "";
    for (const job of jobs) {
      let result: ImageState = { status: "error" };
      try {
        if (job.role === "hero" && !reference && hero) {
          result = { status: "done", url: hero };
          reference = hero;
          if (run !== runId.current) return;
          setImages((prev) => ({ ...prev, [job.role]: result }));
          continue;
        }
        const img = await post("/content/image/generate", { prompt: job.prompt, edit_prompt: job.edit_prompt, reference, width: 1024, height: 1024, product_name: name });
        if (img.url) {
          result = { status: "done", url: img.url };
          reference ||= img.url;
        }
      } catch {}
      if (run !== runId.current) return;
      setImages((prev) => ({ ...prev, [job.role]: result }));
    }
  };

  const busy = Object.values(status).includes("loading");
  const started = Object.values(status).some((s) => s !== "idle");
  const locked = !restored || busy || Object.values(images).some((i) => i.status === "loading");

  /** What the seller entered here or on the product tab, with the brand and what earlier ads taught. */
  const factsFor = async (name: string) => {
    // The detail page's strategy is used when there is one, so that both tell the buyer the same thing.
    const [content, brand, learned] = await Promise.all([resultFor(name), brandFacts(), learnFromScores()]);
    const facts = {
      product_name: name,
      usps: usps.trim() ? usps.split(",").map((u) => u.trim()).filter(Boolean) : content?.info.usps || [],
      price: Number(price.replace(/\D/g, "")) || content?.info.price || 0,
      specs: content?.info.specs || {},
    };
    const strategy = content?.strategy || await post("/content/strategy", facts).catch(() => null);
    return { content, learned, body: { ...facts, platform, brand, learned: learned.lines, plan: strategy?.plan } };
  };

  /** One more script in a formula that spread. `basis` is the real video it comes from. */
  const addFromFormula = async (body: any, format: string, place: number, current: () => boolean, basis?: Viral) => {
    const data = await post("/promotion/video/from-formula", { ...body, format, letter: String.fromCharCode(65 + place) });
    if (current()) setVideos((prev) => [...prev, { ...data, basis, learned: !basis }]);
  };

  const makeFromViral = async (source: Viral) => {
    const name = resultName || product.trim();
    if (!name || locked || exporting || importing) return;
    const run = runId.current;
    const current = () => run === runId.current;
    setStatus((prev) => ({ ...prev, viral: "loading" }));
    setSection("video");
    try {
      const { body } = await factsFor(name);
      await addFromFormula({ ...body, trend_titles: [source.title] }, source.format, videos.length, current, source);
      if (current()) setVideoIdx(videos.length);
    } catch {
      if (current()) setFormulaError(true);
    }
    if (current()) setStatus((prev) => ({ ...prev, viral: "done" }));
  };

  const generateAll = async () => {
    const name = product.trim();
    if (!name || busy || exporting || importing || !restored) return;
    const run = ++runId.current;
    setResultName(name); setInterrupted(false);
    // Keep the finished result and put the new one beside it.
    filmWanted.current = resultId;
    if (started) {
      filmWanted.current = newId();
      setResultId(filmWanted.current);
      setCreatedAt(Date.now());
    }
    const current = () => run === runId.current;
    const mark = (key: string, value: Status) => setStatus((prev) => ({ ...prev, [key]: value }));

    setFormulaError(false);
    setTrends(null); setViral([]); setVideos([]); setCarousels([]); setImages({}); setImageFiles({}); setImageJobs([]); setChoices({}); setEdits({}); setOrders({}); setBeforeRemoval({}); setFilms({});
    setVideoIdx(0); setImageIdx(0);
    setStatus({ trend: "loading", viral: "loading", video: "loading", image: "loading" });

    // Photos kept in the brand folder for this product.
    if (photosRef.current.length === 0) {
      const kept = await Promise.all((await brandPhotos(name)).slice(0, MAX_PHOTOS).map((p) => readPhoto(new File([p.file], p.name, { type: p.file.type }))));
      if (!current()) return;
      const found = kept.filter((p): p is Photo => p !== null);
      photosRef.current = found;
      setPhotos(found);
    }

    let titles: string[] = [];
    try {
      const data = await post("/promotion/trends", { keyword: name, platform });
      if (!current()) return;
      titles = data.top_videos.map((v: any) => v.title);
      setTrends(data);
      mark("trend", "done");
    } catch {
      if (!current()) return;
      mark("trend", "error");
    }

    const spreading: Promise<Viral[]> = post("/promotion/viral", { keyword: name }).then((data) => data.videos, () => []);
    spreading.then((found) => { if (current()) setViral(found); });

    const { content, learned, body: known } = await factsFor(name);
    if (!current()) return;
    const body = { ...known, trend_titles: titles };

    // Alternate so the first script and first carousel both appear early.
    const made = { video: 0, image: 0 };
    for (let i = 0; i < VARIANTS; i++) {
      try {
        const data = await post("/promotion/video/generate", { ...body, variant_index: i });
        if (!current()) return;
        made.video += 1;
        setVideos((prev) => [...prev, data]);
      } catch {}
      if (!current()) return;
      if (i === VARIANTS - 1) mark("video", made.video ? "done" : "error");

      try {
        const data = await post("/promotion/image/generate", { ...body, variant_index: i });
        if (!current()) return;
        made.image += 1;
        setCarousels((prev) => [...prev, data]);
        if (data.images.length) {
          setImageJobs(data.images);
          // Own photos replace AI images, which are slow and only approximate the product.
          if (photosRef.current.length === 0) renderImages(data.images, name, content?.thumbnailVariants?.find((v: any) => v.generated_image?.url)?.generated_image.url);
        }
      } catch {}
      if (!current()) return;
    }
    mark("image", made.image ? "done" : "error");

    // The seller's own numbers come before what works for others.
    const found = await spreading;
    if (!current()) return;
    // A formula unlike the three standard scripts gives the seller something new to compare.
    const basis = learned.best ? undefined : found.find((v) => !["empathy", "review", "list"].includes(v.format)) || found.find((v) => v.format !== "empathy") || found[0];
    const format = learned.best?.type || basis?.format;
    if (format && made.video) await addFromFormula(body, format, made.video, current, basis).catch(() => { if (current()) setFormulaError(true); });
    if (!current()) return;
    mark("viral", found.length ? "done" : "error");
  };

  const missingImages = imageJobs.filter((job) => images[job.role]?.status !== "done");
  const video = videos[videoIdx];
  const carousel = carousels[imageIdx];
  const editOf = (key: string, original: Text): Edit => ({
    text: edits[key] || original,
    edited: key in edits,
    onEdit: (value) => setEdits((prev) => ({ ...prev, [key]: value })),
    onReset: () => setEdits(({ [key]: _, ...rest }) => rest),
  });
  const scenesOf = (index: number) => {
    const original: any[] = videos[index]?.script.scenes || [];
    return (orders[index] || original.map((_, i) => i)).map((id) => {
      const s = original[id] || BLANK_SCENE;
      return {
        id,
        edit: editOf(`scene-${index}-${id}`, {
          duration: String(s.duration_sec), text_overlay: s.text_overlay || "", narration: s.narration || "", description: s.description || "",
        }),
      };
    });
  };
  const scriptText = (list: { edit: Edit }[]) => list.map(({ edit }, i) =>
    `[${i + 1}컷 ${seconds(edit)}초]\n화면: ${edit.text.description}\n자막: ${edit.text.text_overlay}\n내레이션: ${edit.text.narration || "-"}`).join("\n\n");
  const totalOf = (list: { edit: Edit }[]) => Math.round(list.reduce((sum, { edit }) => sum + seconds(edit), 0) * 10) / 10;
  const originalScenes: any[] = video?.script.scenes || [];
  const scenes = scenesOf(videoIdx);
  const order = scenes.map(({ id }) => id);

  const filmScript = (index: number) => JSON.stringify(scenesOf(index).map(({ edit }) => [edit.text.duration, edit.text.text_overlay, edit.text.narration]));
  const filmPicture = photos[0]?.url || images.hero?.url;
  const setFilm = (id: string, index: number, change: Film) => {
    if (resultIdRef.current === id) setFilms((prev) => ({ ...prev, [index]: { ...prev[index], ...change } }));
  };
  const makeFilm = async (index: number) => {
    if (!filmPicture || !scenesOf(index).length) return;
    const id = resultId;
    const script = filmScript(index);
    setFilms((prev) => ({ ...prev, [index]: { status: "running", step: "준비 중", url: prev[index]?.url, script } }));
    try {
      const job = await post("/promotion/video/render", {
        product_name: resultName || product, reference: await pictureForServer(filmPicture),
        scenes: scenesOf(index).map(({ edit }) => ({ duration: seconds(edit), text: edit.text.text_overlay, narration: edit.text.narration })),
      });
      setFilm(id, index, { status: "running", job: job.id });
    } catch (error) {
      setFilm(id, index, { status: "error", job: undefined, step: String(error).includes("503") ? "이 컴퓨터에 영상을 만드는 AI가 없습니다." : "영상을 만들지 못했습니다. 서버가 켜져 있는지 확인해 주세요." });
    }
  };

  // The server keeps working after a refresh, so ask it about every unfinished video.
  const runningFilms = Object.entries(films).filter(([, film]) => film.status === "running" && film.job).map(([index, film]) => `${index}:${film.job}`).join(",");
  useEffect(() => {
    if (!runningFilms) return;
    const id = resultId;
    const timer = setInterval(() => runningFilms.split(",").forEach(async (entry) => {
      const [index, job] = entry.split(":");
      const res = await fetch(`/api/v1/promotion/video/render/${job}`).catch(() => null);
      if (res?.status === 404) return setFilm(id, Number(index), { status: "error", job: undefined, step: "서버가 다시 켜져서 만들던 영상이 멈췄습니다." });
      if (!res?.ok) return;
      const now = await res.json();
      setFilm(id, Number(index), {
        status: now.status, done: now.done, total: now.total, ...(now.url && { url: now.url }),
        step: now.status === "error" ? "영상을 만들지 못했습니다." : now.step, job: now.status === "running" ? job : undefined,
      });
    }), 3000);
    return () => clearInterval(timer);
  }, [runningFilms, resultId]);

  // The first script becomes a video by itself as soon as there is a picture of the product.
  const autoFilm = restored && !busy && status.video === "done" && videos.length > 0 && !!filmPicture
    && !Object.values(images).some((i) => i.status === "loading") && Object.keys(films).length === 0 && filmWanted.current === resultId;
  useEffect(() => {
    if (!autoFilm) return;
    filmWanted.current = "";
    makeFilm(0);
  }, [autoFilm]);

  const slidesOf = (index: number) => (carousels[index]?.slides || []).map((slide: any, i: number) => {
    const key = `${index}-${slide.slide_number}`;
    const chosen = choices[key] === "ai" ? undefined : photos.find((p) => p.id === choices[key]) || photos[i % photos.length];
    return {
      key, slide, chosen,
      image: chosen ? { status: "done" as Status, url: chosen.url } : images[slide.image_role],
      edit: editOf(`slide-${key}`, { headline: slide.headline, body: slide.body }),
    };
  });
  const changeOrder = (next?: number[], undo?: number[]) => {
    const set = (prev: Record<number, number[]>, value?: number[]) => {
      const { [videoIdx]: _, ...rest } = prev;
      return value ? { ...rest, [videoIdx]: value } : rest;
    };
    setOrders((prev) => set(prev, next));
    setBeforeRemoval((prev) => set(prev, undo));
  };
  const moveScene = (from: number, step: number) => {
    const next = [...order];
    [next[from], next[from + step]] = [next[from + step], next[from]];
    changeOrder(next);
  };
  const captions = [
    ...videos.map((v: any) => ({ label: `영상 ${v.variant} · ${typeName(v)}`, text: v.caption.caption })),
    ...carousels.map((v: any) => ({ label: `캐러셀 ${v.variant} · ${v.template_name}`, text: v.caption.caption })),
  ];

  const exportResult = async () => {
    if (!exportArea.current) return;
    setExportState("준비 중");
    try {
      const files: Record<string, Uint8Array> = {};
      const addText = (name: string, blocks: string[]) => {
        if (blocks.length > 0) files[name] = textBytes(blocks.join("\n\n\n"));
      };
      addText("영상 대본.txt", videos.map((v, i) => {
        const list = scenesOf(i);
        return `■ 영상 ${v.variant} · ${typeName(v)} (${totalOf(list)}초, ${list.length}컷)\n\n${scriptText(list)}`;
      }));
      addText("캡션.txt", captions.map((c) => `■ ${c.label}\n\n${editOf(`caption-${c.label}`, { caption: c.text }).text.caption}`));
      addText("캐러셀 문구.txt", carousels.map((v, i) => `■ 캐러셀 ${v.variant} · ${v.template_name}\n\n${
        slidesOf(i).map(({ slide, edit }: any) => `[${slide.slide_number}장]\n${edit.text.headline}\n${edit.text.body}`).join("\n\n")}`));

      for (const [index, film] of Object.entries(films)) {
        if (film.status !== "done" || !film.url) continue;
        const data = await fetch(film.url).then((res) => (res.ok ? res.arrayBuffer() : null), () => null);
        if (data) files[`영상 ${videos[Number(index)]?.variant}.mp4`] = new Uint8Array(data);
      }

      Object.assign(files, await restoreFiles(currentResult(), photos));

      await document.fonts.ready;
      const slides = Array.from(exportArea.current.children) as HTMLElement[];
      for (const [i, slide] of slides.entries()) {
        setExportState(`이미지 ${i + 1}/${slides.length}`);
        const canvas = await drawSlide(slide.firstElementChild as HTMLElement);
        files[slide.dataset.file!] = await pngBytes(canvas);
      }

      const day = new Date(createdAt);
      await downloadZip(files, `${safeName(resultName)}_홍보콘텐츠_${day.getMonth() + 1}월${day.getDate()}일.zip`);
      setExportState("");
    } catch (error) {
      console.error("export failed", error);
      setExportState("failed");
    }
  };
  const exporting = exportState !== "" && exportState !== "failed";

  const importResult = async (file: File) => {
    setImportError(""); setImporting(true);
    try {
      const { result, photos: imported, imageFiles: files } = await readExport(file);
      // Images missing from the file may still be on this server. If not, they can be generated again.
      await Promise.all(Object.entries(result.images).map(async ([role, image]) => {
        if (files[role]) return;
        const found = await fetch(image.url!, { method: "HEAD" }).then((res) => res.ok, () => false);
        if (!found) result.images[role] = { status: "error" };
      }));
      await Promise.all(Object.entries(result.films).map(async ([index, film]) => {
        const found = await fetch(film.url!, { method: "HEAD" }).then((res) => res.ok, () => false);
        if (!found) delete result.films[Number(index)];
      }));
      if (mounted.current) show(newId(), result, imported, files);
    } catch (error) {
      if (!(error instanceof ImportError)) console.error("import failed", error);
      setImportError(error instanceof ImportError ? error.message : "파일을 불러오지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, marginBottom: 4, fontWeight: 700 }}>홍보 콘텐츠 생성</h2>
        <p style={{ fontSize: 13, margin: 0, ...muted }}>
          평소보다 크게 뜬 실제 영상을 찾아 왜 떴는지 분석하고, 그 공식으로 우리 제품의 영상, 대본, 이미지 캐러셀, 캡션을 새로 만듭니다. 올린 뒤 성과를 적으면 다음 대본에 반영됩니다.
        </p>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>{items.length > 0 ? `저장된 결과 ${items.length}개` : restored ? "저장된 결과가 없습니다" : "저장된 결과"}</h2>
          <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={exportResult} disabled={locked || exporting || importing || videos.length + carousels.length === 0} style={{ ...smallButton, fontSize: 13, padding: "6px 14px" }}>
              {exporting ? `내보내는 중 · ${exportState}` : "열린 결과 내보내기 (ZIP)"}
            </button>
            <button type="button" onClick={() => importInput.current?.click()} disabled={locked || exporting || importing} style={{ ...smallButton, fontSize: 13, padding: "6px 14px" }}>
              {importing ? "불러오는 중" : "ZIP 불러오기"}
            </button>
            <input ref={importInput} type="file" accept=".zip,application/zip" aria-label="내보낸 ZIP 파일" tabIndex={-1}
              style={{ position: "absolute", width: 0, height: 0, opacity: 0 }}
              onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) importResult(file); }} />
            <button type="button" onClick={() => showBlank()} disabled={locked || exporting || importing || !worthSaving} style={{ fontSize: 13, padding: "6px 14px" }}>+ 새 제품</button>
          </span>
        </div>
        {exportState === "failed" && <p role="alert" style={{ fontSize: 13, margin: "0 0 12px" }}>파일로 내보내지 못했습니다. 다시 시도해 주세요.</p>}
        {importError && <p role="alert" style={{ fontSize: 13, margin: "0 0 12px" }}>{importError}</p>}
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", gap: 8, flexWrap: "wrap", maxHeight: 180, overflowY: "auto" }}>
          {items.map((item) => {
            const open = item.id === resultId;
            const label = item.name || "이름 없음";
            return (
              <li key={item.id} style={{ display: "flex", maxWidth: "100%", borderRadius: 8, overflow: "hidden", border: `1px solid ${open ? "var(--accent)" : "var(--border)"}` }}>
                <button type="button" aria-current={open || undefined} onClick={() => !open && openResult(item.id)} disabled={(locked || exporting || importing) && !open}
                  style={{ minWidth: 0, textAlign: "left", fontSize: 13, padding: "6px 12px", borderRadius: 0, border: "none", background: open ? "var(--accent)" : "var(--surface-2)", color: open ? "#fff" : "var(--text-secondary)" }}>
                  <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
                  <span style={{ display: "block", fontSize: 11, fontWeight: 400 }}>
                    {new Date(item.createdAt).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </button>
                <button type="button" aria-label={`${label} 결과 삭제`} onClick={() => removeResult(item)} disabled={locked || exporting || importing}
                  style={{ fontSize: 12, padding: "6px 10px", borderRadius: 0, border: "none", background: "var(--surface-2)", color: "var(--text-secondary)" }}>삭제</button>
              </li>
            );
          })}
        </ul>
        {restored && locked && <p style={{ fontSize: 12, margin: "10px 0 0", ...muted }}>생성이 끝나면 다른 결과를 열 수 있습니다.</p>}
      </div>

      <BrandFolder product={product} />

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, alignItems: "end", fontSize: 13 }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={muted}>제품명</span>
            <input placeholder="예: 무선 블루투스 이어폰" value={product} onChange={(e) => setProduct(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && generateAll()} style={{ width: "100%" }} />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={muted}>제품 장점 (쉼표로 구분, 선택)</span>
            <input placeholder="예: 방수, 가벼운 무게" value={usps} onChange={(e) => setUsps(e.target.value)} style={{ width: "100%" }} />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={muted}>가격 (선택)</span>
            <input inputMode="numeric" placeholder="예: 29900" value={price} onChange={(e) => setPrice(e.target.value)} style={{ width: "100%" }} />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={muted}>플랫폼</span>
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ width: "100%" }}>
              {Object.entries(PLATFORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <button onClick={generateAll} disabled={busy || exporting || importing || !restored || !product.trim()}>{busy ? "생성 중..." : "콘텐츠 생성"}</button>
        </div>
        <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--border)", fontSize: 13 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <button type="button" onClick={() => fileInput.current?.click()} disabled={!restored || photos.length >= MAX_PHOTOS}
              style={{ fontSize: 13, padding: "6px 14px", background: "var(--surface-2)", color: "var(--text-secondary)", border: "1px solid var(--border)" }}>
              제품 사진 추가
            </button>
            <input ref={fileInput} type="file" accept="image/*" multiple aria-label="제품 사진 파일"
              style={{ position: "absolute", width: 0, height: 0, opacity: 0 }} tabIndex={-1}
              onChange={(e) => { addPhotos(Array.from(e.target.files || [])); e.target.value = ""; }} />
            <span style={muted}>캐러셀에 AI 이미지 대신 들어가고, 첫 사진의 제품으로 영상을 만듭니다. 최대 {MAX_PHOTOS}장, 가운데를 기준으로 정사각형으로 잘립니다.</span>
          </div>
          {photoError && <p role="alert" style={{ margin: "8px 0 0" }}>{photoError}</p>}
          {photos.length > 0 && (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
              {photos.map((p, i) => (
                <div key={p.id} style={{ display: "grid", gap: 4, justifyItems: "center" }}>
                  <img src={p.url} alt={`제품 사진 ${i + 1}: ${p.name}`} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 8 }} />
                  <button type="button" aria-label={`사진 ${i + 1} 삭제`} onClick={() => removePhoto(p)}
                    style={{ fontSize: 12, padding: "2px 8px", background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border)" }}>삭제</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {started && (
        <>
          <p style={{ fontSize: 13, margin: "0 0 16px", ...muted }}>
            {resultName && <strong>{resultName} 결과입니다. </strong>}
            AI가 쓴 문구와 이미지는 실제 제품과 다를 수 있습니다. 게시하기 전에 기능 설명이 사실인지 확인하세요.
          </p>
          {interrupted && (
            <p role="status" style={{ fontSize: 13, margin: "0 0 16px" }}>
              생성 중에 페이지를 벗어나 그때까지 만든 것만 남아 있습니다. 전부 만들려면 다시 생성해 주세요. 지금 내용은 저장된 결과에 그대로 남습니다.
            </p>
          )}
          {saveFailed && (
            <p role="alert" style={{ fontSize: 13, margin: "0 0 16px" }}>
              브라우저에 저장하지 못했습니다. 새로고침하면 내용이 사라질 수 있으니 필요한 문구는 복사해 두세요.
            </p>
          )}
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 20, borderBottom: "1px solid var(--border)", paddingBottom: 8 }}>
            {[["video", "영상"], ["image", "이미지 캐러셀"], ["trend", "뜨는 영상 분석"], ["caption", "캡션/해시태그"]].map(([key, label]) => (
              <button key={key} onClick={() => setSection(key)} style={{
                background: section === key ? "var(--accent)" : "transparent",
                color: section === key ? "#fff" : "var(--text-secondary)",
                fontSize: 13, padding: "6px 14px", border: "none", borderRadius: 6,
              }}>{label}{status[key] === "loading" || (key === "trend" && status.viral === "loading") ? " …" : ""}</button>
            ))}
          </div>

          {section === "video" && (
            <>
              <Progress status={status.video} done={videos.length} />
              <Notice status={video ? "done" : status.video} loading="첫 대본을 쓰고 있습니다. 보통 1분 안에 나옵니다." error="대본을 만들지 못했습니다. 다시 생성해 주세요." />
              {status.viral === "loading" && status.video === "done" && <p role="status" style={{ fontSize: 13, margin: "0 0 12px", ...muted }}>잘되는 영상의 공식으로 대본을 하나 더 쓰고 있습니다.</p>}
              {formulaError && <p role="alert" style={{ fontSize: 13, margin: "0 0 12px" }}>뜨는 영상의 공식으로 쓰는 대본을 만들지 못했습니다. &quot;뜨는 영상 분석&quot;에서 다시 만들 수 있습니다.</p>}
              {video && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
                    <VariantTabs labels={videos.map((v: any) => `${v.variant} · ${typeName(v)}`)} selected={videoIdx} onSelect={setVideoIdx} />
                    <SourceBadge source={video.source} />
                  </div>
                  {video.why && (
                    <p style={{ fontSize: 14, lineHeight: 1.7, margin: "0 0 16px" }}>
                      {video.basis
                        ? <><a href={video.basis.url} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>{video.basis.title}</a>{video.basis.multiple ? ` 영상이 평소보다 ${video.basis.multiple.toLocaleString()}배 떴습니다.` : " 영상을 참고했습니다."} </>
                        : video.learned ? "지난 성과가 가장 좋았던 방식입니다. " : ""}
                      {video.why}{video.basis && " 순서만 참고했고 문구와 장면은 모두 우리 제품으로 새로 썼습니다."}
                    </p>
                  )}
                  <FilmCard film={films[videoIdx]} stale={!!films[videoIdx]?.script && films[videoIdx].script !== filmScript(videoIdx)} ready={!!filmPicture && restored}
                    fileName={`${safeName(resultName)}_영상_${video.variant}.mp4`} onMake={() => makeFilm(videoIdx)} />
                  <div className="card">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <h2 style={{ margin: 0 }}>{totalOf(scenes)}초 · {scenes.length}컷</h2>
                      <span style={{ display: "flex", gap: 6 }}>
                        {beforeRemoval[videoIdx] && (
                          <button type="button" onClick={() => changeOrder(beforeRemoval[videoIdx])} style={smallButton}>삭제 취소</button>
                        )}
                        {(order.length !== originalScenes.length || order.some((id, i) => id !== i)) && (
                          <button type="button" title="추가한 컷은 빼고, 삭제하거나 옮긴 컷은 되돌립니다" onClick={() => changeOrder()} style={smallButton}>원래 구성으로</button>
                        )}
                        <CopyButton text={scriptText(scenes)} />
                      </span>
                    </div>
                    <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
                      {scenes.map(({ id, edit }, i) => (
                        <Scene key={`${videoIdx}-${id}`} number={i + 1} count={scenes.length} added={id >= ADDED_SCENE} role={originalScenes[id]?.role} edit={edit}
                          onMove={(step) => moveScene(i, step)}
                          onAdd={() => changeOrder([...order.slice(0, i + 1), nextScene.current++, ...order.slice(i + 1)])}
                          onRemove={() => changeOrder(order.filter((other) => other !== id), order)} />
                      ))}
                    </ol>
                  </div>
                  <ScoreCard key={`${resultId}:${videoIdx}`} id={`${resultId}:${videoIdx}`} product={resultName} type={video.video_type} name={typeName(video)} />
                </>
              )}
            </>
          )}

          {section === "image" && (
            <>
              <Progress status={status.image} done={carousels.length} />
              <Notice status={carousel ? "done" : status.image} loading="첫 캐러셀을 쓰고 있습니다. 첫 대본이 끝난 뒤 1분쯤 걸립니다." error="캐러셀을 만들지 못했습니다. 다시 생성해 주세요." />
              {carousel && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
                    <VariantTabs labels={carousels.map((v: any) => `${v.variant} · ${v.template_name}`)} selected={imageIdx} onSelect={setImageIdx} />
                    <SourceBadge source={carousel.source} />
                  </div>
                  {Object.values(images).some((i) => i.status === "loading") && (
                    <p role="status" style={{ fontSize: 13, margin: "0 0 12px", ...muted }}>
                      AI 이미지 {Object.values(images).filter((i) => i.status !== "loading").length}/{Object.keys(images).length}장 완료. 장당 10초에서 1분쯤 걸립니다.
                    </p>
                  )}
                  {missingImages.length > 0 && !Object.values(images).some((i) => i.status === "loading") && (
                    <div style={{ marginBottom: 12 }}>
                      <button onClick={() => renderImages(missingImages, resultName)} style={{ fontSize: 13, padding: "6px 14px" }}>{missingImages.length === imageJobs.length ? "AI 이미지 만들기" : `못 만든 AI 이미지 ${missingImages.length}장 만들기`}</button>
                    </div>
                  )}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
                    {slidesOf(imageIdx).map(({ key, slide, chosen, image, edit }: any) => (
                      <Slide key={key} slide={slide} photos={photos} choice={chosen?.id || "ai"} edit={edit} image={image}
                        onChoose={(value) => setChoices((prev) => ({ ...prev, [key]: value }))} />
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {section === "trend" && (
            <>
              <div style={{ marginBottom: 24 }}>
                <h2 style={{ fontSize: 17, margin: "0 0 4px" }}>평소보다 크게 뜬 영상</h2>
                <p style={{ fontSize: 13, margin: "0 0 12px", lineHeight: 1.6, ...muted }}>
                  조회수를 그 채널의 다른 영상들과 비교해 골랐습니다. 이유는 제목, 설명란, 조회수, 좋아요로 분석한 것이며 영상 속 장면까지 본 것은 아닙니다. 대본을 쓰기 전에 직접 한 번 보세요.
                </p>
                {viral.length === 0 && <Notice status={status.viral === "loading" ? "loading" : "error"} loading="채널마다 평소 조회수를 확인하고 있습니다." error={status.viral === "idle" ? "다시 생성하면 평소보다 크게 뜬 영상을 찾아 드립니다." : "평소보다 크게 뜬 영상을 찾지 못했습니다."} />}
                <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 12 }}>
                  {viral.map((v) => <ViralCard key={v.url} video={v} busy={locked || exporting || importing} onMake={() => makeFromViral(v)} />)}
                </ul>
              </div>
              <Notice status={status.trend} loading="유튜브 검색 결과를 수집하고 있습니다." error="유튜브 트렌드를 수집하지 못했습니다. 대본은 트렌드 참고 없이 만들어집니다." />
              {trends && (
                <div style={{ display: "grid", gap: 16 }}>
                  <p style={{ fontSize: 13, margin: 0, ...muted }}>
                    {trends.source} &quot;{trends.keyword}&quot; 상위 {trends.sample_size}개 기준 · {new Date(trends.collected_at).toLocaleString("ko-KR")} 수집
                  </p>
                  <div className="grid grid-2">
                    <div className="card">
                      <h2>조회수 중앙값</h2>
                      {[[`쇼츠 ${trends.shorts_count}개`, trends.shorts_median_views], [`일반 영상 ${trends.long_count}개`, trends.long_median_views]].map(([label, views]) => (
                        <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 14, marginBottom: 8 }}>
                          <span style={muted}>{label}</span>
                          <strong style={{ fontSize: 22 }}>{Number(views).toLocaleString()}회</strong>
                        </div>
                      ))}
                      <div style={{ fontSize: 13, ...muted }}>평균 제목 길이 {trends.avg_title_length}자</div>
                    </div>
                    <div className="card">
                      <h2>제목 훅 유형</h2>
                      <table>
                        <thead><tr><th>유형</th><th>비율</th><th>조회수 중앙값</th></tr></thead>
                        <tbody>
                          {trends.hook_types.map((h: any) => (
                            <tr key={h.type}><td>{h.type}</td><td>{Math.round(h.share * 100)}% ({h.count}개)</td><td>{h.median_views.toLocaleString()}회</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="card">
                    <h2>조회수 상위 영상</h2>
                    <table>
                      <thead><tr><th>제목</th><th>형식</th><th>조회수</th><th>게시</th></tr></thead>
                      <tbody>
                        {trends.top_videos.map((v: any) => (
                          <tr key={v.url}>
                            <td><a href={v.url} target="_blank" rel="noopener noreferrer">{v.title}</a></td>
                            <td style={{ whiteSpace: "nowrap" }}>{v.is_short ? "쇼츠" : "일반"}</td>
                            <td style={{ whiteSpace: "nowrap" }}>{v.views.toLocaleString()}회</td>
                            <td style={{ whiteSpace: "nowrap" }}>{v.published || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="card">
                    <h2>{PLATFORMS[platform]} 일반 가이드</h2>
                    <p style={{ fontSize: 12, ...muted }}>수집한 데이터가 아닌 일반적인 권장값입니다.</p>
                    {Object.entries(trends.platform_tips).map(([k, v]) => (
                      <div key={k} style={{ fontSize: 13, marginBottom: 6 }}><span style={muted}>{TIP_LABELS[k] || k}</span> {String(v)}</div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {section === "caption" && (
            <div style={{ display: "grid", gap: 16 }}>
              {captions.length === 0 && <Notice status={busy ? "loading" : "error"} loading="캡션을 쓰고 있습니다." error="캡션을 만들지 못했습니다. 다시 생성해 주세요." />}
              {trends && (trends.title_hashtags.length > 0 || trends.related_keywords.length > 0) && (
                <div className="card" style={{ fontSize: 13, lineHeight: 1.8 }}>
                  {trends.title_hashtags.length > 0 && <div><span style={muted}>상위 영상이 쓴 해시태그</span> {trends.title_hashtags.map((t: string) => `#${t}`).join(" ")}</div>}
                  {trends.related_keywords.length > 0 && <div><span style={muted}>네이버 연관 검색어</span> {trends.related_keywords.join(", ")}</div>}
                </div>
              )}
              <div className="grid grid-2">
                {captions.map((c) => <Caption key={c.label} label={c.label} edit={editOf(`caption-${c.label}`, { caption: c.text })} />)}
              </div>
            </div>
          )}
        </>
      )}
      {/* Every slide at a fixed size, off screen, for the ZIP export. */}
      <div ref={exportArea} aria-hidden="true" style={{ position: "fixed", top: 0, left: -10000, width: 360, pointerEvents: "none" }}>
        {carousels.flatMap((v, i) => slidesOf(i).map(({ key, slide, edit, image }: any) => (
          <div key={key} data-file={`캐러셀 ${v.variant} ${safeName(v.template_name)}/${String(slide.slide_number).padStart(2, "0")}.png`}>
            <SlideArt slide={slide} text={edit.text} url={image?.url} />
          </div>
        )))}
      </div>
    </div>
  );
}
