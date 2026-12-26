export type Status = "idle" | "loading" | "done" | "error";
export type ImageState = { status: Status; url?: string };
export type ImageJob = { role: string; prompt: string };
export type Text = Record<string, string>;
/** AI images by role, kept in the browser for results that came from a file. */
export type ImageFiles = Record<string, Blob>;
export type SavedPhoto = { id: string; name: string; file: Blob };

export const MAX_PHOTOS = 10;
// Scenes the user added have ids from here up; lower ids index the original scenes.
export const ADDED_SCENE = 1000;

export const blankResult = () => ({
  createdAt: Date.now(), product: "", platform: "instagram_reels", usps: "", price: "", section: "video",
  trends: null as any, videos: [] as any[], carousels: [] as any[], imageJobs: [] as ImageJob[],
  images: {} as Record<string, ImageState>,
  status: { trend: "idle", video: "idle", image: "idle" } as Record<string, Status>,
  videoIdx: 0, imageIdx: 0, resultName: "", interrupted: false,
  choices: {} as Record<string, string>, edits: {} as Record<string, Text>,
  orders: {} as Record<number, number[]>, beforeRemoval: {} as Record<number, number[]>, nextScene: ADDED_SCENE,
});
export type Result = ReturnType<typeof blankResult>;

/** Thrown with a message meant for the user. */
export class ImportError extends Error {}

const DATA_FILE = "restore/result.json";
const MAX_JSON_BYTES = 5_000_000;
const MAX_PHOTO_BYTES = 50_000_000;

const IMAGE_FOLDER = "AI 이미지 원본";
const IMAGE_NAMES: Record<string, string> = { hero: "1 대표", lifestyle: "2 사용 장면", detail: "3 세부" };
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

type ImageEntry = { role: string; type: string; path: string };
type PhotoEntry = { id: string; name: string; type: string; path: string };

/** The files that let an exported ZIP be opened again. */
export async function restoreFiles(result: Result, photos: SavedPhoto[]): Promise<Record<string, Uint8Array>> {
  const files: Record<string, Uint8Array> = {};
  const entries: PhotoEntry[] = [];
  for (const [i, photo] of photos.entries()) {
    const path = `restore/photo-${i + 1}`;
    files[path] = new Uint8Array(await photo.file.arrayBuffer());
    entries.push({ id: photo.id, name: photo.name, type: photo.file.type, path });
  }
  const images: ImageEntry[] = [];
  for (const [role, image] of Object.entries(result.images)) {
    if (image.status !== "done" || !image.url) continue;
    // An image the server no longer has should not stop the rest from being exported.
    const blob = await fetch(image.url).then((res) => (res.ok ? res.blob() : null), () => null);
    const extension = blob && IMAGE_TYPES[blob.type];
    if (!extension) continue;
    const path = `${IMAGE_FOLDER}/${IMAGE_NAMES[role] || `${images.length + 1} 기타`}.${extension}`;
    files[path] = new Uint8Array(await blob.arrayBuffer());
    images.push({ role, type: blob.type, path });
  }
  files[DATA_FILE] = new TextEncoder().encode(JSON.stringify({ version: 1, result, photos: entries, images }));
  return files;
}

const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const entriesOf = (value: unknown): [string, any][] => (value && typeof value === "object" ? Object.entries(value) : []);

const EDIT_FIELDS: Record<string, string[]> = {
  scene: ["duration", "text_overlay", "narration", "description"], slide: ["headline", "body"], caption: ["caption"],
};

function parseTrends(raw: any) {
  if (!raw || typeof raw !== "object") return null;
  return {
    source: str(raw.source), keyword: str(raw.keyword), collected_at: str(raw.collected_at),
    sample_size: num(raw.sample_size), shorts_count: num(raw.shorts_count), long_count: num(raw.long_count),
    shorts_median_views: num(raw.shorts_median_views), long_median_views: num(raw.long_median_views),
    avg_title_length: num(raw.avg_title_length),
    hook_types: list(raw.hook_types).map((h) => ({ type: str(h?.type), count: num(h?.count), share: num(h?.share), median_views: num(h?.median_views) })),
    // Only web links: the file could come from anyone.
    top_videos: list(raw.top_videos).filter((v) => /^https:\/\//.test(str(v?.url)))
      .map((v) => ({ url: str(v.url), title: str(v.title), views: num(v.views), is_short: !!v.is_short, published: str(v.published) })),
    title_hashtags: list(raw.title_hashtags).map(str), related_keywords: list(raw.related_keywords).map(str),
    platform_tips: Object.fromEntries(entriesOf(raw.platform_tips).map(([k, v]) => [k, str(v)])),
  };
}

/** Rebuild a result field by field, so a damaged or edited file cannot break the page. */
export function parseResult(raw: any): Result {
  const videos = list(raw?.videos).map((v) => ({
    variant: str(v?.variant), video_type: str(v?.video_type), source: str(v?.source), caption: { caption: str(v?.caption?.caption) },
    script: {
      scenes: list(v?.script?.scenes).slice(0, ADDED_SCENE).map((s) => ({
        duration_sec: num(s?.duration_sec), text_overlay: str(s?.text_overlay), narration: str(s?.narration), description: str(s?.description),
      })),
    },
  }));
  const carousels = list(raw?.carousels).map((v) => ({
    variant: str(v?.variant), template_name: str(v?.template_name), source: str(v?.source), caption: { caption: str(v?.caption?.caption) },
    slides: list(v?.slides).map((s, i) => ({
      slide_number: i + 1, headline: str(s?.headline), body: str(s?.body), image_role: str(s?.image_role),
      color_primary: /^#[0-9a-f]{3,8}$/i.test(str(s?.color_primary)) ? s.color_primary : "#333333",
    })),
  }));
  if (videos.length + carousels.length === 0) throw new ImportError("이 파일에는 불러올 대본이나 캐러셀이 없습니다.");

  const parseOrders = (value: unknown) => Object.fromEntries(entriesOf(value).flatMap(([key, ids]) => {
    const count = videos[Number(key)]?.script.scenes.length;
    if (count === undefined) return [];
    const valid = [...new Set(list(ids))].filter((id) => Number.isInteger(id) && id >= 0 && (id < count || id >= ADDED_SCENE));
    return valid.length > 0 ? [[Number(key), valid]] : [];
  })) as Record<number, number[]>;
  const orders = parseOrders(raw.orders);
  const beforeRemoval = parseOrders(raw.beforeRemoval);

  const edits: Record<string, Text> = {};
  for (const [key, value] of entriesOf(raw.edits)) {
    const fields = EDIT_FIELDS[key.split("-")[0]];
    if (fields) edits[key] = Object.fromEntries(fields.map((f) => [f, str(value?.[f])]));
  }

  // Also count deleted scenes, whose text is still in the edits, so a new scene never reuses their id.
  const sceneIds = [
    ...[orders, beforeRemoval].flatMap((o) => Object.values(o).flat()),
    ...Object.keys(edits).map((key) => Number(/^scene-\d+-(\d+)$/.exec(key)?.[1] ?? 0)),
  ];
  const trends = parseTrends(raw.trends);
  const blank = blankResult();
  return {
    ...blank,
    product: str(raw.product), usps: str(raw.usps), price: str(raw.price), resultName: str(raw.resultName) || str(raw.product) || "불러온 결과",
    platform: ["instagram_reels", "youtube_shorts", "tiktok"].includes(raw.platform) ? raw.platform : blank.platform,
    trends, videos, carousels, interrupted: raw.interrupted === true,
    imageJobs: list(raw.imageJobs).map((j) => ({ role: str(j?.role), prompt: str(j?.prompt) })).filter((j) => j.role && j.prompt),
    images: Object.fromEntries(entriesOf(raw.images).filter(([, image]) => /^\/generated\/[\w.-]+$/.test(str(image?.url)))
      .map(([role, image]) => [role, { status: "done" as Status, url: str(image.url) }])),
    status: { trend: trends ? "done" : "error", video: videos.length > 0 ? "done" : "error", image: carousels.length > 0 ? "done" : "error" },
    choices: Object.fromEntries(entriesOf(raw.choices).map(([k, v]) => [k, str(v)])),
    edits, orders, beforeRemoval,
    nextScene: Math.max(ADDED_SCENE - 1, ...sceneIds) + 1,
  };
}

/** Read a ZIP made by the export button. */
export async function readExport(file: File): Promise<{ result: Result; photos: SavedPhoto[]; imageFiles: ImageFiles }> {
  const { unzip } = await import("fflate");
  const unreadable = new ImportError("ZIP 파일을 읽을 수 없습니다. 이 화면에서 내보낸 파일인지 확인해 주세요.");
  const wanted = new RegExp(`(^|/)(restore/(result\\.json|photo-\\d+)|${IMAGE_FOLDER}/[^/]+)$`);
  const unpacked = await new Promise<Record<string, Uint8Array>>(async (resolve, reject) => {
    try {
      // The slide PNGs are not needed, and size limits keep a bad file from filling memory.
      unzip(new Uint8Array(await file.arrayBuffer()), {
        filter: (f) => wanted.test(f.name.normalize())
          && f.originalSize <= (f.name.endsWith(".json") ? MAX_JSON_BYTES : MAX_PHOTO_BYTES),
      }, (error, out) => (error ? reject(unreadable) : resolve(out)));
    } catch {
      reject(unreadable);
    }
  });

  // macOS writes Korean names in decomposed form.
  const files = Object.fromEntries(Object.entries(unpacked).map(([name, bytes]) => [name.normalize(), bytes]));

  // Zipping the unpacked folder again adds a parent folder.
  const dataName = Object.keys(files).find((name) => name.endsWith(DATA_FILE));
  if (!dataName) {
    throw new ImportError("이 ZIP에는 불러오기용 데이터가 없습니다. 불러오기 기능이 생기기 전에 내보낸 파일은 다시 열 수 없습니다.");
  }
  const base = dataName.slice(0, -DATA_FILE.length);
  let data: any;
  try {
    data = JSON.parse(new TextDecoder().decode(files[dataName]));
  } catch {
    throw unreadable;
  }
  if (data?.version !== 1) throw new ImportError("지원하지 않는 버전의 파일입니다.");

  const result = parseResult(data.result);
  const photos = list(data.photos).slice(0, MAX_PHOTOS).flatMap((p): SavedPhoto[] => {
    const bytes = files[base + str(p?.path)];
    if (!bytes || !str(p.id)) return [];
    const type = /^image\/[\w.+-]+$/.test(str(p.type)) ? p.type : "image/png";
    return [{ id: p.id, name: str(p.name) || "사진", file: new Blob([bytes as BlobPart], { type }) }];
  });

  const imageFiles: ImageFiles = {};
  for (const entry of list(data.images).slice(0, 10)) {
    const bytes = files[base + str(entry?.path)];
    if (!bytes || !str(entry.role) || !IMAGE_TYPES[str(entry.type)]) continue;
    const blob = new Blob([bytes as BlobPart], { type: entry.type });
    const readable = await createImageBitmap(blob).then((bitmap) => { bitmap.close(); return true; }, () => false);
    if (readable) imageFiles[entry.role] = blob;
  }
  return { result, photos, imageFiles };
}
