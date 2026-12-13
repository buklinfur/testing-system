import { describe, expect, it } from "vitest";

import manifest from "../public/manifest.webmanifest?raw";
import indexHtml from "../index.html?raw";
import { APP_TITLE, pageTitle } from "./app-info.ts";

describe("app info", () => {
  it("is Solvr", () => {
    expect(APP_TITLE).toBe("Solvr");
  });

  it("builds page titles", () => {
    expect(pageTitle()).toBe("Solvr");
    expect(pageTitle("")).toBe("Solvr");
    expect(pageTitle("Профиль")).toBe("Solvr — Профиль");
  });

  it("index.html and the manifest carry the same name", () => {
    expect(indexHtml).toContain(`<title>${APP_TITLE}</title>`);
    const parsed = JSON.parse(manifest) as { name?: unknown; short_name?: unknown };
    expect(parsed.name).toBe(APP_TITLE);
    expect(parsed.short_name).toBe(APP_TITLE);
  });
});
