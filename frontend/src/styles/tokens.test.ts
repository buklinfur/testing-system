/// <reference types="node" />
// Node types only for this test (tsconfig keeps them out of the app): it reads tokens.css with node:fs.
import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";

// not `?raw`: vitest gives CSS to tests as an empty string
const tokensCss = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

type Rgba = [number, number, number, number];

function block(selector: string): Map<string, string> {
  const start = tokensCss.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no block ${selector} in tokens.css`);
  const end = tokensCss.indexOf("}", start);
  const vars = new Map<string, string>();
  for (const m of tokensCss.slice(start, end).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) {
    vars.set(m[1] ?? "", (m[2] ?? "").trim());
  }
  return vars;
}

const LIGHT = (() => {
  // the second ":root {" is the colour set (the first holds sizes and fonts)
  const first = tokensCss.indexOf(":root {");
  const second = tokensCss.indexOf(":root {", first + 1);
  const end = tokensCss.indexOf("}", second);
  const vars = new Map<string, string>();
  for (const m of tokensCss.slice(second, end).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) {
    vars.set(m[1] ?? "", (m[2] ?? "").trim());
  }
  return vars;
})();
const DARK_SYSTEM = block(':root:not([data-theme="light"])');
const DARK_CHOICE = block(':root[data-theme="dark"]');
const DARK = new Map([...LIGHT, ...DARK_CHOICE]);

function parse(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex?.[1] !== undefined) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+)(?: \/ (\d+)%)?\)$/.exec(value);
  if (rgb !== null) {
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] === undefined ? 1 : Number(rgb[4]) / 100];
  }
  throw new Error(`not a colour: ${value}`);
}

function color(theme: Map<string, string>, name: string): Rgba {
  const value = theme.get(name);
  if (value === undefined) throw new Error(`no token --${name}`);
  return parse(value);
}

/** `top` laid over the opaque `bottom`. */
function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top[3];
  return [0, 1, 2].map((i) => (top[i] ?? 0) * a + (bottom[i] ?? 0) * (1 - a)).concat(1) as Rgba;
}

function luminance([r, g, b]: Rgba): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: Rgba, b: Rgba): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

const GELS = [
  "default",
  "primary",
  "danger",
  "success",
  "partial",
  "wait",
  "muted",
  "sys",
  "grade",
  "gold",
  "silver",
  "bronze",
];

/** text token, background token(s): the background is a stack, the first laid over the rest down to the last. */
const PAIRS: readonly (readonly [string, ...string[]])[] = [
  ["text", "panel"],
  ["text", "panel-2"],
  ["text", "code-bg"],
  ["text-muted", "panel"],
  ["text-muted", "panel-2"],
  ["link", "panel"],
  ["link-visited", "panel"],
  ["error-text", "error-bg"],
  ["text", "error-bg"],
  ...GELS.map((g) => [`gel-${g}-text`, `gel-${g}-2`] as const),
  ["mod-title", "mod-blue-2"],
  ["mod-title", "mod-green-2"],
  ["mod-title", "mod-orange-2"],
  ["bar-label", "bar-3"],
  ["bar-label", "bar-4"],
  ["bar-current-text", "bar-current-2"],
  ["bar-current-text", "bar-current-3"],
  ["lcd-text", "lcd-bg-2"],
  // the glass header over the top of the sky; the section links on their track over that glass
  ["glass-text", "glass-bg", "sky-1"],
  ["nav-text", "nav-track", "glass-bg", "sky-1"],
  ["gel-primary-text", "gel-primary-2"],
];

function check(theme: Map<string, string>) {
  return PAIRS.map(([fg, ...bgs]) => {
    const stack = bgs.map((b) => color(theme, b));
    let bg = stack[stack.length - 1] ?? [255, 255, 255, 1];
    for (let i = stack.length - 2; i >= 0; i--) bg = over(stack[i] ?? bg, bg);
    return { pair: `${fg} on ${bgs.join(" over ")}`, ratio: contrast(over(color(theme, fg), bg), bg) };
  }).filter((r) => r.ratio < 4.5);
}

describe("design tokens", () => {
  it("the dark set is the same for the system and for the choice", () => {
    expect([...DARK_SYSTEM]).toEqual([...DARK_CHOICE]);
    expect(DARK_CHOICE.size).toBeGreaterThan(20);
  });

  it("every token of the dark set exists in the light one", () => {
    for (const name of DARK_CHOICE.keys()) expect(LIGHT.has(name), name).toBe(true);
  });

  it("every text pair meets WCAG AA (4.5:1) in the light theme", () => {
    expect(check(LIGHT)).toEqual([]);
  });

  it("every text pair meets WCAG AA (4.5:1) in the dark theme", () => {
    expect(check(DARK)).toEqual([]);
  });
});
