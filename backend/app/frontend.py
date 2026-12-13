"""Serving the built web UI (frontend/dist) from the public app, one origin with the API (R16, D-109).

JUDGE_FRONTEND_DIST names the directory of `npm run build` (/opt/judge/frontend/dist on an installation). Not set:
the app serves the API only (tests, the dev stack, where Vite serves the UI). Set without index.html: the app refuses
to start (public_main.check_config).

Only GET and HEAD outside the API are answered here, before the router; everything else goes to the router as before
(so a wrong method on an API path stays 405, an unknown API path 404 JSON):
- /assets/<file>: the hashed files of the build, `Cache-Control: public, max-age=31536000, immutable`; a missing
  one is 404 (never index.html: a stale page asking for an old chunk must fail, not get HTML as JavaScript);
- a file in the root of dist (favicon, robots.txt, index.html itself): `no-cache`;
- a last segment with an extension of a static file (FILE_SUFFIXES) and no such file: 404;
- any other path: index.html (`no-cache`), the router of the UI decides. Logins may hold a dot (models.LOGIN_PATTERN),
  slugs and labels never do; so the 404 rule is by suffix, not by any dot: /admin/users/ivan.petrov is a page;
- never answered here: /api, /internal, /docs, /redoc, /openapi.json (and everything under them).

Headers (all through setdefault, so a stricter policy of an answer stays: files of content_files have their own CSP
`sandbox`): CONTENT_SECURITY_POLICY on every answer while the UI is served, Referrer-Policy: no-referrer and
X-Content-Type-Options: nosniff on every answer of the public app.
"""
from __future__ import annotations

from pathlib import Path
from typing import Optional

from starlette.responses import FileResponse, JSONResponse, Response

from . import api_errors

NOT_HERE = ("/api", "/internal", "/docs", "/redoc", "/openapi.json")
FILE_SUFFIXES = frozenset({".ico", ".png", ".svg", ".webmanifest", ".txt", ".js", ".css", ".map"})
IMMUTABLE = "public, max-age=31536000, immutable"
NO_CACHE = "no-cache"
CONTENT_SECURITY_POLICY = ("default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; "
                           "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
ALWAYS = {"Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff"}
# types the system table may not know or may get wrong; nosniff makes a wrong one fatal
MEDIA_TYPES = {".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".map": "application/json",
               ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".ico": "image/x-icon",
               ".png": "image/png", ".txt": "text/plain; charset=utf-8", ".html": "text/html; charset=utf-8",
               ".woff2": "font/woff2"}


class FrontendConfigError(RuntimeError):
    pass


def check_dist(raw: Optional[str]) -> Optional[Path]:
    """The resolved dist directory, None when JUDGE_FRONTEND_DIST is not set; an error without index.html."""
    if not raw:
        return None
    dist = Path(raw).resolve()
    if not (dist / "index.html").is_file():
        raise FrontendConfigError(f"JUDGE_FRONTEND_DIST={raw} has no index.html: build the web UI (cd frontend && "
                                  "npm ci && npm run build) and install it (deploy/install-wsl.sh), or unset it")
    return dist


def _not_here(path: str) -> bool:
    return any(path == p or path.startswith(p + "/") for p in NOT_HERE)


def _file(dist: Path, parts: list[str]) -> Optional[Path]:
    """The regular file at dist/<parts>, never outside dist and never a hidden one (.vite/manifest.json)."""
    if not parts or any(p in ("", ".", "..") or p.startswith(".") or "\\" in p or "\x00" in p for p in parts):
        return None
    candidate = dist.joinpath(*parts)
    try:
        resolved = candidate.resolve()
    except OSError:
        return None
    if not resolved.is_relative_to(dist) or not resolved.is_file():
        return None
    return resolved


def _send(file: Path, cache: str) -> Response:
    return FileResponse(file, media_type=MEDIA_TYPES.get(file.suffix.lower()), headers={"Cache-Control": cache})


def _not_found() -> Response:
    return JSONResponse(api_errors.error_body("not_found"), status_code=404)


def answer(dist: Path, method: str, path: str) -> Optional[Response]:
    """The answer of the UI for a request, or None: then the router of the API answers."""
    if method not in ("GET", "HEAD") or _not_here(path):
        return None
    parts = path.split("/")[1:]  # "/a/b" -> ["a", "b"]; "/" -> [""]
    if parts and parts[0] == "assets":
        file = _file(dist, parts)
        return _send(file, IMMUTABLE) if file is not None else _not_found()
    if len(parts) == 1 and parts[0]:
        file = _file(dist, parts)
        if file is not None:
            return _send(file, NO_CACHE)
    if Path(parts[-1]).suffix.lower() in FILE_SUFFIXES:
        return _not_found()
    return _send(dist / "index.html", NO_CACHE)


def add_headers(response: Response, with_csp: bool) -> None:
    for name, value in ALWAYS.items():
        response.headers.setdefault(name, value)
    if with_csp:
        response.headers.setdefault("Content-Security-Policy", CONTENT_SECURITY_POLICY)
