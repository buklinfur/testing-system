/** The QueryClient of the app: retries only what may pass by itself (network, 5xx), never a 4xx. */
import { QueryClient } from "@tanstack/react-query";

import { isRetryable } from "./errors.ts";

export const MAX_RETRIES = 2;

export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < MAX_RETRIES && isRetryable(error);
}

/** 1 s, 2 s, then 4 s at most. */
export function retryDelay(attempt: number): number {
  return Math.min(1000 * 2 ** attempt, 4000);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        retryDelay,
        // the data of a judge goes stale fast (verdicts, deadlines): refetch when the tab comes back
        refetchOnWindowFocus: true,
        staleTime: 0,
      },
      mutations: { retry: false },
    },
  });
}
