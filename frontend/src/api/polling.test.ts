import { describe, expect, it } from "vitest";

import {
  backoff,
  every,
  failureStreak,
  LOAD_MS,
  MAX_MS,
  nextInterval,
  STANDINGS_MS,
  submissionInterval,
} from "./polling.ts";
import { shouldRetry } from "./query.ts";
import { errorFromBody, networkError } from "./errors.ts";

describe("intervals", () => {
  it("standings and load every 20 s", () => {
    expect(STANDINGS_MS).toBe(20_000);
    expect(LOAD_MS).toBe(20_000);
  });

  it("a submission follows poll_after_s and stops without it", () => {
    expect(submissionInterval(2)).toBe(2000);
    expect(submissionInterval(10)).toBe(10_000);
    expect(submissionInterval(0.1)).toBe(1000);
    expect(submissionInterval(undefined)).toBe(false);
    expect(submissionInterval(null)).toBe(false);
    expect(submissionInterval(-1)).toBe(false);
  });

  it("doubles after each failure up to the ceiling", () => {
    expect(backoff(20_000, 0)).toBe(20_000);
    expect(backoff(20_000, 1)).toBe(40_000);
    expect(backoff(20_000, 2)).toBe(80_000);
    expect(backoff(20_000, 3)).toBe(MAX_MS);
    expect(backoff(20_000, 1000)).toBe(MAX_MS);
  });

  it("polls nothing in a hidden tab", () => {
    expect(nextInterval(20_000, 0, true)).toBe(false);
    expect(nextInterval(20_000, 1, false)).toBe(40_000);
    expect(nextInterval(false, 0, false)).toBe(false);
  });

  it("every() reads the data and the failures of the query", () => {
    const poll = every<{ poll_after_s?: number }>((d) => submissionInterval(d?.poll_after_s));
    expect(poll({ state: { data: { poll_after_s: 2 }, fetchFailureCount: 0 } })).toBe(2000);
    expect(poll({ state: { data: { poll_after_s: 2 }, fetchFailureCount: 2 } })).toBe(8000);
    expect(poll({ state: { data: {}, fetchFailureCount: 0 } })).toBe(false);
    expect(every(STANDINGS_MS)({ state: { data: undefined, fetchFailureCount: 0 } })).toBe(20_000);
  });
});

describe("query retry", () => {
  it("retries the network and 5xx twice, never a 4xx", () => {
    expect(shouldRetry(0, networkError(null))).toBe(true);
    expect(shouldRetry(1, errorFromBody(502, null, null))).toBe(true);
    expect(shouldRetry(2, errorFromBody(502, null, null))).toBe(false);
    expect(shouldRetry(0, errorFromBody(404, { detail: "not_found" }, null))).toBe(false);
  });
});

describe("failureStreak", () => {
  const ok = () => Promise.resolve(1);
  const fail = () => Promise.reject(new Error("down"));

  it("stale after two failed polls in a row, fresh again after one that passes", async () => {
    const streak = failureStreak();
    await streak.run(ok);
    expect(streak.stale).toBe(false);
    await expect(streak.run(fail)).rejects.toThrow("down");
    expect([streak.failed, streak.stale]).toEqual([1, false]);
    await expect(streak.run(fail)).rejects.toThrow("down");
    expect([streak.failed, streak.stale]).toEqual([2, true]);
    await expect(streak.run(fail)).rejects.toThrow("down");
    expect(streak.stale).toBe(true);
    await expect(streak.run(ok)).resolves.toBe(1);
    expect([streak.failed, streak.stale]).toEqual([0, false]);
  });

  it("failures with a success between them are not in a row", async () => {
    const streak = failureStreak();
    await expect(streak.run(fail)).rejects.toThrow();
    await streak.run(ok);
    await expect(streak.run(fail)).rejects.toThrow();
    expect(streak.stale).toBe(false);
  });
});
