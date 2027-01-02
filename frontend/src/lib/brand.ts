import { load, loadAll, save } from "@/lib/browserStore";

/** What stays the same in every piece of content. Kept in this browser. */
export type BrandPhoto = { id: string; product: string; name: string; file: Blob };
export type Brand = { name: string; story: string; tone: string; banned: string; photos: BrandPhoto[] };

const BRAND_KEY = "brand-folder-v1";
const SCORE_KEY = "promo-score-v1:";
export const BRAND_EVENT = "brand-folder-changed";
export const MAX_BRAND_PHOTOS = 30;
export const BLANK_BRAND: Brand = { name: "", story: "", tone: "", banned: "", photos: [] };

export const loadBrand = async (): Promise<Brand> => ({ ...BLANK_BRAND, ...(await load<Brand>(BRAND_KEY)) });
export const saveBrand = (brand: Brand) => save(BRAND_KEY, brand).then(() => { window.dispatchEvent(new Event(BRAND_EVENT)); });

const compact = (text: string) => text.replace(/\s/g, "").toLowerCase();

/** The brand as the server wants it. Without one, the content is written as before. */
export async function brandFacts() {
  const { name, story, tone, banned } = await loadBrand().catch(() => BLANK_BRAND);
  return { name: name.trim(), story: story.trim(), tone: tone.trim(), banned: banned.split(",").map((w) => w.trim()).filter(Boolean) };
}

/** Only photos filed under this very product, so that another product never slips in. */
export async function brandPhotos(product: string): Promise<BrandPhoto[]> {
  const { photos } = await loadBrand().catch(() => BLANK_BRAND);
  return photos.filter((p) => compact(p.product) === compact(product));
}

/** What one posted video brought in, typed over from the ad screen. */
export type Score = { product: string; type: string; typeName: string; views: string; clicks: string; orders: string; spend: string };
export const saveScore = (id: string, score: Score) => save(SCORE_KEY + id, score);

export const count = (text: string) => Number(String(text).replace(/\D/g, "")) || 0;
const MIN_CLICKS = 100;
const MIN_VIEWS = 1000;

export type Learned = { best?: { type: string; typeName: string }; lines: string[] };

/** Which way of telling sold best so far. Small numbers are left out, because they are mostly luck. */
export async function learnFromScores(): Promise<Learned> {
  const rows = (await loadAll<Score>(SCORE_KEY).catch(() => [])).map((r) => r.value);
  const groups = new Map<string, { type: string; typeName: string; views: number; clicks: number; orders: number; spend: number }>();
  for (const row of rows) {
    const g = groups.get(row.type) || { type: row.type, typeName: row.typeName, views: 0, clicks: 0, orders: 0, spend: 0 };
    for (const key of ["views", "clicks", "orders", "spend"] as const) g[key] += count(row[key]);
    groups.set(row.type, g);
  }
  const all = [...groups.values()];
  const sold = all.filter((g) => g.clicks >= MIN_CLICKS && g.orders > 0).sort((a, b) => b.orders / b.clicks - a.orders / a.clicks);
  const clicked = all.filter((g) => g.views >= MIN_VIEWS && g.clicks > 0).sort((a, b) => b.clicks / b.views - a.clicks / a.views);
  const lines = [
    ...sold.map((g) => `${g.typeName}: 클릭 100번에 주문 ${(g.orders / g.clicks * 100).toFixed(1)}건${g.spend ? `, 주문 한 건에 광고비 ${Math.round(g.spend / g.orders).toLocaleString()}원` : ""}`),
    ...clicked.filter((g) => !sold.includes(g)).map((g) => `${g.typeName}: 1,000번 보여 클릭 ${(g.clicks / g.views * 1000).toFixed(1)}번`),
  ].slice(0, 5);
  return { best: sold[0] || clicked[0], lines };
}

export const loadScore = (id: string) => load<Score>(SCORE_KEY + id);
export const scoreKey = (id: string) => SCORE_KEY + id;
