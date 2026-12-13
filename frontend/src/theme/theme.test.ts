import { describe, expect, it } from "vitest";

import initScript from "../../public/theme-init.js?raw";
import { applyChoice, readChoice, THEME_KEY, writeChoice } from "./theme.ts";

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
  };
}

const throwing = {
  getItem: (): string | null => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
  removeItem: () => {
    throw new Error("SecurityError");
  },
};

describe("theme choice", () => {
  it("reads a saved choice", () => {
    expect(readChoice(memory({ [THEME_KEY]: "dark" }))).toBe("dark");
    expect(readChoice(memory({ [THEME_KEY]: "light" }))).toBe("light");
  });

  it("is auto when nothing is saved", () => {
    expect(readChoice(memory())).toBe("auto");
  });

  it("is auto for a broken value", () => {
    for (const bad of ["", "Dark", "auto", "night", "null", '"dark"']) {
      expect(readChoice(memory({ [THEME_KEY]: bad }))).toBe("auto");
    }
  });

  it("is auto when the storage is missing or throws", () => {
    expect(readChoice(null)).toBe("auto");
    expect(readChoice(undefined)).toBe("auto");
    expect(readChoice(throwing)).toBe("auto");
  });

  it("saves light and dark, and removes the key for auto", () => {
    const s = memory();
    expect(writeChoice(s, "dark")).toBe(true);
    expect(s.data.get(THEME_KEY)).toBe("dark");
    expect(writeChoice(s, "auto")).toBe(true);
    expect(s.data.has(THEME_KEY)).toBe(false);
  });

  it("reports a storage that refuses", () => {
    expect(writeChoice(throwing, "dark")).toBe(false);
    expect(writeChoice(null, "dark")).toBe(false);
  });

  it("puts data-theme on the root, none for auto", () => {
    const root = { dataset: {} as DOMStringMap };
    applyChoice(root, "dark");
    expect(root.dataset.theme).toBe("dark");
    applyChoice(root, "auto");
    expect(root.dataset.theme).toBeUndefined();
  });

  it("the early script uses the same key and values", () => {
    expect(initScript).toContain(`"${THEME_KEY}"`);
    expect(initScript).toContain('choice === "light" || choice === "dark"');
    expect(initScript).toContain('setAttribute("data-theme", choice)');
  });

  it("the early script sets the saved choice and survives a broken storage", () => {
    const run = (storage: unknown) => {
      const attrs = new Map<string, string>();
      const doc = { documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v) } };
      // the file is plain browser JS: run it with a fake window and document
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      const script = new Function("window", "document", initScript) as (w: unknown, d: unknown) => void;
      script({ localStorage: storage }, doc);
      return attrs.get("data-theme");
    };
    expect(run(memory({ [THEME_KEY]: "dark" }))).toBe("dark");
    expect(run(memory({ [THEME_KEY]: "light" }))).toBe("light");
    expect(run(memory({ [THEME_KEY]: "purple" }))).toBeUndefined();
    expect(run(memory())).toBeUndefined();
    expect(run(throwing)).toBeUndefined();
  });
});
