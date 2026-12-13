import { describe, expect, it } from "vitest";

import verdictsPy from "../../protocol/verdicts.py?raw";
import { VERDICT_SHORT } from "./strings.ts";

/** The keys of VERDICT_RU in protocol/verdicts.py: the verdicts a student can see. */
function serverVerdicts(source: string): string[] {
  const block = /^VERDICT_RU\s*=\s*\{\n([\s\S]*?)^\}/m.exec(source);
  const keys = block?.[1] === undefined ? [] : [...block[1].matchAll(/^\s+"([A-Z]+)"\s*:/gm)].map((m) => m[1] ?? "");
  if (keys.length === 0) {
    throw new Error("the format of VERDICT_RU in protocol/verdicts.py has changed: update serverVerdicts()");
  }
  return keys;
}

describe("verdict labels", () => {
  it("cover every verdict of the server, and no extra ones", () => {
    expect(Object.keys(VERDICT_SHORT).sort()).toEqual(serverVerdicts(verdictsPy).sort());
  });

  it("the parser refuses an unknown format instead of comparing nothing", () => {
    expect(() => serverVerdicts("VERDICTS = {}")).toThrow(/format of VERDICT_RU/);
    expect(() => serverVerdicts("VERDICT_RU = {\n}\n")).toThrow(/format of VERDICT_RU/);
  });

  it("no label is empty", () => {
    for (const label of Object.values(VERDICT_SHORT)) expect(label.trim()).not.toBe("");
  });
});
