import { beforeEach, describe, expect, it } from "vitest";

import {
  formatCountdown,
  formatDuration,
  measure,
  observe,
  passed,
  resetClock,
  serverNow,
  timed,
} from "./clock.ts";

const iso = (ms: number) => new Date(ms).toISOString();
const T0 = Date.parse("2026-12-15T10:00:00Z");

beforeEach(() => {
  resetClock();
});

describe("the offset of the server clock", () => {
  it("the middle of the request: a slow answer moves the clock by at most half the round trip", () => {
    // the server is 60 s ahead; the request took 10 s, the server answered right after getting it
    const sent = T0;
    const received = T0 + 10_000;
    const m = measure(sent, received, iso(T0 + 60_000 + 100));
    expect(m?.offsetMs).toBe(60_000 + 100 - 5_000);
    // the naive «server time minus the time the answer came» would be off by the whole 10 s
    expect(Math.abs((m?.offsetMs ?? 0) - 60_000)).toBeLessThanOrEqual(5_000);
  });

  it("a fast answer gives the offset almost exactly, behind or ahead", () => {
    expect(measure(T0, T0 + 40, iso(T0 + 20 - 3_600_000))?.offsetMs).toBe(-3_600_000);
    expect(measure(T0, T0 + 40, iso(T0 + 20 + 90_000))?.offsetMs).toBe(90_000);
  });

  it("a broken time or an answer before the request is no measurement", () => {
    expect(measure(T0, T0 + 1, "not a time")).toBeNull();
    expect(measure(T0, T0 - 1, iso(T0))).toBeNull();
  });

  it("the freshest measurement wins, whatever order the answers came in", () => {
    observe(T0, T0 + 100, iso(T0 + 50 + 1_000)); // +1 s
    observe(T0 + 5_000, T0 + 5_100, iso(T0 + 5_050 + 7_000)); // +7 s, later
    observe(T0 + 1_000, T0 + 1_100, iso(T0 + 1_050 + 3_000)); // +3 s, came late from an earlier request
    expect(serverNow(T0 + 10_000)).toBe(T0 + 17_000);
  });

  it("before any answer: the local clock", () => {
    expect(serverNow(T0)).toBe(T0);
  });

  it("timed() measures one fetch", async () => {
    let clock = T0;
    const answer = await timed(
      () => {
        clock += 2_000;
        return Promise.resolve({ server_time: iso(T0 + 1_000 - 30_000) });
      },
      () => clock,
    );
    expect(answer.server_time).toBe(iso(T0 + 1_000 - 30_000));
    expect(serverNow(T0 + 60_000)).toBe(T0 + 30_000);
  });
});

describe("passed: the end of a countdown", () => {
  it("several deadlines in one tick are one event", () => {
    expect(passed([T0 + 200, T0 + 700, T0 + 900], T0, T0 + 1000)).toBe(true);
  });

  it("a deadline exactly at the tick counts once: in this tick, not in the next", () => {
    expect(passed([T0 + 1000], T0, T0 + 1000)).toBe(true);
    expect(passed([T0 + 1000], T0 + 1000, T0 + 2000)).toBe(false);
  });

  it("a deadline already behind is never passed again (a failed refetch makes no loop)", () => {
    expect(passed([T0 - 5000], T0, T0 + 1000)).toBe(false);
    expect(passed([], T0, T0 + 1000)).toBe(false);
    expect(passed([T0 + 5000], T0, T0 + 1000)).toBe(false);
  });
});

describe("formatCountdown and formatDuration", () => {
  it("countdowns", () => {
    expect(formatCountdown(5_000)).toBe("00:05");
    expect(formatCountdown(4 * 60_000 + 5_000)).toBe("04:05");
    expect(formatCountdown(3 * 3_600_000 + 4 * 60_000 + 5_000)).toBe("3:04:05");
    expect(formatCountdown(5 * 86_400_000 + 3 * 3_600_000)).toBe("5 дн. 03:00:00");
    expect(formatCountdown(1)).toBe("00:01");
    expect(formatCountdown(-10)).toBe("00:00");
    expect(formatCountdown(Number.NaN)).toBe("00:00");
  });

  it("durations", () => {
    expect(formatDuration(5400)).toBe("1 ч 30 мин");
    expect(formatDuration(604_800)).toBe("7 дн.");
    expect(formatDuration(60)).toBe("1 мин");
    expect(formatDuration(30)).toBe("1 мин");
    expect(formatDuration(10)).toBe("меньше минуты");
  });
});
