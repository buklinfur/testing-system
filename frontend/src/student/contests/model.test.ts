import { describe, expect, it } from "vitest";

import { byPhase, cleanCode, countdownTo, deadlines, rowAction, rowTime, type ContestRow } from "./model.ts";

const NOW = Date.parse("2026-12-15T10:00:00Z");

const ROW: ContestRow = {
  slug: "c",
  title: "C",
  mode: "full",
  phase: "running",
  state: "published",
  starts_at: "2026-12-01T00:00:00Z",
  ends_at: "2027-01-01T00:00:00Z",
  timing_mode: "fixed",
  personal_duration: null,
  access_mode: "open",
  has_access: true,
  joined: true,
  joined_via: "open",
  started_at: null,
  window: { start: "2026-12-01T00:00:00Z", end: "2027-01-01T00:00:00Z" },
  standings_open: true,
};
const PERSONAL: ContestRow = { ...ROW, timing_mode: "personal", personal_duration: 5400, joined: false, window: null };

describe("byPhase", () => {
  it("splits keeping the order of the server", () => {
    const rows = [
      { ...ROW, slug: "a", phase: "over" as const },
      { ...ROW, slug: "b" },
      { ...ROW, slug: "c", phase: "before" as const },
      { ...ROW, slug: "d" },
    ];
    const parts = byPhase(rows);
    expect(parts.running.map((r) => r.slug)).toEqual(["b", "d"]);
    expect(parts.before.map((r) => r.slug)).toEqual(["c"]);
    expect(parts.over.map((r) => r.slug)).toEqual(["a"]);
  });
});

describe("rowAction", () => {
  it("a code contest without access asks for the code, before and while it runs", () => {
    const code = { ...ROW, access_mode: "code" as const, has_access: false, joined: false };
    expect(rowAction(code)).toBe("code");
    expect(rowAction({ ...code, phase: "before" })).toBe("code");
    expect(rowAction({ ...code, access_mode: "code_or_groups" })).toBe("code");
    expect(rowAction({ ...code, phase: "over" })).toBe("none");
  });

  it("taken out of the group of a code_or_groups contest: the code gives access back", () => {
    expect(rowAction({ ...ROW, access_mode: "code_or_groups", has_access: false, joined_via: "group" })).toBe("code");
  });

  it("no access and no code to type: nothing", () => {
    expect(rowAction({ ...ROW, access_mode: "groups", has_access: false, joined: false })).toBe("none");
  });

  it("open or through the group, not entered yet: join; entered: nothing", () => {
    expect(rowAction({ ...ROW, joined: false })).toBe("join");
    expect(rowAction({ ...ROW, access_mode: "groups", joined: false })).toBe("join");
    expect(rowAction(ROW)).toBe("none");
  });

  it("personal: start while it runs and the timer is not pressed, entered or not", () => {
    expect(rowAction(PERSONAL)).toBe("start");
    expect(rowAction({ ...PERSONAL, joined: true })).toBe("start");
    expect(rowAction({ ...PERSONAL, joined: true, started_at: "2026-12-15T09:00:00Z" })).toBe("none");
    expect(rowAction({ ...PERSONAL, phase: "before" })).toBe("join");
    expect(rowAction({ ...PERSONAL, phase: "before", joined: true })).toBe("none");
  });

  it("over, or only one's own results: nothing", () => {
    expect(rowAction({ ...ROW, joined: false, phase: "over" })).toBe("none");
    expect(rowAction({ ...ROW, joined: false, mode: "own_results" })).toBe("none");
  });
});

describe("rowTime and countdownTo", () => {
  it("before: the start, counted down within a day", () => {
    const soon = { ...ROW, phase: "before" as const, starts_at: "2026-12-15T13:00:00Z" };
    expect(rowTime(soon, NOW)).toEqual({ kind: "starts", at: "2026-12-15T13:00:00Z" });
    expect(countdownTo(rowTime(soon, NOW), NOW)).toBe(3 * 3_600_000);
    const later = { ...soon, starts_at: "2026-12-20T13:00:00Z" };
    expect(countdownTo(rowTime(later, NOW), NOW)).toBeNull();
  });

  it("running fixed: the end, or none", () => {
    expect(rowTime(ROW, NOW)).toEqual({ kind: "ends", at: "2027-01-01T00:00:00Z" });
    expect(rowTime({ ...ROW, ends_at: null, window: { start: ROW.starts_at, end: null } }, NOW)).toEqual({
      kind: "no_end",
    });
  });

  it("personal: until when one may start; one's own window always counted down; then over", () => {
    expect(rowTime(PERSONAL, NOW)).toEqual({ kind: "start_until", at: "2027-01-01T00:00:00Z" });
    const mine = {
      ...PERSONAL,
      joined: true,
      started_at: "2026-12-14T10:00:00Z",
      window: { start: "2026-12-14T10:00:00Z", end: "2026-12-21T10:00:00Z" },
    };
    expect(rowTime(mine, NOW)).toEqual({ kind: "my_time", at: "2026-12-21T10:00:00Z" });
    expect(countdownTo(rowTime(mine, NOW), NOW)).toBe(6 * 86_400_000);
    expect(rowTime(mine, Date.parse("2026-12-21T10:00:00Z"))).toEqual({ kind: "my_time_over" });
  });

  it("over: when it ended", () => {
    expect(rowTime({ ...ROW, phase: "over" }, NOW)).toEqual({ kind: "ended", at: "2027-01-01T00:00:00Z" });
  });
});

describe("deadlines and the code", () => {
  it("every start, end and personal window end", () => {
    const mine = { ...PERSONAL, window: { start: "2026-12-14T10:00:00Z", end: "2026-12-21T10:00:00Z" } };
    expect(deadlines([ROW, mine]).sort()).toEqual(
      [
        "2026-12-01T00:00:00Z",
        "2027-01-01T00:00:00Z",
        "2027-01-01T00:00:00Z",
        "2026-12-01T00:00:00Z",
        "2027-01-01T00:00:00Z",
        "2026-12-21T10:00:00Z",
      ]
        .map((s) => Date.parse(s))
        .sort(),
    );
  });

  it("the code loses the spaces at its ends only", () => {
    expect(cleanCode("  ab12-cd34 \n")).toBe("ab12-cd34");
  });
});
