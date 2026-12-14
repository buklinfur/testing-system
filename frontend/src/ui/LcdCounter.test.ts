import { describe, expect, it } from "vitest";

import { pad } from "./LcdCounter.tsx";

describe("LCD digits", () => {
  it("pads with zeros", () => {
    expect(pad(3, 3)).toBe("003");
    expect(pad(5, 2)).toBe("05");
    expect(pad(0, 2)).toBe("00");
  });
  it("shows a larger number whole", () => {
    expect(pad(1234, 3)).toBe("1234");
  });
  it("never shows a negative or broken number", () => {
    expect(pad(-1, 2)).toBe("00");
    expect(pad(Number.NaN, 2)).toBe("00");
    expect(pad(2.7, 2)).toBe("02");
    expect(pad(null, 3)).toBe("---");
  });
});
