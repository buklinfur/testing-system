/**
 * Every polling interval of the app in one place. The server tells a submission when to ask again (poll_after_s,
 * docs/STUDENT_API.md «Опрос»: 2-10 s while judging, no field once done); standings and the load indicator are polled
 * every 20 s. After failed fetches the interval doubles up to a ceiling; a hidden tab polls nothing.
 */
export const STANDINGS_MS = 20_000;
export const LOAD_MS = 20_000;
/** Never more often than this, whatever the server says. */
export const MIN_MS = 1_000;
/** The ceiling of the growth after errors. */
export const MAX_MS = 120_000;

/** The base interval of a submission: poll_after_s of the server, or false (judged: stop). */
export function submissionInterval(pollAfterS: number | null | undefined): number | false {
  if (pollAfterS === null || pollAfterS === undefined || !Number.isFinite(pollAfterS) || pollAfterS <= 0) return false;
  return Math.max(MIN_MS, Math.round(pollAfterS * 1000));
}

/** The base interval doubled for each failure in a row, up to MAX_MS (or the base itself, if that is larger). */
export function backoff(baseMs: number, failures: number): number {
  const factor = 2 ** Math.min(Math.max(0, failures), 16);
  return Math.min(baseMs * factor, Math.max(MAX_MS, baseMs));
}

function hidden(): boolean {
  return typeof document !== "undefined" && document.visibilityState === "hidden";
}

/** The interval to wait now: false while the tab is hidden or when there is nothing to poll. */
export function nextInterval(baseMs: number | false, failures: number, isHidden: boolean = hidden()): number | false {
  if (baseMs === false || isHidden) return false;
  return backoff(baseMs, failures);
}

/** After this many failed polls in a row the numbers on the screen are marked stale (they stay shown). */
export const STALE_AFTER = 2;

/**
 * Failed polls in a row: query.state.fetchFailureCount starts again at every fetch (and counts the retries inside
 * it), so it cannot say «the last two polls failed». Wrap the queryFn of a polled query that has retry: false.
 */
export function failureStreak() {
  let failed = 0;
  return {
    async run<T>(fetchOnce: () => Promise<T>): Promise<T> {
      try {
        const value = await fetchOnce();
        failed = 0;
        return value;
      } catch (error) {
        failed += 1;
        throw error;
      }
    },
    get failed(): number {
      return failed;
    },
    get stale(): boolean {
      return failed >= STALE_AFTER;
    },
  };
}

/**
 * A refetchInterval for useQuery: `refetchInterval: every(STANDINGS_MS)`, or a function of the data
 * (`every((d) => submissionInterval(d?.poll_after_s))`). Use with refetchIntervalInBackground: false.
 */
export function every<T>(
  base: number | ((data: T | undefined) => number | false),
): (query: { state: { data: T | undefined; fetchFailureCount: number } }) => number | false {
  return (query) =>
    nextInterval(typeof base === "number" ? base : base(query.state.data), query.state.fetchFailureCount);
}
