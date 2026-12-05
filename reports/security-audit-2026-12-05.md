# Event Board security audit — 2026-12-05

Static code review only (no live requests against the production site). Scope:
`public_html/*.php`, `public_html/lib/*.php`, `public_html/index.html`
(the `claude/extract-js-css` app.js/style.css split has not landed on `main`,
so the frontend is still all inline in `index.html`).

## Summary

No confirmed XSS, SQL injection, CSRF, or path-traversal vulnerabilities in
the code on `main`. One real permission-enforcement bypass was found, but it
is on the **unmerged** `claude/permissions-poster-roles` branch, not on
`main` — it needs fixing before that branch merges. One related, smaller
permission gap already exists on `main` itself. Details below.

## XSS — no issues found

Every place user-supplied text is rendered into HTML in `index.html` goes
through the `esc()` helper (`index.html:321`, a standard
`&<>"'`-entity escaper), including titles, notes, comments, vendor rows,
run-of-show lines, security-section text, wait-on entries, file names, and
`title=`/`value=`/`aria-label=` attributes built from user data. Spot-checked
`commentBlock()`, `waitBlock()`, `vendorsBlock()`, `rosBlock()`,
`securityBlock()`, `fileRow()`, card title rendering, and the mention/link
suggestion popups — all consistently escaped. `toast()`
(`index.html:337`) uses `textContent`, not `innerHTML`, so the one place a
raw filename reaches it (`index.html:970`) is also safe.

## SQL injection — no issues found

`lib/db.php`'s `Q::` class is the only DB access point in the app (cron
scripts included) and every query is a parameterized `PDO::prepare()` +
`execute($params)` call. No string-concatenated SQL anywhere, including the
dynamic-looking `cron/backup.php::backup_dump_table()` — its `` `$table` ``
interpolation only ever receives one of the hardcoded `BACKUP_TABLES`
constants, never attacker input, and values are quoted via `PDO::quote()`
(explicitly not `addslashes()`).

## CSRF — no issues found

`lib/http.php:250-253`'s `run_api()` rejects any non-GET `/api/*` request
that lacks `X-Requested-With: XMLHttpRequest`. A cross-origin `fetch`/XHR
can't attach a custom header without a CORS preflight, which the server
never approves (no `Access-Control-Allow-*` headers are ever sent), and a
plain cross-site `<form>` POST can't set a custom header at all. This
correctly blocks the classic CSRF vectors given the session cookie is
`SameSite=Lax` + `HttpOnly` (`lib/auth.php:150-163`).

## Path traversal — no issues found

- `check_doc_path()` (`api.php:42-50`) validates `col` against a collection
  allowlist and `id` against `^[A-Za-z0-9_.\-]{1,100}$` — this id is only
  ever used as a parameterized DB key (`docs.col`/`docs.id`), never touches
  the filesystem, so the permitted `.`/`-`/`_` characters are harmless here.
- `/_blob/:id` (`api.php:337-352`) and `DELETE /api/files/:id`
  (`api.php:354-365`) both require `^[0-9a-f]{32}$` *before* building a
  filesystem path from `$id`, which rules out `/`, `\`, and `..` outright.
- `public_html/private/.htaccess` denies all direct web access to
  `uploads/`/`backups/` recursively, so even a guessed file id can only be
  fetched through the authenticated `/_blob/{id}` route.

## Auth / session handling — no issues found

- Passwords: `password_hash()`/`password_verify()` with `PASSWORD_DEFAULT`
  (`lib/auth.php:68-81`), 8-char minimum (`check_new_password()`), never
  logged or returned (`public_user()` never includes `pass`).
- Sessions: random 32-byte token, only its SHA-256 hash stored server-side
  (`lib/auth.php:166-172`), `HttpOnly` + `SameSite=Lax` + conditional
  `Secure` cookie (`lib/auth.php:150-163`), sessions revoked on password
  change (`api.php:213`) and on an admin-forced password reset for another
  user (`api.php:256-258`).
- Rate limiting: DB-backed, 10 attempts / 15 min per IP
  (`lib/auth.php:245-262`), applied before credential checks on both
  `/api/login` and `/api/password`.
- `client_ip()` only trusts `CF-Connecting-IP`/`X-Forwarded-For` when
  `TRUST_PROXY` is explicitly set in `config.php`, so rate limiting can't be
  trivially bypassed by header-spoofing on a default shared-hosting
  deployment.

## Permissions — one confirmed bypass (unmerged branch), one pre-existing gap

### 1. `enforce_no_array_shrink()` can be bypassed by omitting the key entirely — `claude/permissions-poster-roles` branch, `public_html/api.php:97-122` (unmerged, not on `main`)

**What's wrong:** The function's own doc comment states its purpose: block a
non-admin from removing items from any array in a card, since a hidden
"delete" button alone isn't a security boundary — "this is the actual
security boundary" (lines 68-70 of that branch's diff). It does this by
comparing `$before`/`$after` by index and rejecting a drop in `count()`.

But for object-shaped (string-keyed) values, the recursive half only
compares keys that exist in **both** `$before` and `$after`:

```php
foreach ($before as $k => $v) {
    if (array_key_exists($k, $after)) {
        check_no_array_shrink($v, $after[$k]);
    }
}
```

A missing key is silently skipped — the doc comment calls this "a different
kind of change... isn't this function's concern." In practice this means a
non-admin can delete an entire array's worth of content (every entry in
`waiting`, `vendors`, `files`, `runOfShow`, a checklist's `items`, etc.) in
one `PUT /api/docs/:col/:id` by simply omitting that key from the submitted
JSON body, instead of sending a same-or-longer array for it. The normal
frontend never does this (every card object always carries all its keys,
even as empty arrays — see `index.html:283,316,351`), so it's only reachable
via a direct API call, which is exactly the threat this function says it
exists to stop. The explicit `poster` check right above it (lines 79-82)
already handles this same "key went missing" case correctly for that one
field — the general array case doesn't get the same treatment.

**Fix:** drop the `array_key_exists()` guard so a missing key is treated the
same as a `null`/absent value (which `check_no_array_shrink()` already
handles safely, since it returns immediately for a non-array `$before`):

```php
foreach ($before as $k => $v) {
    check_no_array_shrink($v, $after[$k] ?? null);
}
```

This only changes behavior for keys whose `$before` value was itself an
array — a non-admin omitting an unrelated scalar field is still unaffected.

This branch is unmerged and this repo was told not to merge it; flagging so
it gets fixed as part of that branch's own review, before it lands.

### 2. `DELETE /api/files/:id` has no admin/ownership check — `public_html/api.php:354-365` (on `main`, pre-existing)

**What's wrong:** Any signed-in user can permanently delete *any* uploaded
file by id (`'user'` auth, no check against `$f['user_id']` or the caller's
role):

```php
$router->add('DELETE', '/api/files/:id', function (array $params, ?array $user): void {
    ...
    $f = Q::getFile($id);
    if ($f !== null) {
        Q::delFile($id);
        @unlink(upload_dir() . '/' . $id);
    }
    ...
}, 'user');
```

A card's `files` array entry referencing that id survives (this endpoint
only touches the `files` table/blob, not the card doc), so the result is a
dead link in the card rather than a clean removal, but the underlying file
is irrecoverably gone. This sits awkwardly next to the `permissions-poster-
roles` branch's intent of making deletion admin-only: removing a file's
*reference* from a card's `files` array is blocked for non-admins by
`enforce_no_array_shrink()` on that branch, but deleting the file's actual
*content* directly via this endpoint is not gated at all, on either branch.

This is low severity for this app's threat model (an internal venue crew,
not a multi-tenant system; nothing more sensitive than event/task file
attachments), so it's reported for awareness rather than as urgent — decide
intentionally whether "any member can delete any file" is acceptable, or
restrict it the same way card-array deletion is restricted (e.g. require
`$user['role'] === 'admin' || $f['user_id'] === $user['id']`).

## Not re-reviewed

`lib/apps_script_client.php` and the Apps Script Web App it talks to
(`cron/workorder_sync.php`'s dependency) were not re-audited here; they were
covered by the "Replace Google Cloud service account with a free Apps
Script Web App" change and aren't part of this run's focus.
