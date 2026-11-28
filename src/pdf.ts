import { loadPdfJs, type App, type TFile } from "obsidian";

// The parts of pdf.js (bundled with Obsidian, loaded through loadPdfJs) that the thumbnails use.
interface PdfViewport { width: number; height: number }
interface PdfPage {
	getViewport(options: { scale: number }): PdfViewport;
	render(options: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }): { promise: Promise<void> };
}
interface PdfDocument { numPages: number; getPage(page: number): Promise<PdfPage>; destroy(): Promise<void> }
interface PdfJs { getDocument(source: { data: Uint8Array }): { promise: Promise<PdfDocument> } }

/** Thumbnail width in pixels: sharp on a wide sidebar, still small as a JPEG (about 100-350 KB). */
const THUMB_WIDTH = 800;

const cache = new Map<string, Promise<string | null>>();
let queue: Promise<unknown> = Promise.resolve();

/**
 * A JPEG data URL of one page of a vault PDF, rendered once per file version and page and one at a time, so a note
 * full of PDFs does not parse them all at once. Null when pdf.js cannot read the file.
 */
export function pdfThumbnail(app: App, file: TFile, page: number): Promise<string | null> {
	const key = `${file.path}\u0000${file.stat.mtime}\u0000${page}`;
	let thumb = cache.get(key);
	if (!thumb) {
		thumb = queue.then(async () => (await renderPage(app, file, page, THUMB_WIDTH)).toDataURL("image/jpeg", 0.85))
			.catch(() => null);
		queue = thumb;
		cache.set(key, thumb);
	}
	return thumb;
}

export function clearPdfThumbnails(): void {
	cache.clear();
}

/** Points per inch in PDF page sizes; a copied page is drawn at COPY_DPI. */
const PDF_POINTS_PER_INCH = 72;
const COPY_DPI = 220;

/**
 * One page of a vault PDF as a PNG at print resolution (about 1900 px wide for A4), for the clipboard.
 * Waits for the thumbnail queue, so it does not parse a file alongside the thumbnails.
 */
export function pdfPagePng(app: App, file: TFile, page: number): Promise<Blob> {
	const result = queue.then(() => renderPage(app, file, page, null)).then((canvas) =>
		new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("No PNG")), "image/png")));
	queue = result.catch(() => null);
	return result;
}

/** The page drawn on a white canvas `width` pixels wide, or at COPY_DPI when `width` is null. */
async function renderPage(app: App, file: TFile, pageNumber: number, width: number | null): Promise<HTMLCanvasElement> {
	const pdfjs = (await loadPdfJs()) as PdfJs;
	const doc = await pdfjs.getDocument({ data: new Uint8Array(await app.vault.readBinary(file)) }).promise;
	try {
		const page = await doc.getPage(Math.min(pageNumber, doc.numPages));
		const scale = width === null ? COPY_DPI / PDF_POINTS_PER_INCH : width / page.getViewport({ scale: 1 }).width;
		const viewport = page.getViewport({ scale });
		const canvas = createEl("canvas");
		canvas.width = Math.ceil(viewport.width);
		canvas.height = Math.ceil(viewport.height);
		const context = canvas.getContext("2d");
		if (!context) throw new Error("No 2D canvas context");
		// A page without a background of its own would otherwise turn black in a JPEG and see-through in a PNG.
		context.fillStyle = "white";
		context.fillRect(0, 0, canvas.width, canvas.height);
		await page.render({ canvasContext: context, viewport }).promise;
		return canvas;
	} finally {
		await doc.destroy();
	}
}
