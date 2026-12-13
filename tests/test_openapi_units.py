"""docs/openapi-admin.json and docs/openapi-student.json are what the app describes now (tools/gen-openapi.py writes
them; the app does not serve them)."""
import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def tool():
    spec = importlib.util.spec_from_file_location("gen_openapi", ROOT / "tools" / "gen-openapi.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def paths(name: str) -> dict:
    return json.loads((ROOT / "docs" / name).read_text(encoding="utf-8"))["paths"]


# The ratchet of response schemas (D-108): the operations whose 2xx answer still has an empty schema ({}), so the web UI
# gets no type for it. The set found in the files must EQUAL this list: an operation added without a schema fails, and
# so does a line left here after its schema appeared - the list only shrinks. An answer without a body (204) has no
# schema and is not counted. Files (sources, attachments) are here for now; by the end of module 5 no path the web UI
# reads may stay here.
EMPTY_SCHEMA_ALLOWED = frozenset({
    "GET /api/admin/audit",
    "GET /api/admin/comments/threads",
    "POST /api/admin/comments/{comment_id}/delete",
    "GET /api/admin/contests",
    "GET /api/admin/contests/{slug}",
    "PUT /api/admin/contests/{slug}",
    "POST /api/admin/contests/{slug}/archive",
    "POST /api/admin/contests/{slug}/code",
    "GET /api/admin/contests/{slug}/extensions",
    "GET /api/admin/contests/{slug}/participants",
    "POST /api/admin/contests/{slug}/pin",
    "GET /api/admin/contests/{slug}/problems/{label}/extensions",
    "POST /api/admin/contests/{slug}/problems/{label}/extensions",
    "POST /api/admin/contests/{slug}/publish",
    "GET /api/admin/groups",
    "POST /api/admin/groups",
    "GET /api/admin/groups/{group_id}",
    "PUT /api/admin/groups/{group_id}",
    "POST /api/admin/groups/{group_id}/archive",
    "GET /api/admin/groups/{group_id}/feed",
    "POST /api/admin/groups/{group_id}/members",
    "POST /api/admin/groups/{group_id}/members/remove",
    "POST /api/admin/groups/{group_id}/unarchive",
    "POST /api/admin/ips/unlock",
    "GET /api/admin/items",
    "POST /api/admin/items",
    "GET /api/admin/items/{item_id}",
    "PUT /api/admin/items/{item_id}",
    "POST /api/admin/items/{item_id}/archive",
    "GET /api/admin/items/{item_id}/attachments",
    "POST /api/admin/items/{item_id}/attachments",
    "PUT /api/admin/items/{item_id}/attachments/order",
    "GET /api/admin/items/{item_id}/attachments/{attachment_id}",
    "PUT /api/admin/items/{item_id}/audience",
    "GET /api/admin/items/{item_id}/comments",
    "POST /api/admin/items/{item_id}/comments",
    "POST /api/admin/items/{item_id}/comments/read",
    "GET /api/admin/items/{item_id}/extensions",
    "POST /api/admin/items/{item_id}/extensions",
    "POST /api/admin/items/{item_id}/links",
    "POST /api/admin/items/{item_id}/publish",
    "POST /api/admin/items/{item_id}/release",
    "GET /api/admin/items/{item_id}/students/{user_id}/comments",
    "POST /api/admin/items/{item_id}/students/{user_id}/comments",
    "POST /api/admin/items/{item_id}/students/{user_id}/comments/read",
    "POST /api/admin/items/{item_id}/unarchive",
    "GET /api/admin/items/{item_id}/works/{user_id}",
    "GET /api/admin/items/{item_id}/works/{user_id}/files/{file_id}",
    "POST /api/admin/items/{item_id}/works/{user_id}/grade",
    "POST /api/admin/items/{item_id}/works/{user_id}/return",
    "GET /api/admin/languages",
    "GET /api/admin/library",
    "POST /api/admin/library/sections",
    "PUT /api/admin/library/sections/order",
    "PATCH /api/admin/library/sections/{section_id}",
    "POST /api/admin/library/sections/{section_id}/delete",
    "POST /api/admin/library/sections/{section_id}/materials",
    "PUT /api/admin/library/sections/{section_id}/materials/order",
    "POST /api/admin/library/sections/{section_id}/materials/{material_id}/delete",
    "POST /api/admin/library/sections/{section_id}/move",
    "POST /api/admin/logins/{login}/unlock",
    "GET /api/admin/materials",
    "POST /api/admin/materials",
    "POST /api/admin/materials/resolve",
    "GET /api/admin/materials/{material_id}",
    "PATCH /api/admin/materials/{material_id}",
    "POST /api/admin/materials/{material_id}/archive",
    "POST /api/admin/materials/{material_id}/attachments",
    "PUT /api/admin/materials/{material_id}/attachments/order",
    "GET /api/admin/materials/{material_id}/attachments/{attachment_id}",
    "POST /api/admin/materials/{material_id}/attachments/{attachment_id}/delete",
    "PUT /api/admin/materials/{material_id}/groups",
    "POST /api/admin/materials/{material_id}/links",
    "POST /api/admin/materials/{material_id}/unarchive",
    "GET /api/admin/materials/{material_id}/versions",
    "POST /api/admin/materials/{material_id}/versions",
    "GET /api/admin/materials/{material_id}/versions/{number}",
    "GET /api/admin/materials/{material_id}/where",
    "GET /api/admin/problems",
    "POST /api/admin/problems",
    "GET /api/admin/problems/{slug}",
    "POST /api/admin/problems/{slug}/archive",
    "POST /api/admin/problems/{slug}/unarchive",
    "GET /api/admin/problems/{slug}/versions/{number}",
    "GET /api/admin/problems/{slug}/versions/{number}/files/{path}",
    "POST /api/admin/problems/{slug}/versions/{number}/recheck",
    "GET /api/admin/submissions",
    "POST /api/admin/submissions/rejudge",
    "GET /api/admin/submissions/{submission_id}",
    "POST /api/admin/submissions/{submission_id}/rejudge",
    "GET /api/admin/submissions/{submission_id}/source",
    "GET /api/admin/system",
    "GET /api/admin/users",
    "POST /api/admin/users",
    "POST /api/admin/users/import",
    "GET /api/admin/users/imports",
    "POST /api/admin/users/imports/{import_id}/rollback",
    "POST /api/admin/users/qr-tokens",
    "GET /api/admin/users/{user_id}",
    "POST /api/admin/users/{user_id}/disable",
    "POST /api/admin/users/{user_id}/enable",
    "GET /api/admin/users/{user_id}/failures",
    "PUT /api/admin/users/{user_id}/login",
    "POST /api/admin/users/{user_id}/reset-password",
    "PUT /api/admin/users/{user_id}/timezone",
    "POST /api/admin/users/{user_id}/unlock",
    "GET /api/admin/works",
    "GET /api/contests",
    "GET /api/contests/{slug}",
    "POST /api/contests/{slug}/enter",
    "GET /api/contests/{slug}/problems/{label}",
    "GET /api/contests/{slug}/problems/{label}/files/{path}",
    "POST /api/contests/{slug}/problems/{label}/submissions",
    "GET /api/contests/{slug}/standings",
    "POST /api/contests/{slug}/start",
    "GET /api/feed",
    "GET /api/feed/{item_id}",
    "GET /api/feed/{item_id}/attachments/{attachment_id}",
    "GET /api/feed/{item_id}/comments",
    "POST /api/feed/{item_id}/comments",
    "POST /api/feed/{item_id}/comments/read",
    "GET /api/feed/{item_id}/draft",
    "POST /api/feed/{item_id}/draft/files",
    "GET /api/feed/{item_id}/draft/files/{file_id}",
    "POST /api/feed/{item_id}/draft/from-last",
    "GET /api/feed/{item_id}/my-thread",
    "POST /api/feed/{item_id}/my-thread",
    "POST /api/feed/{item_id}/my-thread/read",
    "POST /api/feed/{item_id}/work",
    "GET /api/feed/{item_id}/work/files/{file_id}",
    "GET /api/library",
    "GET /api/load",
    "GET /api/materials/{material_id}",
    "GET /api/materials/{material_id}/attachments/{attachment_id}",
    "GET /api/submissions",
    "GET /api/submissions/{submission_id}",
    "GET /api/submissions/{submission_id}/source",
    "GET /api/works",
})


def empty_schema_operations() -> set:
    found = set()
    for name in ("openapi-admin.json", "openapi-student.json"):
        for path, ops in paths(name).items():
            for method, op in ops.items():
                for code, answer in op["responses"].items():
                    contents = (answer.get("content") or {}).values()
                    if code.startswith("2") and any(not c.get("schema") for c in contents):
                        found.add(f"{method.upper()} {path}")
    return found


class OpenApiFileTests(unittest.TestCase):
    def test_the_files_match_the_app(self):
        gen = tool()
        for target, (out, _title, _prefixes) in gen.TARGETS.items():
            with self.subTest(target=target):
                self.assertEqual(out.read_text(encoding="utf-8"), gen.render(gen.build(target)),
                                 f"{out.name} is out of date: run python tools/gen-openapi.py")
        self.assertEqual(gen.main(["--check"]), 0)

    def test_it_holds_the_admin_and_auth_api_only_and_no_operations_on_admins(self):
        found = paths("openapi-admin.json")
        self.assertTrue(all(p.startswith(("/api/admin/", "/api/auth/")) for p in found))
        self.assertIn("/api/admin/submissions/rejudge", found)
        self.assertIn("/api/auth/profile", found)
        forbidden = ("/admins", "2fa", "totp", "worker")  # R2: admins, 2FA resets and worker tokens are console-only
        self.assertEqual([p for p in found if p.startswith("/api/admin/") and any(w in p for w in forbidden)], [])

    def test_the_student_file_holds_the_student_and_auth_api_only(self):
        found = paths("openapi-student.json")
        self.assertTrue(all(p.startswith(("/api/contests", "/api/submissions", "/api/load", "/api/feed", "/api/works",
                                          "/api/comments/", "/api/library", "/api/materials/", "/api/auth/"))
                            for p in found))
        for path in ("/api/contests", "/api/contests/{slug}/problems/{label}/submissions", "/api/submissions/{submission_id}",
                     "/api/load", "/api/auth/login", "/api/feed", "/api/feed/{item_id}/draft/files", "/api/works",
                     "/api/feed/{item_id}/my-thread", "/api/comments/{comment_id}/delete", "/api/library",
                     "/api/materials/{material_id}/attachments/{attachment_id}"):
            self.assertIn(path, found)
        draft = found["/api/feed/{item_id}/draft/files"]["post"]["requestBody"]["content"]
        self.assertEqual(sorted(draft), ["application/octet-stream"])
        upload = found["/api/contests/{slug}/problems/{label}/submissions"]["post"]["requestBody"]["content"]
        self.assertEqual(sorted(upload), ["application/json", "application/zip", "text/plain"])
        doc = json.loads((ROOT / "docs" / "openapi-student.json").read_text(encoding="utf-8"))
        self.assertNotIn("ItemFields", doc["components"]["schemas"])  # no admin body in the student file


    def test_the_empty_response_schemas_are_exactly_the_allowed_ones(self):
        found = empty_schema_operations()
        self.assertEqual(sorted(found - EMPTY_SCHEMA_ALLOWED), [], "a new operation answers without a response schema")
        self.assertEqual(sorted(EMPTY_SCHEMA_ALLOWED - found), [],
                         "these have a schema now: remove them from EMPTY_SCHEMA_ALLOWED")

    def test_the_session_answers_are_typed(self):
        for name, path, method in (("openapi-admin.json", "/api/admin/me", "get"),
                                   ("openapi-student.json", "/api/auth/me", "get"),
                                   ("openapi-student.json", "/api/auth/login", "post"),
                                   ("openapi-student.json", "/api/auth/totp", "post"),
                                   ("openapi-student.json", "/api/auth/qr", "post"),
                                   ("openapi-student.json", "/api/auth/password", "post"),
                                   ("openapi-student.json", "/api/auth/profile", "put")):
            with self.subTest(path=path):
                schema = paths(name)[path][method]["responses"]["200"]["content"]["application/json"]["schema"]
                self.assertEqual(schema, {"$ref": "#/components/schemas/SessionOut"})
        doc = json.loads((ROOT / "docs" / "openapi-student.json").read_text(encoding="utf-8"))["components"]["schemas"]
        self.assertFalse(doc["SessionOut"]["additionalProperties"])
        self.assertFalse(doc["UserOut"]["additionalProperties"])
        self.assertEqual(sorted(doc["UserOut"]["properties"]), ["display_name", "id", "login", "role", "timezone"])

if __name__ == "__main__":
    unittest.main()
