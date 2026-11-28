import { MarkdownRenderer, Notice, requestUrl, type App, type Component, type TFile } from "obsidian";
import { markdownTable, svgRasterSize, svgSize } from "./copy-format";
import { pdfPage, type MediaItem } from "./media";
import { pdfPagePng } from "./pdf";

/**
 * "Copy" puts a card's media on the clipboard in the forms other apps paste (checked on macOS, Obsidian 1.15):
 * - an image as PNG (Chromium also adds TIFF on macOS), which Claude, PowerPoint, Word and mail apps take;
 * - an SVG as the SVG itself plus a sharp PNG of it, so apps that read SVG keep the vector and the rest get the PNG;
 * - a vault PDF as a PNG of the page the link opens at;
 * - a table as HTML (Office and mail apps turn it into a table) plus Markdown as plain text (Claude, text fields).
 * It uses the web Clipboard API: Electron's clipboard module is deprecated in plugins, and this one works on mobile
 * too. The API writes only PNG among images, so other formats are drawn into a PNG first. Video, audio and web PDFs
 * have no pasteable form; their cards copy the embed instead.
 */
export type CopyKind = "image" | "page" | "table";

export interface CopySource { file: TFile | null; url: string | null }

export function copyKind(item: MediaItem, source: CopySource): CopyKind | null {
	if (item.kind === "table") return item.tableRows || item.htmlTable ? "table" : null;
	if (item.kind === "pdf") return source.file ? "page" : null;
	if (item.kind === "image" || item.kind === "svg") return source.file || source.url ? "image" : null;
	return null;
}

export const COPY_LABELS: Record<CopyKind, string> = { image: "Copy image", page: "Copy page as image", table: "Copy table" };

/**
 * Copies the item, or `fallback` text (its embed) when the media cannot be read or drawn, such as a HEIC photo.
 * The clipboard write starts at once with the content still loading, which keeps the click's focus and user
 * activation (needed on iOS) for the write.
 */
export async function copyItem(app: App, component: Component, item: MediaItem, source: CopySource,
	notePath: string, fallback: string | null): Promise<void> {
	const kind = copyKind(item, source);
	if (!kind) {
		await copyText(fallback);
		return;
	}
	try {
		let data: Record<string, Promise<Blob>>;
		if (kind === "table") data = tableData(app, component, item, notePath);
		else if (kind === "page" && source.file) data = { "image/png": pdfPagePng(app, source.file, pdfPage(item.target ?? "")) };
		else data = imageData(app, item, source);
		// A failed load would otherwise also be reported as an unhandled rejection of the other promise.
		for (const promise of Object.values(data)) promise.catch(() => undefined);
		await navigator.clipboard.write([new ClipboardItem(data)]);
		new Notice(kind === "table" ? "Table copied." : kind === "page" ? "Page copied as an image." : "Image copied.");
	} catch (error) {
		console.warn("Note Media Navigator: copy failed", error);
		if (fallback && await copyText(fallback, false)) new Notice(`Could not copy the ${kind === "table" ? "table" : "image"}; copied its embed instead.`);
		else new Notice(`Could not copy the ${kind === "table" ? "table" : "image"}.`);
	}
}

/** Copies plain text such as an embed; false when there is none or the write fails. */
export async function copyText(text: string | null, notify = true): Promise<boolean> {
	if (!text) return false;
	try {
		await navigator.clipboard.writeText(text);
		if (notify) new Notice("Embed copied.");
		return true;
	} catch (error) {
		console.warn("Note Media Navigator: copy failed", error);
		if (notify) new Notice("Could not copy.");
		return false;
	}
}

// ── Images ────────────────────────────────────────────────────────────────────────────────────────────────────

const MIME: Record<string, string> = {
	avif: "image/avif", bmp: "image/bmp", gif: "image/gif", heic: "image/heic", jpeg: "image/jpeg", jpg: "image/jpeg",
	png: "image/png", svg: "image/svg+xml", tif: "image/tiff", tiff: "image/tiff", webp: "image/webp"
};

function imageData(app: App, item: MediaItem, source: CopySource): Record<string, Promise<Blob>> {
	const bytes = readBytes(app, item, source);
	if (item.kind === "svg") {
		const svg = bytes.then((blob) => new Blob([blob], { type: "image/svg+xml" }));
		return { "image/svg+xml": svg, "image/png": svg.then(svgToPng) };
	}
	return { "image/png": bytes.then((blob) => blob.type === "image/png" ? blob : rasterToPng(blob)) };
}

/** The file's bytes. Vault files and web images are read as bytes, not loaded by URL: a canvas that draws an
 * image from another origin (vault resource URLs included) cannot be exported. */
async function readBytes(app: App, item: MediaItem, source: CopySource): Promise<Blob> {
	const name = source.file?.extension ?? (item.target ?? "").split(/[?#]/, 1)[0]?.split(".").pop() ?? "";
	const type = MIME[name.toLowerCase()] ?? "application/octet-stream";
	if (source.file) return new Blob([await app.vault.readBinary(source.file)], { type });
	if (!source.url) throw new Error("No file");
	const response = await requestUrl({ url: source.url });
	return new Blob([response.arrayBuffer], { type });
}

async function rasterToPng(blob: Blob): Promise<Blob> {
	const bitmap = await createImageBitmap(blob);
	try {
		return await canvasPng(bitmap.width, bitmap.height, (context) => context.drawImage(bitmap, 0, 0));
	} finally {
		bitmap.close();
	}
}

async function svgToPng(svg: Blob): Promise<Blob> {
	const size = svgSize(await svg.text());
	const url = URL.createObjectURL(svg);
	try {
		const image = new Image();
		image.src = url;
		await image.decode();
		const natural = size ?? (image.naturalWidth && image.naturalHeight
			? { width: image.naturalWidth, height: image.naturalHeight } : { width: 1000, height: 1000 });
		const target = svgRasterSize(natural.width, natural.height);
		return await canvasPng(target.width, target.height, (context) => context.drawImage(image, 0, 0, target.width, target.height));
	} finally {
		URL.revokeObjectURL(url);
	}
}

function canvasPng(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): Promise<Blob> {
	const canvas = createEl("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (!context) return Promise.reject(new Error("No 2D canvas context"));
	draw(context);
	return new Promise((resolve, reject) =>
		canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("No PNG")), "image/png"));
}

// ── Tables ────────────────────────────────────────────────────────────────────────────────────────────────────

// Inline styles, since the HTML is pasted into other apps rather than shown in Obsidian.
const TABLE_STYLE = { "border-collapse": "collapse" };
const CELL_STYLE = { border: "1px solid #999", padding: "4px 8px", "vertical-align": "top" };

function tableData(app: App, component: Component, item: MediaItem, notePath: string): Record<string, Promise<Blob>> {
	const html = tableElement(app, component, item, notePath).then((table) => {
		if (!table) throw new Error("No table");
		// The note's own Markdown, with **bold** and links as written, else the HTML table's text.
		return { table, text: markdownTable(item.tableRows ?? rowsOf(table)) };
	});
	return {
		"text/html": html.then(({ table }) => new Blob([cleanTable(table).outerHTML], { type: "text/html" })),
		"text/plain": html.then(({ text }) => new Blob([text], { type: "text/plain" }))
	};
}

/** The table as HTML: a Markdown table rendered by Obsidian, so bold, italics and links keep their formatting. */
async function tableElement(app: App, component: Component, item: MediaItem, notePath: string): Promise<HTMLTableElement | null> {
	if (item.htmlTable) return new DOMParser().parseFromString(item.htmlTable, "text/html").querySelector("table");
	const host = createDiv();
	await MarkdownRenderer.render(app, markdownTable(item.tableRows ?? []), host, notePath, component);
	return host.querySelector("table");
}

function rowsOf(table: HTMLTableElement): string[][] {
	return Array.from(table.querySelectorAll("tr")).map((tr) =>
		Array.from(tr.querySelectorAll("th, td")).map((cell) => (cell.textContent ?? "").trim().replace(/\s+/g, " ")));
}

/**
 * A copy of the table that pastes cleanly: links inside the vault become their text (their addresses mean nothing
 * outside it), Obsidian's classes and data attributes go, and cells get inline borders, since Word and mail apps
 * show a table without CSS borderless.
 */
function cleanTable(source: HTMLTableElement): HTMLTableElement {
	const table = source.cloneNode(true) as HTMLTableElement;
	for (const link of Array.from(table.querySelectorAll("a"))) {
		if (!/^(https?|mailto):/i.test(link.getAttribute("href") ?? "")) link.replaceWith(link.textContent ?? "");
	}
	for (const element of [table, ...Array.from(table.querySelectorAll("*"))]) {
		for (const { name } of Array.from(element.attributes)) {
			if (!["href", "colspan", "rowspan", "style", "align", "src", "alt"].includes(name)) element.removeAttribute(name);
		}
	}
	table.setCssProps(TABLE_STYLE);
	for (const cell of Array.from(table.querySelectorAll<HTMLElement>("th, td"))) cell.setCssProps(CELL_STYLE);
	return table;
}
