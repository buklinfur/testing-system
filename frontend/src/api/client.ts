/**
 * The typed clients of the API (openapi-fetch over the generated types, D-108) and the one place every request
 * passes: the CSRF header on unsafe methods, the CSRF token taken from answers, errors turned into ApiError, a 401
 * outside /api/auth announced as «signed out», and one retry after 403 csrf_token_required (the token of this tab was
 * stale: GET /api/auth/me gives the current one).
 */
import createClient from "openapi-fetch";

import { CSRF_HEADER, csrfToken, needsCsrf, rememberCsrf, setCsrfToken } from "./csrf.ts";
import { ApiError, errorFromBody, isAbort, jsonOrNull, networkError } from "./errors.ts";
import type { paths as AdminPaths } from "./generated/admin.ts";
import type { paths as StudentPaths } from "./generated/student.ts";
import { signalSignedOut } from "./session-events.ts";

type Fetch = (request: Request) => Promise<Response>;

const AUTH_PREFIX = "/api/auth/";
const ME = "/api/auth/me";

function isJson(response: Response): boolean {
  return (response.headers.get("Content-Type") ?? "").toLowerCase().startsWith("application/json");
}

/** What every request goes through; `fetchImpl` is replaced in tests. */
export function createSend(fetchImpl: Fetch = (request) => fetch(request)): Fetch {
  async function attempt(request: Request): Promise<Response> {
    const token = csrfToken();
    if (needsCsrf(request.method) && token !== null) request.headers.set(CSRF_HEADER, token);
    try {
      return await fetchImpl(request);
    } catch (error) {
      if (isAbort(error)) throw error;
      throw networkError(error);
    }
  }

  async function refreshCsrf(from: Request): Promise<boolean> {
    const response = await attempt(new Request(new URL(ME, from.url), { credentials: "same-origin" }));
    if (!response.ok) return false;
    rememberCsrf(await jsonOrNull(response));
    return true;
  }

  return async function send(request: Request): Promise<Response> {
    const retry = needsCsrf(request.method) ? request.clone() : null;
    let response = await attempt(request);
    let body: unknown = null;
    if (!response.ok) {
      body = await jsonOrNull(response.clone());
      const stale = response.status === 403 && errorFromBody(403, body, null).code === "csrf_token_required";
      if (stale && retry !== null && (await refreshCsrf(request))) {
        response = await attempt(retry);
        body = response.ok ? null : await jsonOrNull(response.clone());
      }
    }
    if (response.ok) {
      if (isJson(response)) rememberCsrf(await jsonOrNull(response.clone()));
      return response;
    }
    const error = errorFromBody(response.status, body, response.headers.get("Retry-After"));
    if (response.status === 401 && !new URL(request.url).pathname.startsWith(AUTH_PREFIX)) {
      setCsrfToken(null);
      signalSignedOut(error.code);
    }
    throw error;
  };
}

/** The data of a successful call; a 2xx without the body the schema promises is an error of the server. */
export async function data<T>(pending: Promise<{ data?: T | undefined; response: Response }>): Promise<T> {
  const result = await pending;
  if (result.data === undefined) {
    throw new ApiError({ status: result.response.status, code: "empty_response" });
  }
  return result.data;
}

export function createApi<Paths extends object>(baseUrl = "", fetchImpl?: Fetch) {
  return createClient<Paths>({ baseUrl, credentials: "same-origin", fetch: createSend(fetchImpl) });
}

/** /api/auth and the student API. */
export const studentApi = createApi<StudentPaths>();
/** /api/auth and /api/admin. */
export const adminApi = createApi<AdminPaths>();
