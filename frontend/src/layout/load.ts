/** GET /api/load for the LCD display: the query, and the line under the display. */
import { useQuery } from "@tanstack/react-query";

import { data, studentApi } from "../api/client.ts";
import type { components } from "../api/generated/student.ts";
import { LOAD_MS, every, failureStreak } from "../api/polling.ts";
import { LOAD } from "../strings.ts";
import { formatWait } from "../time/time.ts";

export type LoadOut = components["schemas"]["LoadOut"];

export const LOAD_KEY = ["load"] as const;

export function fetchLoad(): Promise<LoadOut> {
  return data(studentApi.GET("/api/load"));
}

/** Failed polls of the load in a row (one query of one key in the app). */
const streak = failureStreak();

/**
 * Every LOAD_MS while the tab is visible (polling.ts). No retries: a failed poll is one failure, the next poll comes
 * anyway. A failed poll keeps the last numbers; `stale` after STALE_AFTER failed polls in a row.
 */
export function useLoad() {
  const query = useQuery({
    queryKey: LOAD_KEY,
    queryFn: () => streak.run(fetchLoad),
    retry: false,
    refetchInterval: every<LoadOut>(LOAD_MS),
    refetchIntervalInBackground: false,
  });
  return { load: query.data, stale: streak.stale };
}

/** Judging stands: no workers, and something waits. */
export function judgingStands(load: LoadOut): boolean {
  return load.workers_online === 0 && load.queue_length > 0;
}

/** On a phone the display is shown only when it concerns the student: their submission waits, or judging stands. */
export function showOnPhone(load: LoadOut | undefined): boolean {
  return load !== undefined && (load.my_position !== null || judgingStands(load));
}

/** Under the display: judging stands, or the student's own place in the queue; otherwise nothing. */
export function loadNote(load: LoadOut | undefined): string | null {
  if (load === undefined) return null;
  if (judgingStands(load)) return LOAD.offline;
  if (load.my_position === null) return null;
  const wait = load.my_wait_seconds === null ? "." : LOAD.wait(formatWait(load.my_wait_seconds));
  return LOAD.mine(load.my_position) + wait;
}
