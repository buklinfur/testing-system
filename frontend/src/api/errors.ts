/**
 * One error type for every call of the API: the server's format {detail, message?, problems?, ...extra}
 * (docs/ADMIN_API.md §2), the wait of a refusal (Retry-After / retry_after_s) and failures of the network itself.
 */

/** status 0: the request did not reach the server or no answer came back. */
export const NETWORK_ERROR = "network_error";

export interface ApiErrorInit {
  status: number;
  code: string;
  message?: string | undefined;
  problems?: readonly string[] | undefined;
  retryAfterS?: number | null | undefined;
  extra?: Readonly<Record<string, unknown>> | undefined;
}

export class ApiError extends Error {
  readonly status: number;
  /** The stable snake_case code (`detail` of the server). */
  readonly code: string;
  /** One line per wrong field of a 422 invalid_request. */
  readonly problems: readonly string[];
  /** Seconds to wait before the same request may pass (429 and cooldowns); null when the server named no wait. */
  readonly retryAfterS: number | null;
  /** Other fields of the error body (for example `limit` of a refused upload). */
  readonly extra: Readonly<Record<string, unknown>>;

  constructor(init: ApiErrorInit) {
    super(init.message ?? init.code);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.problems = init.problems ?? [];
    this.retryAfterS = init.retryAfterS ?? null;
    this.extra = init.extra ?? {};
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function seconds(value: unknown): number | null {
  const n = typeof value === "string" && /^\d{1,9}$/.test(value.trim()) ? Number(value.trim()) : value;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 ? Math.max(1, n) : null;
}

const KNOWN = new Set(["detail", "message", "problems", "retry_after_s"]);

/** The error of an answer that is not 2xx, from its status, parsed body (or null) and Retry-After header. */
export function errorFromBody(status: number, body: unknown, retryAfter: string | null): ApiError {
  const fields = isRecord(body) ? body : {};
  const detail = fields.detail;
  const code = typeof detail === "string" && /^[a-z][a-z0-9_]*$/.test(detail) ? detail : `http_${String(status)}`;
  const message = typeof fields.message === "string" ? fields.message : undefined;
  const problems = Array.isArray(fields.problems)
    ? fields.problems.filter((p): p is string => typeof p === "string")
    : undefined;
  const extra = Object.fromEntries(Object.entries(fields).filter(([key]) => !KNOWN.has(key)));
  return new ApiError({
    status,
    code,
    message,
    problems,
    retryAfterS: seconds(fields.retry_after_s) ?? seconds(retryAfter),
    extra,
  });
}

/** The body as JSON, or null when it is empty or not JSON (a proxy's HTML page, a cut answer). */
export async function jsonOrNull(response: Response): Promise<unknown> {
  try {
    const text = await response.text();
    return text === "" ? null : (JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}

export async function errorFromResponse(response: Response): Promise<ApiError> {
  return errorFromBody(response.status, await jsonOrNull(response), response.headers.get("Retry-After"));
}

export function networkError(cause: unknown): ApiError {
  const error = new ApiError({ status: 0, code: NETWORK_ERROR, message: "нет связи с сервером" });
  error.cause = cause;
  return error;
}

/** An aborted request (a query cancelled, a page left): not an error to show or to retry. */
export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Worth trying again by itself: the network, or the server failing (5xx). Never a 4xx: the same request fails again. */
export function isRetryable(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}
