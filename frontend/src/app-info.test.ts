import { describe, expect, it } from "vitest";

import { APP_TITLE } from "./app-info.ts";

describe("app info", () => {
  it("has a title in Russian", () => {
    expect(APP_TITLE).toMatch(/[а-яё]/i);
  });
});
