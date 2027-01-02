import { loadAll } from "@/lib/browserStore";
import { DATA_FILE, ImportError, list, num, readableImage, readZip, str } from "@/lib/importFiles";

export const AI_FOLDER = "AI 이미지 원본";
export const PHOTO_FOLDER = "제품 사진";
export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

// Change the version when the saved shape changes, so old data is not restored into new code.
export const CONTENT_RESULT_KEY = "content-result-v1:";

const CATEGORIES = ["electronics", "fashion", "food", "beauty", "home", "general"];
const PLATFORMS = ["smartstore", "coupang", "amazon"];
const SERVER_IMAGE = /^\/(generated|api\/v1\/uploads\/files)\/[\w.-]+$/;

export type ImageEntry = { url: string; path: string; type: string };

/** The file that lets an exported ZIP be opened again. The detail page is left out, because it is rebuilt from the copy. */
export function restoreFile(entry: any, images: ImageEntry[]): Record<string, Uint8Array> {
  const { inputs, copyResult, thumbnailVariants, original, strategy, info } = entry;
  const data = { version: 1, kind: "content", result: { inputs, copyResult, thumbnailVariants, original, strategy, brand: info?.brand }, images };
  return { [DATA_FILE]: new TextEncoder().encode(JSON.stringify(data)) };
}

const parseCopy = (raw: any) => {
  const items = (section: any, fields: string[]) =>
    ({ items: list(section?.items).slice(0, 30).map((item) => Object.fromEntries(fields.map((f) => [f, str(item?.[f])]))) });
  const page = raw?.page;
  return {
    title: str(raw?.title), sub_title: str(raw?.sub_title), description: str(raw?.description),
    seo_title: str(raw?.seo_title), seo_description: str(raw?.seo_description), cta_text: str(raw?.cta_text), source: str(raw?.source),
    bullet_points: list(raw?.bullet_points).map(str), tags: list(raw?.tags).map(str), thumbnail_texts: list(raw?.thumbnail_texts).map(str),
    page: {
      hero: { headline: str(page?.hero?.headline), sub_headline: str(page?.hero?.sub_headline) },
      empathy: { ...items(page?.empathy, ["text"]), closing: str(page?.empathy?.closing) },
      checklist: items(page?.checklist, ["title", "desc"]), howto: items(page?.howto, ["title", "desc"]),
      usp_3: items(page?.usp_3, ["title", "desc"]), scenario: items(page?.scenario, ["text"]),
      qa: items(page?.qa, ["question", "answer"]), certification: items(page?.certification, ["text", "number"]),
      review_highlight: items(page?.review_highlight, ["text", "reviewer", "stars"]), bundle: items(page?.bundle, ["name", "qty"]),
      ...(page?.spec && { spec: items(page.spec, ["name", "value"]) }),
      comparison: { ...items(page?.comparison, ["feature", "ours", "theirs"]), label: str(page?.comparison?.label) }, cta: { headline: str(page?.cta?.headline) },
      ...(Array.isArray(page?.order) && { order: page.order.slice(0, 20).map(str) }),
    },
  };
};

const parseStrategy = (raw: any) => {
  const plan = raw?.plan;
  if (!str(plan?.message)) return undefined;
  const rows = (value: unknown, fields: string[]) => list(value).slice(0, 10).map((x) => Object.fromEntries(fields.map((f) => [f, str(x?.[f])])));
  return {
    searches: list(raw.searches).slice(0, 60).map(str), source: str(raw.source),
    plan: {
      message: str(plan.message), reason: str(plan.reason),
      target: Object.fromEntries(["who", "moment", "want"].map((f) => [f, str(plan.target?.[f])])),
      pains: rows(plan.pains, ["pain", "search", "answer"]), worries: rows(plan.worries, ["worry", "answer"]),
      angles: rows(plan.angles, ["name", "hook", "story"]), keywords: list(plan.keywords).slice(0, 10).map(str),
      questions: rows(plan.questions, ["label", "ask", "why"]),
    },
  };
};

async function upload(blob: Blob): Promise<string | undefined> {
  const form = new FormData();
  form.append("file", blob, `image.${IMAGE_TYPES[blob.type]}`);
  const res = await fetch("/api/v1/uploads/product-image", { method: "POST", body: form });
  // Not the file's fault, so do not go on with the pictures missing.
  if (!res.ok) throw new Error(`image upload failed: HTTP ${res.status}`);
  return (await res.json()).url;
}

/** Read a ZIP made by the export button. `lost` counts the pictures that could not be brought back. */
export async function readContentExport(file: File) {
  const { data, fileAt } = await readZip(file, [AI_FOLDER, PHOTO_FOLDER]);
  if (data.kind !== "content") {
    throw new ImportError("제품 콘텐츠 파일이 아닙니다. 홍보 콘텐츠 탭에서 내보낸 ZIP은 그 탭에서 불러와 주세요.");
  }
  const raw = data.result;
  const copy = parseCopy(raw?.copyResult?.copy);
  const product = str(raw?.inputs?.product).trim();
  if (!product || !raw?.copyResult?.copy) throw new ImportError("이 파일에는 불러올 제품 콘텐츠가 없습니다.");

  const entries: ImageEntry[] = list(data.images).map((e) => ({ url: str(e?.url), path: str(e?.path), type: str(e?.type) }));
  const known = new Map<string, Promise<string | undefined>>();
  let lost = 0;
  /** A picture still on this server is used as it is. Otherwise the copy in the file is uploaded. */
  const bringBack = (value: unknown): Promise<string | undefined> => {
    const url = str(value);
    if (!SERVER_IMAGE.test(url)) return Promise.resolve(undefined);
    if (!known.has(url)) {
      known.set(url, (async () => {
        const onServer = await fetch(url).then((res) => res.ok && res.headers.get("content-type")?.startsWith("image/"), () => false);
        if (onServer) return url;
        const entry = entries.find((e) => e.url === url && IMAGE_TYPES[e.type]);
        const blob = entry && await readableImage(fileAt(entry.path), entry.type);
        if (blob) return upload(blob);
        lost++;
      })());
    }
    return known.get(url)!;
  };

  const photos = await Promise.all(list(raw.inputs.uploadedImages).slice(0, 5).map((img) => bringBack(img?.url)));
  const uploadedImages = photos.flatMap((url) => (url ? [{ url, filename: url.split("/").pop()! }] : []));

  const variants = await Promise.all(list(raw.thumbnailVariants).slice(0, 3).map(async (v, i) => {
    const image = await bringBack(v?.generated_image?.url);
    const side = (n: unknown) => Math.min(Math.max(Math.round(num(n)), 256), 2048);
    return {
      variant: "ABC"[i], style: str(v?.style), concept: str(v?.concept), prompt: str(v?.prompt), text: str(v?.text), badge: str(v?.badge),
      color: /^#[0-9a-f]{3,8}$/i.test(str(v?.color)) ? v.color : "#334155",
      dimensions: [side(v?.dimensions?.[0]), side(v?.dimensions?.[1])],
      photo: uploadedImages[0]?.url,
      // Without a picture it is made again.
      ...(image && { generated_image: { url: image } }),
    };
  }));

  const pick = (value: unknown, allowed: string[], other: string) => (allowed.includes(str(value)) ? str(value) : other);
  return {
    inputs: {
      product, category: pick(raw.inputs.category, CATEGORIES, "auto"), platform: pick(raw.inputs.platform, PLATFORMS, "smartstore"),
      usps: str(raw.inputs.usps), price: str(raw.inputs.price), originalPrice: str(raw.inputs.originalPrice), specs: str(raw.inputs.specs),
      uploadedImages,
    },
    copyResult: { copy, category: pick(raw.copyResult.category, CATEGORIES, "general"), has_facts: raw.copyResult.has_facts === true },
    thumbnailVariants: variants.length > 0 ? variants : undefined,
    strategy: parseStrategy(raw.strategy),
    brand: { name: str(raw.brand?.name), story: str(raw.brand?.story) },
    // The copy before the seller's edits.
    ...(raw.original?.copy && {
      original: { copy: parseCopy(raw.original.copy), texts: raw.original.texts ? variants.map((v, i) => str(list(raw.original.texts)[i] ?? v.text)) : undefined },
    }),
    lost,
  };
}

/** The newest result for this product, so promotion and marketing say the same thing as the detail page. */
export async function resultFor(product: string): Promise<any | undefined> {
  const name = product.trim();
  const rows = await loadAll<any>(CONTENT_RESULT_KEY).catch(() => []);
  return rows.map((row) => row.value).filter((entry) => entry.product === name && entry.strategy).sort((a, b) => b.id - a.id)[0];
}
