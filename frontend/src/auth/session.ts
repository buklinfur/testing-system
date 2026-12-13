/** Who is signed in: GET /api/auth/me as three states the pages understand. */
import { useQuery } from "@tanstack/react-query";

import { data, studentApi } from "../api/client.ts";
import { ApiError } from "../api/errors.ts";
import type { components } from "../api/generated/student.ts";

export type SessionOut = components["schemas"]["SessionOut"];
export type UserOut = components["schemas"]["UserOut"];
export type Role = UserOut["role"];

export type Me = { state: "active"; user: UserOut } | { state: "mfa_pending" } | { state: "guest" };

export const ME_KEY = ["auth", "me"] as const;

export function meFromSession(session: SessionOut): Me {
  return session.state === "active" && session.user !== null
    ? { state: "active", user: session.user }
    : { state: "mfa_pending" };
}

/** 401 of /me: mfa_required is a half-done admin login, any other code — nobody. Other errors stay errors. */
export function meFromError(error: unknown): Me {
  if (error instanceof ApiError && error.status === 401) {
    return error.code === "mfa_required" ? { state: "mfa_pending" } : { state: "guest" };
  }
  throw error;
}

export async function fetchMe(): Promise<Me> {
  try {
    return meFromSession(await data(studentApi.GET("/api/auth/me")));
  } catch (error) {
    return meFromError(error);
  }
}

export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: fetchMe, staleTime: 60_000 });
}

/** The first page of a role. */
export function homeFor(role: Role): string {
  return role === "admin" ? "/admin" : "/contests";
}

/** Where a fresh login goes: the page it came from, or the home of the role. `next` is already safeNext'ed. */
export function afterLogin(role: Role, next: string): string {
  return next === "/" ? homeFor(role) : next;
}
