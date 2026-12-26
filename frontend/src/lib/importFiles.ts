/** Thrown with a message meant for the user. */
export class ImportError extends Error {}

/** The file inside an exported ZIP that lets it be opened again. */
export const DATA_FILE = "restore/result.json";
const MAX_JSON_BYTES = 5_000_000;
const MAX_IMAGE_BYTES = 50_000_000;

// The file could come from anyone, so every value is checked before use.
export const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
export const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
export const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);

export async function readableImage(bytes: Uint8Array | undefined, type: string): Promise<Blob | null> {
  if (!bytes) return null;
  const blob = new Blob([bytes as BlobPart], { type });
  return createImageBitmap(blob).then((bitmap) => { bitmap.close(); return blob; }, () => null);
}

/** Read the restore data of a ZIP, and the files under the given folders. */
export async function readZip(file: File, folders: string[]): Promise<{ data: any; fileAt: (path: string) => Uint8Array | undefined }> {
  const { unzip } = await import("fflate");
  const unreadable = new ImportError("ZIP 파일을 읽을 수 없습니다. 이 화면에서 내보낸 파일인지 확인해 주세요.");
  const wanted = new RegExp(`(^|/)(restore/(result\\.json|photo-\\d+)|(${folders.join("|")})/[^/]+)$`);
  const unpacked = await new Promise<Record<string, Uint8Array>>(async (resolve, reject) => {
    try {
      // Drawn PNGs are not needed, and size limits keep a bad file from filling memory.
      unzip(new Uint8Array(await file.arrayBuffer()), {
        filter: (f) => wanted.test(f.name.normalize())
          && f.originalSize <= (f.name.endsWith(".json") ? MAX_JSON_BYTES : MAX_IMAGE_BYTES),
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
  return { data, fileAt: (path) => files[base + path] };
}
