/** The contests of the API for the student's screens: queries, entering and the personal start. */
import { useQuery } from "@tanstack/react-query";

import { data, studentApi } from "../../api/client.ts";
import { ApiError } from "../../api/errors.ts";
import { CONTESTS } from "../../strings.ts";
import { formatWait } from "../../auth/login-machine.ts";
import { timed } from "../../time/clock.ts";
import type { ContestList, ContestPage } from "./model.ts";

/** Every query of contests starts with this key: one invalidation refreshes the list and the open pages. */
export const CONTESTS_KEY = ["contests"] as const;
export const contestKey = (slug: string) => [...CONTESTS_KEY, slug] as const;

export function fetchContests(): Promise<ContestList> {
  return timed(() => data(studentApi.GET("/api/contests")));
}

export function useContests() {
  return useQuery({ queryKey: CONTESTS_KEY, queryFn: fetchContests });
}

export function enterContest(slug: string, code?: string): Promise<ContestPage> {
  return timed(() =>
    data(
      studentApi.POST("/api/contests/{slug}/enter", {
        params: { path: { slug } },
        body: code === undefined ? {} : { code },
      }),
    ),
  );
}

/** Enters first when needed (a personal contest one has not entered yet): «Начать» is one press for the student. */
export async function startContest(slug: string, joined: boolean): Promise<ContestPage> {
  if (!joined) {
    try {
      await enterContest(slug);
    } catch (error) {
      if (!(error instanceof ApiError && error.code === "already_joined")) throw error;
    }
  }
  return timed(() => data(studentApi.POST("/api/contests/{slug}/start", { params: { path: { slug } } })));
}

/** What to tell the student about a failed enter or start. */
export function refusalText(error: unknown, retryLeftS: number | null = null): string {
  if (!(error instanceof ApiError)) return CONTESTS.other;
  if (error.status === 0) return CONTESTS.network;
  if (error.status >= 500) return CONTESTS.server;
  if (error.code === "rate_limited") return CONTESTS.wait(formatWait(retryLeftS ?? error.retryAfterS ?? 0));
  return CONTESTS.refused[error.code] ?? CONTESTS.other;
}
