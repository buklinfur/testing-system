/** The student's contests: the data of the API and what the list shows from it (no React here, tested alone). */
import type { components } from "../../api/generated/student.ts";

export type ContestRow = components["schemas"]["ContestRowOut"];
export type ContestPage = components["schemas"]["ContestPageOut"];
export type ContestList = components["schemas"]["ContestListOut"];

const CODE_MODES: ReadonlySet<ContestRow["access_mode"]> = new Set(["code", "code_or_groups"]);

/** The three parts of the list, each in the order of the server (newest start first). */
export function byPhase(items: readonly ContestRow[]): Record<ContestRow["phase"], ContestRow[]> {
  const out: Record<ContestRow["phase"], ContestRow[]> = { running: [], before: [], over: [] };
  for (const row of items) out[row.phase].push(row);
  return out;
}

const ms = (iso: string | null | undefined): number | null => {
  if (iso === null || iso === undefined) return null;
  const v = Date.parse(iso);
  return Number.isNaN(v) ? null : v;
};

/**
 * What the student can do from the list:
 * code — type the invite code (no access yet, or got in another way and lost it; the contest is not over);
 * join — enter without a code (open or through the group; a fixed contest not over);
 * start — the personal timer, not pressed yet (entering first if needed), while the contest runs;
 * none — nothing (taking part already, over, only own results).
 */
export type RowAction = "code" | "join" | "start" | "none";

export function rowAction(row: ContestRow): RowAction {
  if (row.mode !== "full" || row.phase === "over") return "none";
  if (!row.has_access) return CODE_MODES.has(row.access_mode) ? "code" : "none";
  if (row.timing_mode === "personal") {
    return row.started_at === null && row.phase === "running" ? "start" : row.joined ? "none" : "join";
  }
  return row.joined ? "none" : "join";
}

/** The time line of a row: which moment it is about, and whether to count down to it. */
export type RowTime =
  | { kind: "starts"; at: string }
  | { kind: "ends"; at: string }
  | { kind: "no_end" }
  | { kind: "start_until"; at: string | null }
  | { kind: "my_time"; at: string }
  | { kind: "my_time_over" }
  | { kind: "ended"; at: string | null };

export function rowTime(row: ContestRow, nowMs: number): RowTime {
  if (row.phase === "before") return { kind: "starts", at: row.starts_at };
  if (row.phase === "over") return { kind: "ended", at: row.window?.end ?? row.ends_at };
  if (row.timing_mode === "personal") {
    if (row.started_at === null || row.window === null) return { kind: "start_until", at: row.ends_at };
    const end = row.window.end;
    if (end === null) return { kind: "no_end" };
    return (ms(end) ?? 0) > nowMs ? { kind: "my_time", at: end } : { kind: "my_time_over" };
  }
  const end = row.window?.end ?? row.ends_at;
  return end === null ? { kind: "no_end" } : { kind: "ends", at: end };
}

/** A countdown instead of a date: always for the student's own window, within a day for the rest. */
export const COUNTDOWN_WITHIN_MS = 86_400_000;

export function countdownTo(time: RowTime, nowMs: number): number | null {
  if (time.kind === "my_time") return (ms(time.at) ?? nowMs) - nowMs;
  if (time.kind === "starts" || time.kind === "ends") {
    const left = (ms(time.at) ?? nowMs) - nowMs;
    return left > 0 && left <= COUNTDOWN_WITHIN_MS ? left : null;
  }
  return null;
}

/** The moments after which the list is stale (a start, an end, the end of a personal window). */
export function deadlines(items: readonly ContestRow[]): number[] {
  const out: number[] = [];
  for (const row of items) {
    for (const iso of [row.starts_at, row.ends_at, row.window?.end]) {
      const v = ms(iso);
      if (v !== null) out.push(v);
    }
  }
  return out;
}

/** The code as typed on a phone: the spaces at the ends go (the server also ignores case, inner spaces and dashes). */
export function cleanCode(typed: string): string {
  return typed.trim();
}
