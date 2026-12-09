# Event Board — security audit (code-level, 2026-12-09)

Static review only — no live browser testing against the production
site was performed (no credentials, no supervision for that during this
session). Scope: `public_html/*.php`, `public_html/lib/*.php`, and the
frontend JS in `public_html/index.html`.

## Findings

1. **`public_html/lib/` had no direct-web-access block** (`private/` and
   `cron/` both already had one). Severity: low — every file in `lib/`
   is purely declarative (functions/classes/consts, no top-level output
   or query execution), so requesting one directly would return a blank
   200, not leak anything. Still inconsistent with the defense-in-depth
   pattern already used elsewhere.
   **Fixed**: added `public_html/lib/.htaccess` (`Require all denied`,
   same as `private/`'s).

## Reviewed, no issues found

- **XSS**: every user-controlled value rendered into HTML in
  `index.html` goes through the `esc()` helper — checked title, notes,
  contact, headliner/openers, run-of-show label/value, vendor name/
  providing/contact, comment text, waiting-on email/what, file name/tag,
  team roster name/email/role, and the user-renamable stage column
  names (`STAGES[].name`, editable via the column menu). No raw
  interpolation of user data into HTML found.
- **SQL injection**: every `Q::` method in `lib/db.php` goes through
  `PDO::prepare()`/`execute($params)` with bound parameters — no
  string-concatenated SQL built from a request value anywhere. The one
  place SQL is built with string interpolation is the new
  `ensure_column()` migration helper (table/column/definition
  interpolated directly into `ALTER TABLE`), but every call site passes
  hardcoded literals, never a request-derived value — not reachable from
  any HTTP input today. Flagging only so a future call site doesn't
  casually pass something user-supplied into it.
- **CSRF**: `lib/http.php`'s `run_api()` requires a custom
  `X-Requested-With` header (now the conventional `XMLHttpRequest` value)
  on every non-GET `/api/*` request. A cross-origin `<form>` POST can't
  set a custom header at all, and a cross-origin `fetch()`/XHR can't
  either without a CORS preflight the server would never approve (no
  `Access-Control-Allow-Origin` header is sent anywhere in this app).
- **Path traversal**: `check_doc_path()` restricts doc ids to
  `[A-Za-z0-9_.-]{1,100}` (no `/`, so no traversal). File blob ids are
  restricted to exactly 32 lowercase hex chars before ever touching the
  filesystem (`GET /_blob/{id}`, `DELETE /api/files/{id}`), and uploaded
  files are always written under a server-generated id
  (`new_id()`/`bin2hex(random_bytes(16))`), never a client-supplied name.
- **Auth/session**: passwords hashed with `password_hash()`/
  `PASSWORD_DEFAULT` (bcrypt today, transparently upgrades if PHP's
  default ever changes). Session tokens are random 32-byte values; only
  their SHA-256 hash is ever stored (`sessions.token_hash`), the raw
  token lives only in an HttpOnly/SameSite=Lax cookie (plus `Secure` when
  served over HTTPS). Login attempts are rate-limited per IP (10 per 15
  minutes) via the DB-backed `login_attempts` table.
- **Admin-only delete enforcement** (`enforce_no_array_shrink()` /
  `check_no_array_shrink()` in `api.php`, added on
  `claude/permissions-poster-roles`): re-derived the intended behavior
  from its own doc comment and confirmed the code matches — a non-admin
  PUT that shrinks any array anywhere in the doc, or clears an existing
  `poster` to `null`, is rejected with 403; admins and brand-new docs
  (`$before === null`, i.e. card creation) are exempt. This was already
  verified behaviorally by porting the same algorithm to JS and running 9
  scenarios against it (see that branch's commit message) — this pass
  confirms the PHP itself matches that verified logic, not just the
  ported copy.
- **File upload type validation**: both the client (`TYPES` map) and
  server (`FILE_TYPES` allowlist in `api.php`) restrict uploads to a
  fixed set of MIME types; the server never trusts a client-asserted type
  without checking it against that allowlist.

## Not in scope for this pass

Live browser-based testing (actual XSS payload injection, actual CSRF
request from a second origin, actual auth bypass attempts against the
running site) — flagged in `HANDOFF.md` as something to do deliberately,
with the user's live site and supervision, rather than something to
attempt unsupervised from here.
