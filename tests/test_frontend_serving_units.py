"""The public app serving the built web UI (app.frontend, D-109), without PostgreSQL: cache headers, the SPA fallback
and what it never answers, the security headers, the startup check of JUDGE_FRONTEND_DIST."""
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "backend"))

try:
    from fastapi.testclient import TestClient
    HAVE_API = True
except ImportError:
    HAVE_API = False

if HAVE_API:  # outside the try: a broken app module must fail the tests, not skip them
    from cryptography.fernet import Fernet

    from app import frontend
    from app.public_main import PublicConfigError, check_config, create_public_app
    from app.settings import AuthSettings, Settings

    KEY = Fernet.generate_key().decode()
    ORIGIN = "https://judge.example.ru"

    def settings(**kw):
        return Settings(auth=AuthSettings(secret_key=KEY), public_origin=ORIGIN, **kw)

INDEX = "<!doctype html><title>judge</title><div id=root></div>"
APP_JS = "console.log('app')"


class NoDatabase:
    def __call__(self):
        raise AssertionError("serving the web UI must not touch the database")


def make_dist(root: Path) -> Path:
    dist = root / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / ".vite").mkdir()
    (dist / "index.html").write_text(INDEX)
    (dist / "favicon.ico").write_bytes(b"\x00\x00\x01\x00")
    (dist / "robots.txt").write_text("User-agent: *\nDisallow: /\n")
    (dist / "assets" / "index-abc123.js").write_text(APP_JS)
    (dist / "assets" / "index-abc123.css").write_text("body{}")
    (dist / ".vite" / "manifest.json").write_text("{}")
    (root / "secret.txt").write_text("outside dist")
    return dist


@unittest.skipUnless(HAVE_API, "needs fastapi and httpx")
class ServingTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dist = make_dist(Path(self.tmp.name))
        app = create_public_app(settings(frontend_dist=str(self.dist)), session_factory=NoDatabase())
        self.client = TestClient(app, base_url=ORIGIN)

    def assertIndex(self, response):
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.text, INDEX)
        self.assertEqual(response.headers["cache-control"], "no-cache")
        self.assertTrue(response.headers["content-type"].startswith("text/html"))

    def assertNotFoundJson(self, response):
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"], "not_found")

    def test_the_pages_of_the_ui_get_index_html(self):
        for path in ("/", "/login", "/login/qr", "/contests/olymp-2026", "/contests/olymp-2026/problems/A1",
                     "/admin/users/ivan.petrov", "/admin/users/podyachev.ch", "/materials/x.y.z", "/a/.vite/x",
                     "/.vite/manifest.json"):
            with self.subTest(path=path):
                self.assertIndex(self.client.get(path))

    def test_assets_are_immutable_and_a_missing_one_is_404(self):
        response = self.client.get("/assets/index-abc123.js")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.text, APP_JS)
        self.assertEqual(response.headers["cache-control"], "public, max-age=31536000, immutable")
        self.assertTrue(response.headers["content-type"].startswith("text/javascript"))
        css = self.client.get("/assets/index-abc123.css")
        self.assertTrue(css.headers["content-type"].startswith("text/css"))
        for path in ("/assets", "/assets/index-old999.js", "/assets/", "/assets/page", "/assets/%2e%2e/secret.txt",
                     "/assets/sub/x.js"):
            with self.subTest(path=path):
                self.assertNotFoundJson(self.client.get(path))

    def test_files_of_the_root_are_no_cache(self):
        for path, kind in (("/favicon.ico", "image/x-icon"), ("/robots.txt", "text/plain"), ("/index.html", "text/html")):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.headers["cache-control"], "no-cache")
                self.assertTrue(response.headers["content-type"].startswith(kind))

    def test_a_missing_static_file_is_404_not_the_page(self):
        for path in ("/apple-touch-icon.png", "/site.webmanifest", "/logo.svg", "/x/y/old.js", "/main.css",
                     "/app.js.map", "/ads.txt", "/FAVICON.ICO"):
            with self.subTest(path=path):
                self.assertNotFoundJson(self.client.get(path))

    def test_nothing_outside_dist(self):
        # the raw path as the server may get it (httpx would normalise the dots away before sending)
        for path in ("/assets/../index.html", "/assets/../../secret.txt", "/assets/./index-abc123.js",
                     "/assets/.hidden.js", "/assets/x\\..\\..\\secret.txt"):
            with self.subTest(path=path):
                self.assertEqual(frontend.answer(self.dist, "GET", path).status_code, 404)
        self.assertEqual(frontend.answer(self.dist, "GET", "/../secret.txt").status_code, 404)  # by its suffix
        page = frontend.answer(self.dist, "GET", "/../contests")
        self.assertEqual(Path(page.path), self.dist / "index.html")  # never a file outside: the page
        self.assertNotFoundJson(self.client.get("/%2e%2e/secret.txt"))
        (self.dist / "assets" / "link.js").symlink_to(Path(self.tmp.name) / "secret.txt")
        self.assertNotFoundJson(self.client.get("/assets/link.js"))

    def test_the_api_and_its_neighbours_are_never_the_page(self):
        for path in ("/api", "/api/nope", "/api/auth/nope", "/internal", "/internal/worker/v1/claim", "/docs",
                     "/docs/x", "/redoc", "/openapi.json"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertNotFoundJson(response)
                self.assertEqual(response.headers["cache-control"], "no-store")

    def test_a_wrong_method_on_an_api_path_stays_405(self):
        response = self.client.put("/api/auth/me", headers={"Origin": ORIGIN})
        self.assertEqual(response.status_code, 405)
        self.assertEqual(response.json()["detail"], "method_not_allowed")

    def test_only_get_and_head_get_the_page(self):
        head = self.client.head("/contests/x")
        self.assertEqual(head.status_code, 200)
        self.assertEqual(head.headers["cache-control"], "no-cache")
        self.assertEqual(head.content, b"")
        for method in ("POST", "PUT", "DELETE"):
            with self.subTest(method=method):
                response = self.client.request(method, "/contests/x", headers={"Origin": ORIGIN})
                self.assertNotFoundJson(response)
        refused = self.client.post("/contests/x", headers={"Origin": "https://evil.example"})
        self.assertEqual(refused.status_code, 403)

    def test_security_headers(self):
        for path in ("/", "/assets/index-abc123.js", "/api/nope"):
            with self.subTest(path=path):
                headers = self.client.get(path).headers
                self.assertEqual(headers["content-security-policy"], frontend.CONTENT_SECURITY_POLICY)
                self.assertEqual(headers["referrer-policy"], "no-referrer")
                self.assertEqual(headers["x-content-type-options"], "nosniff")
        policy = frontend.CONTENT_SECURITY_POLICY
        for part in ("default-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
                     "form-action 'self'", "img-src 'self' blob:"):
            self.assertIn(part, policy)
        self.assertNotIn("data:", policy)
        self.assertNotIn("script-src", policy)  # scripts fall back to 'self': no inline script, no eval

    def test_a_stricter_policy_of_an_answer_is_kept(self):
        from fastapi import Response
        app = create_public_app(settings(frontend_dist=str(self.dist)), session_factory=NoDatabase())

        @app.get("/api/file-like")
        def file_like():
            return Response(b"x", headers={"Content-Security-Policy": "sandbox; default-src 'none'"})

        headers = TestClient(app, base_url=ORIGIN).get("/api/file-like").headers
        self.assertEqual(headers["content-security-policy"], "sandbox; default-src 'none'")
        self.assertEqual(headers["referrer-policy"], "no-referrer")


@unittest.skipUnless(HAVE_API, "needs fastapi and httpx")
class WithoutDistTests(unittest.TestCase):
    def test_without_dist_only_the_api_and_no_csp(self):
        client = TestClient(create_public_app(settings(), session_factory=NoDatabase()), base_url=ORIGIN)
        for path in ("/", "/login", "/assets/index-abc123.js"):
            with self.subTest(path=path):
                response = client.get(path)
                self.assertEqual(response.status_code, 404)
                self.assertNotIn("content-security-policy", response.headers)
                self.assertEqual(response.headers["x-content-type-options"], "nosniff")

    def test_dist_without_index_html_refuses_to_start(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(PublicConfigError) as ctx:
                check_config(settings(frontend_dist=tmp))
            self.assertIn("JUDGE_FRONTEND_DIST", str(ctx.exception))
            self.assertIn("npm run build", str(ctx.exception))
            with self.assertRaises(PublicConfigError):
                check_config(settings(frontend_dist=str(Path(tmp) / "missing")))

    def test_from_env(self):
        self.assertEqual(Settings.from_env({"JUDGE_FRONTEND_DIST": "/opt/judge/frontend/dist"}).frontend_dist,
                         "/opt/judge/frontend/dist")
        self.assertIsNone(Settings.from_env({"JUDGE_FRONTEND_DIST": ""}).frontend_dist)


class InstallTests(unittest.TestCase):
    """install-wsl.sh copies the build where backend.env.example points, and refuses before touching /opt/judge."""

    def test_the_installer_needs_the_build_first_and_copies_it(self):
        install = (ROOT / "deploy/install-wsl.sh").read_text()
        check = install.index("[ -f frontend/dist/index.html ] ||")
        self.assertLess(check, install.index("install -d -o root -g root -m 755 /opt/judge\n"))
        self.assertLess(check, install.index("rsync -a --delete"))
        self.assertIn("rsync -a --delete --chown=root:root --chmod=D755,F644 frontend/dist/ /opt/judge/frontend/dist/\n",
                      install)
        env = {}
        for line in (ROOT / "deploy/env/backend.env.example").read_text().splitlines():
            if line and not line.startswith("#") and "=" in line:
                key, _sep, value = line.partition("=")
                env[key] = value
        self.assertEqual(env["JUDGE_FRONTEND_DIST"], "/opt/judge/frontend/dist")


if __name__ == "__main__":
    unittest.main()
