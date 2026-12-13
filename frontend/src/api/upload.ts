/**
 * File uploads: the raw body (no multipart) with ?name= (percent-encoded UTF-8, docs/STUDENT_API.md), through
 * XMLHttpRequest because fetch reports no upload progress. Same rules as client.ts: CSRF header, ApiError, «signed
 * out» on 401, one retry after 403 csrf_token_required. The size is checked before anything is sent: a 30 MB photo
 * over the limit must not take minutes of a phone's connection to be refused.
 */
import { CSRF_HEADER, csrfToken, rememberCsrf, setCsrfToken } from "./csrf.ts";
import { ApiError, errorFromBody, isRecord, networkError } from "./errors.ts";
import { signalSignedOut } from "./session-events.ts";

/** The part of XMLHttpRequest an upload uses (a fake in tests). */
export interface Xhr {
  open(method: string, url: string): void;
  setRequestHeader(name: string, value: string): void;
  getResponseHeader(name: string): string | null;
  send(body: Blob): void;
  abort(): void;
  readonly status: number;
  readonly responseText: string;
  readonly upload: { onprogress: ((event: { loaded: number; total: number }) => void) | null };
  onload: (() => void) | null;
  onerror: (() => void) | null;
  onabort: (() => void) | null;
}

export interface UploadOptions {
  /** The path, e.g. /api/feed/12/draft/files. */
  path: string;
  file: Blob;
  /** Content-Type of the body (application/octet-stream for files of a work). */
  contentType: string;
  /** The file name, sent as ?name=. */
  name?: string;
  /** Other query parameters (?language= of a submission). */
  query?: Readonly<Record<string, string>>;
  /** The limit of this upload in bytes, as the server sets it. */
  maxBytes: number;
  signal?: AbortSignal;
  onProgress?: (sent: number, total: number) => void;
  /** Replaced in tests. */
  createXhr?: () => Xhr;
}

export function uploadUrl(path: string, name?: string, query: Readonly<Record<string, string>> = {}): string {
  const pairs = Object.entries(query).map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  if (name !== undefined) pairs.push(`name=${encodeURIComponent(name)}`);
  return pairs.length === 0 ? path : `${path}?${pairs.join("&")}`;
}

function parse(text: string): unknown {
  try {
    return text === "" ? null : (JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}

interface Answer {
  status: number;
  body: unknown;
  retryAfter: string | null;
}

function sendOnce(options: UploadOptions, url: string): Promise<Answer> {
  const createXhr = options.createXhr ?? (() => new XMLHttpRequest() as unknown as Xhr);
  return new Promise((resolve, reject) => {
    const xhr = createXhr();
    const onAbort = () => {
      xhr.abort();
    };
    const done = () => options.signal?.removeEventListener("abort", onAbort);
    xhr.open("POST", url);
    xhr.setRequestHeader("Content-Type", options.contentType);
    const token = csrfToken();
    if (token !== null) xhr.setRequestHeader(CSRF_HEADER, token);
    xhr.upload.onprogress = (event) => options.onProgress?.(event.loaded, event.total);
    xhr.onload = () => {
      done();
      resolve({ status: xhr.status, body: parse(xhr.responseText), retryAfter: xhr.getResponseHeader("Retry-After") });
    };
    xhr.onerror = () => {
      done();
      reject(networkError(null));
    };
    xhr.onabort = () => {
      done();
      reject(new DOMException("upload aborted", "AbortError"));
    };
    options.signal?.addEventListener("abort", onAbort, { once: true });
    xhr.send(options.file);
  });
}

async function freshCsrf(): Promise<boolean> {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!response.ok) return false;
    rememberCsrf(await response.json());
    return true;
  } catch {
    return false;
  }
}

/** Uploads the file; resolves with the answer body (JSON) of a 2xx, rejects with ApiError or an AbortError. */
export async function upload(options: UploadOptions, refreshCsrf: () => Promise<boolean> = freshCsrf): Promise<unknown> {
  if (options.signal?.aborted === true) throw new DOMException("upload aborted", "AbortError");
  if (options.file.size > options.maxBytes) {
    throw new ApiError({ status: 413, code: "file_too_large", extra: { limit: options.maxBytes, local: true } });
  }
  const url = uploadUrl(options.path, options.name, options.query);
  let answer = await sendOnce(options, url);
  if (answer.status === 403 && isRecord(answer.body) && answer.body.detail === "csrf_token_required") {
    if (await refreshCsrf()) answer = await sendOnce(options, url);
  }
  if (answer.status >= 200 && answer.status < 300) {
    rememberCsrf(answer.body);
    return answer.body;
  }
  const error = errorFromBody(answer.status, answer.body, answer.retryAfter);
  if (answer.status === 401) {
    setCsrfToken(null);
    signalSignedOut(error.code);
  }
  throw error;
}
