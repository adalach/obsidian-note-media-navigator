import { describe, expect, it } from "vitest";
import { markdownTable, svgRasterSize, svgSize } from "../src/copy-format";

describe("markdownTable", () => {
	it("writes a header, a separator, and pads short rows", () => {
		expect(markdownTable([["Name", "Value"], ["A"], ["B", "2"]])).toBe(
			"| Name | Value |\n| --- | --- |\n| A |  |\n| B | 2 |");
	});

	it("escapes pipes inside cells", () => {
		expect(markdownTable([["a|b"], ["**x**"]])).toBe("| a\\|b |\n| --- |\n| **x** |");
	});
});

describe("svgSize", () => {
	it("reads width and height in absolute units", () => {
		expect(svgSize('<svg width="300" height="150pt">')).toEqual({ width: 300, height: 200 });
		expect(svgSize("<svg width='1in' height='2cm'>")?.width).toBe(96);
	});

	it("falls back to the viewBox, keeping its proportions", () => {
		expect(svgSize('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100">'))
			.toEqual({ width: 400, height: 100 });
		expect(svgSize('<svg width="100%" height="100%" viewBox="0,0,40,30">')).toEqual({ width: 40, height: 30 });
		expect(svgSize('<svg width="800" viewBox="0 0 400 100">')).toEqual({ width: 800, height: 200 });
	});

	it("returns null without a size", () => {
		expect(svgSize("<svg>")).toBeNull();
		expect(svgSize("<html></html>")).toBeNull();
	});
});

describe("svgRasterSize", () => {
	it("draws small SVGs at least 2000 px wide", () => {
		expect(svgRasterSize(400, 100)).toEqual({ width: 2000, height: 500 });
	});

	it("draws large SVGs at twice their size, capped at 6000 px", () => {
		expect(svgRasterSize(1500, 1000)).toEqual({ width: 3000, height: 2000 });
		expect(svgRasterSize(5000, 1000)).toEqual({ width: 6000, height: 1200 });
	});
});
