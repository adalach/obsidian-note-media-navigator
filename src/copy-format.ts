// Pure helpers for "Copy" (see clipboard.ts), kept free of the Obsidian API so they can be unit-tested.

/** A table as Markdown, the plain-text form on the clipboard: Claude and plain-text fields paste this. */
export function markdownTable(rows: string[][]): string {
	const width = Math.max(1, ...rows.map((row) => row.length));
	const line = (cells: string[]) => "| " + Array.from({ length: width },
		(_, column) => (cells[column] ?? "").replace(/\|/g, "\\|")).join(" | ") + " |";
	const [header = [], ...body] = rows;
	return [line(header), "| " + new Array<string>(width).fill("---").join(" | ") + " |", ...body.map(line)].join("\n");
}

const UNIT_PX: Record<string, number> = { "": 1, px: 1, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 };

function length(value: string | undefined): number | null {
	const match = value?.trim().match(/^([\d.]+)\s*(px|pt|pc|in|cm|mm)?$/i);
	if (!match) return null;
	const number = Number(match[1]) * (UNIT_PX[(match[2] ?? "").toLowerCase()] ?? NaN);
	return number > 0 && Number.isFinite(number) ? number : null;
}

function attribute(tag: string, name: string): string | undefined {
	const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"));
	return match ? match[1] ?? match[2] : undefined;
}

/**
 * The size an SVG is drawn at in CSS pixels, from its root `width`/`height` (absolute units only) or else its
 * `viewBox`; null when neither gives one. A percentage width (`100%`) falls back to the viewBox.
 */
export function svgSize(text: string): { width: number; height: number } | null {
	const tag = text.match(/<svg\b[^>]*>/i)?.[0];
	if (!tag) return null;
	const box = attribute(tag, "viewBox")?.trim().split(/[\s,]+/).map(Number);
	const boxWidth = box?.length === 4 && (box[2] ?? 0) > 0 ? box[2] ?? null : null;
	const boxHeight = box?.length === 4 && (box[3] ?? 0) > 0 ? box[3] ?? null : null;
	let width = length(attribute(tag, "width"));
	let height = length(attribute(tag, "height"));
	if (width && !height && boxWidth && boxHeight) height = width * boxHeight / boxWidth;
	if (height && !width && boxWidth && boxHeight) width = height * boxWidth / boxHeight;
	width ??= boxWidth;
	height ??= boxHeight;
	return width && height ? { width, height } : null;
}

/** The PNG an SVG is drawn into: at least twice its size and 2000 px wide, at most 6000 px on its longer side. */
export const SVG_MIN_SCALE = 2;
export const SVG_MIN_WIDTH = 2000;
export const SVG_MAX_SIDE = 6000;

export function svgRasterSize(width: number, height: number): { width: number; height: number } {
	let scale = Math.max(SVG_MIN_SCALE, SVG_MIN_WIDTH / width);
	scale = Math.min(scale, SVG_MAX_SIDE / Math.max(width, height));
	return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
