/** Draw an element as a square PNG of the given width in pixels. */
export async function drawSquare(element: HTMLElement, size: number) {
  const { default: html2canvas } = await import("html2canvas");
  return html2canvas(element, { scale: size / element.offsetWidth, backgroundColor: null });
}

export async function pngBytes(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("PNG encoding failed");
  return new Uint8Array(await blob.arrayBuffer());
}

/** The BOM and CRLF keep Korean text readable in older Windows programs. */
export const textBytes = (text: string) => new TextEncoder().encode(`\ufeff${text}\n`.replace(/\r?\n/g, "\r\n"));

export function downloadFile(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}

export async function downloadZip(files: Record<string, Uint8Array>, name: string) {
  const { zip } = await import("fflate");
  const data = await new Promise<Uint8Array>((resolve, reject) =>
    // Images are already compressed, so only store them.
    zip(files, { level: 0 }, (error, out) => (error ? reject(error) : resolve(out))));
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/zip" }));
  downloadFile(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const safeName = (name: string) => name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").replace(/[. ]+$/, "").slice(0, 60) || "결과";
