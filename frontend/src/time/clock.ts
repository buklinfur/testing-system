/**
 * The clock of the server as this tab sees it. Every answer with server_time is a measurement: the server wrote it
 * somewhere between sending the request and getting the answer, so it is matched to the middle of the two and the
 * error is at most half the round trip, however slow the answer. The freshest measurement wins (the local clock may
 * have been set since). Countdowns and «started / over» use serverNow(), never the bare local clock.
 */

/** A countdown re-renders every second; this is a local tick, not a request to the server. */
export const TICK_MS = 1000;

export interface Measurement {
  /** server time minus local time, ms */
  offsetMs: number;
  /** when the answer came, local ms: the freshest one wins */
  receivedMs: number;
}

/** One measurement from a request sent at `sentMs` and answered at `receivedMs` (local), carrying `serverIso`. */
export function measure(sentMs: number, receivedMs: number, serverIso: string): Measurement | null {
  const server = Date.parse(serverIso);
  if (Number.isNaN(server) || receivedMs < sentMs) return null;
  return { offsetMs: server - (sentMs + receivedMs) / 2, receivedMs };
}

/** The freshest of two measurements (by when the answer came). */
export function fresher(a: Measurement | null, b: Measurement | null): Measurement | null {
  if (a === null) return b;
  if (b === null) return a;
  return b.receivedMs >= a.receivedMs ? b : a;
}

let current: Measurement | null = null;

/** Takes a measurement; an older one than the current is ignored (answers may come out of order). */
export function observe(sentMs: number, receivedMs: number, serverIso: string): void {
  current = fresher(current, measure(sentMs, receivedMs, serverIso));
}

/** The server's «now» in ms; before any measurement — the local clock. */
export function serverNow(localMs: number = Date.now()): number {
  return localMs + (current?.offsetMs ?? 0);
}

/** For tests: forget the measurements. */
export function resetClock(): void {
  current = null;
}

/** A fetch of an answer with server_time, measured: `queryFn: () => timed(() => data(api.GET(...)))`. */
export async function timed<T extends { server_time: string }>(
  fetchOnce: () => Promise<T>,
  now: () => number = Date.now,
): Promise<T> {
  const sent = now();
  const answer = await fetchOnce();
  observe(sent, now(), answer.server_time);
  return answer;
}

/**
 * Whether a moment of `deadlines` (ms, server clock) was passed between two ticks: from < d ≤ to. Several in one tick
 * are one event; a deadline already behind `from` is never passed again, so a failed refetch makes no loop.
 */
export function passed(deadlines: readonly number[], fromMs: number, toMs: number): boolean {
  return deadlines.some((d) => d > fromMs && d <= toMs);
}

/** «5 дн. 03:04:05», «3:04:05», «04:05»; nothing negative: «00:00». */
export function formatCountdown(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.ceil(ms / 1000) : 0;
  const days = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  if (days > 0) return `${String(days)} дн. ${two(h)}:${two(m)}:${two(s)}`;
  if (h > 0) return `${String(h)}:${two(m)}:${two(s)}`;
  return `${two(m)}:${two(s)}`;
}

/** A duration: «1 ч 30 мин», «7 дн.», «45 мин», «1 мин» (abbreviations: no plural forms to pick). */
export function formatDuration(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds / 60) : 0;
  const days = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  const out = [days > 0 ? `${String(days)} дн.` : "", h > 0 ? `${String(h)} ч` : "", m > 0 ? `${String(m)} мин` : ""];
  return out.filter((x) => x !== "").join(" ") || "меньше минуты";
}
