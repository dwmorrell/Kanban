<?php
/**
 * Front controller for Event Board's PHP API.
 *
 * CRUD endpoints: GET /api/status, GET /api/state, PUT/DELETE
 * /api/docs/{col}/{id}, GET /api/changes (polling, replacing the original
 * Node version's SSE /api/events), auth/admin endpoints (/api/setup,
 * /api/login, /api/logout, /api/password, /api/me, /api/users,
 * /api/test-email), file upload/download (/api/files, /_blob/{id}), and the
 * email-notification hook on doc writes.
 *
 * public_html/.htaccess routes /api/* and /_blob/* here.
 */
declare(strict_types=1);

require_once __DIR__ . '/lib/http.php';
require_once __DIR__ . '/lib/mailer.php';

const COLLECTIONS = ['shows', 'tasks', 'config'];
const FILE_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp',
    'text/plain', 'text/csv', 'text/markdown', 'video/mp4'];

/** Where uploaded blobs live on disk. Created on first use if missing. */
function upload_dir(): string
{
    $dir = defined('UPLOAD_DIR') ? UPLOAD_DIR : (__DIR__ . '/private/uploads');
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    return $dir;
}

function max_upload_bytes(): int
{
    $mb = defined('MAX_UPLOAD_MB') ? (int) MAX_UPLOAD_MB : 25;
    return $mb * 1024 * 1024;
}

/** @throws ApiError 404 not_found / 400 invalid_argument */
function check_doc_path(string $col, string $id): void
{
    if (!in_array($col, COLLECTIONS, true)) {
        throw new ApiError(404, 'not_found', 'Unknown collection.');
    }
    if (!preg_match('/^[A-Za-z0-9_.\-]{1,100}$/', $id)) {
        throw new ApiError(400, 'invalid_argument', 'Invalid card id.');
    }
}

/**
 * For non-admin edits: refuses an update where any array anywhere in the
 * doc got shorter compared to $before - the generic shape of "something
 * was removed" for this app's schema (checklist items, run-of-show lines,
 * vendor rows, waiting-on entries, file/linked-card ids: every one of
 * these is a plain JSON array with no reliable per-element identity to
 * match against, so a length check is the robust option rather than
 * trying to track which specific element went missing). Also blocks
 * clearing an existing poster image to null - crew can replace it, but
 * only an admin can remove it outright. Admins are exempt; a brand new
 * doc ($before === null, i.e. card creation) has nothing to compare
 * against and is always allowed, matching the UI (anyone can create a
 * card and move it to its finished stage - only deleting data is locked
 * down).
 *
 * The matching client-side half of this (hiding every delete-type button
 * for non-admins) is in index.html's isAdmin()/checklist()/rosBlock() etc.
 * - that's the UX, this is the actual security boundary, since a hidden
 * button alone wouldn't stop a direct API call.
 *
 * @throws ApiError 403 forbidden
 */
function enforce_no_array_shrink(mixed $before, mixed $after, bool $isAdmin): void
{
    if ($isAdmin || !is_array($before)) {
        return;
    }
    if (isset($before['poster']) && $before['poster'] !== null
        && (!is_array($after) || !isset($after['poster']) || $after['poster'] === null)) {
        throw new ApiError(403, 'forbidden', 'Only an admin can remove the poster image.');
    }
    check_no_array_shrink($before, $after);
}

/**
 * Recursive half of enforce_no_array_shrink(). Elements are compared
 * pairwise by index up to $before's original length - safe here because
 * every "add" in this app's UI appends at the end and every "remove"
 * splices a single index out, so a shrink always shows up as a length
 * decrease, never as same-length-but-reordered. A UI that inserted into
 * the middle of one of these arrays would need a different check than
 * this one.
 *
 * @throws ApiError 403 forbidden
 */
function check_no_array_shrink(mixed $before, mixed $after): void
{
    if (!is_array($before)) {
        return;
    }
    if (array_is_list($before)) {
        if (!is_array($after) || !array_is_list($after) || count($after) < count($before)) {
            throw new ApiError(403, 'forbidden', 'Only an admin can remove items from a card.');
        }
        foreach ($before as $i => $v) {
            check_no_array_shrink($v, $after[$i] ?? null);
        }
        return;
    }
    // Object-shaped (string-keyed): every key present in $before must
    // still be present in $after. A key silently dropped from the request
    // body is just as effective a deletion as shrinking an array would be
    // - e.g. omitting "vendors" entirely rather than sending it with fewer
    // entries - so it has to be rejected the same way, not skipped.
    if (!is_array($after)) {
        throw new ApiError(403, 'forbidden', 'Only an admin can remove items from a card.');
    }
    foreach ($before as $k => $v) {
        if (!array_key_exists($k, $after)) {
            throw new ApiError(403, 'forbidden', 'Only an admin can remove items from a card.');
        }
        check_no_array_shrink($v, $after[$k]);
    }
}

/** Public user list for API responses, same shape as server.js's userPayload(). */
function user_payload(): array
{
    return array_map(
        static fn (array $u): array => [
            'id' => $u['id'],
            'email' => $u['email'],
            'name' => $u['name'],
            'role' => $u['role'],
        ],
        Q::listUsers()
    );
}

$router = new Router();

$router->add('GET', '/api/status', function (): void {
    $user = current_user();
    send_json(200, [
        'setup' => Q::countUsers() === 0,
        'user' => public_user($user),
        'mail' => mail_enabled(),
    ]);
});

$router->add('GET', '/api/state', function (array $params, ?array $user): void {
    // Map keyed by arbitrary doc id, built as stdClass (not an assoc array)
    // so json_encode always emits a JSON object even when a collection is
    // empty or happens to contain only numeric-looking ids — see
    // lib/http.php's file header for why that distinction matters.
    $docs = (object) ['shows' => (object) [], 'tasks' => (object) [], 'config' => (object) []];
    foreach (Q::allDocs() as $row) {
        if (property_exists($docs, $row['col'])) {
            $docs->{$row['col']}->{$row['id']} = decode_doc_data($row['data']);
        }
    }
    send_json(200, [
        'docs' => $docs,
        'users' => user_payload(),
        'me' => public_user($user),
        'mail' => mail_enabled(),
        // Seeds the frontend's first /api/changes poll cursor, so it doesn't
        // redeliver this entire snapshot again a moment later (harmless if
        // it did, since db.apply() is idempotent, but wasteful).
        'cursor' => Q::currentSeq(),
    ]);
}, 'user');

$router->add('PUT', '/api/docs/:col/:id', function (array $params, ?array $user): void {
    [$col, $id] = [$params['col'], $params['id']];
    check_doc_path($col, $id);
    $json = read_json_doc(600 * 1024);
    // Read in assoc mode here (not decode_doc_data()'s object mode): this is
    // only for reading a few known fields (title/waiting/assignee/etc.) for
    // notify_changes() below, and for enforce_no_array_shrink()'s diff,
    // never re-serialized whole. See lib/http.php's file header on why
    // that distinction matters.
    $beforeRaw = Q::getDoc($col, $id);
    $before = $beforeRaw !== null ? json_decode($beforeRaw, true) : null;
    $after = json_decode($json, true);
    if ($col !== 'config' && is_array($after)) {
        enforce_no_array_shrink($before, $after, ($user['role'] ?? '') === 'admin');
    }
    Q::putDoc($col, $id, $json, now_ms(), $user['id']);
    send_json(200, ['ok' => true]);
    finish_response();
    if ($col !== 'config' && is_array($after)) {
        notify_changes($col, $id, is_array($before) ? $before : null, $after, $user);
    }
}, 'user');

$router->add('DELETE', '/api/docs/:col/:id', function (array $params, ?array $user): void {
    check_doc_path($params['col'], $params['id']);
    Q::delDoc($params['col'], $params['id'], now_ms(), $user['id']);
    send_json(200, ['ok' => true]);
}, 'admin');

$router->add('GET', '/api/changes', function (array $params, ?array $user): void {
    // `since` is a seq cursor (from /api/state's or a previous /api/changes
    // response's `cursor`), not a timestamp — see docsSince()'s docblock in
    // lib/db.php for why `updated` alone isn't safe to use as the cursor.
    $sinceRaw = $_GET['since'] ?? null;
    $since = (is_string($sinceRaw) && ctype_digit($sinceRaw)) ? (int) $sinceRaw : 0;

    $rows = Q::docsSince($since);
    $cursor = $since;
    $docs = [];
    foreach ($rows as $row) {
        $docs[] = [
            'col' => $row['col'],
            'id' => $row['id'],
            'data' => decode_doc_data($row['data']),
            'updated' => (int) $row['updated'],
        ];
        $cursor = max($cursor, (int) $row['seq']);
    }

    send_json(200, [
        'docs' => $docs,
        'users' => user_payload(),
        'cursor' => $cursor,
        'serverTime' => now_ms(),
    ]);
}, 'user');

/* ---------- auth ---------- */

$router->add('POST', '/api/setup', function (): void {
    if (Q::countUsers() > 0) {
        throw new ApiError(409, 'already_setup', 'The board already has an admin. Sign in instead.');
    }
    $b = read_json_body();
    $email = clean_email($b['email'] ?? '');
    if (!valid_email($email)) {
        throw new ApiError(400, 'invalid_email', 'Enter a valid email address.');
    }
    check_new_password($b['password'] ?? null);
    $id = new_id();
    $name = trim((string) ($b['name'] ?? ''));
    $name = $name !== '' ? substr($name, 0, 80) : $email;
    Q::addUser($id, $email, $name, 'admin', hash_password((string) $b['password']), now_ms());
    start_session($id);
    send_json(200, ['user' => public_user(Q::userById($id))]);
});

$router->add('POST', '/api/login', function (): void {
    rate_limit();
    $b = read_json_body();
    $user = Q::userByEmail(clean_email($b['email'] ?? ''));
    if ($user === null || !check_password((string) ($b['password'] ?? ''), $user['pass'])) {
        throw new ApiError(401, 'bad_login', 'Wrong email or password.');
    }
    start_session($user['id']);
    send_json(200, ['user' => public_user($user)]);
});

$router->add('POST', '/api/logout', function (): void {
    end_session();
    send_json(200, ['ok' => true]);
});

/* ---------- your own account ---------- */

$router->add('PATCH', '/api/me', function (array $params, ?array $user): void {
    $b = read_json_body();
    if (is_string($b['name'] ?? null)) {
        $name = trim($b['name']);
        Q::setUserName($name !== '' ? substr($name, 0, 80) : $user['email'], $user['id']);
    }
    if (array_key_exists('notifyEmail', $b)) {
        Q::setUserNotify((bool) $b['notifyEmail'], $user['id']);
    }
    // No broadcast needed: unlike Node's SSE push, every /api/changes poll
    // already re-fetches the full user list fresh (see user_payload() call
    // there), so the next poll picks this up automatically.
    send_json(200, ['user' => public_user(Q::userById($user['id']))]);
}, 'user');

$router->add('POST', '/api/password', function (array $params, ?array $user): void {
    rate_limit();
    $b = read_json_body();
    if (!check_password((string) ($b['current'] ?? ''), $user['pass'])) {
        throw new ApiError(400, 'bad_password', 'Your current password is wrong.');
    }
    check_new_password($b['next'] ?? null);
    Q::setUserPass(hash_password((string) $b['next']), $user['id']);
    Q::delUserSessionsExcept($user['id'], $user['sessionTokenHash']);
    send_json(200, ['ok' => true]);
}, 'user');

/* ---------- admin: logins ---------- */

$router->add('POST', '/api/users', function (array $params, ?array $actor): void {
    $b = read_json_body();
    $email = clean_email($b['email'] ?? '');
    if (!valid_email($email)) {
        throw new ApiError(400, 'invalid_email', 'Enter a valid email address.');
    }
    if (Q::userByEmail($email) !== null) {
        throw new ApiError(409, 'exists', "$email already has a login.");
    }
    check_new_password($b['password'] ?? null);
    $role = ($b['role'] ?? null) === 'admin' ? 'admin' : 'member';
    $name = trim((string) ($b['name'] ?? ''));
    $name = $name !== '' ? substr($name, 0, 80) : $email;
    $password = (string) $b['password'];
    Q::addUser(new_id(), $email, $name, $role, hash_password($password), now_ms());
    // $password only exists in plaintext for the duration of this request
    // (it's hashed immediately above and never recoverable after) - this
    // is the only place a welcome email naming it can ever be sent from.
    if (!empty($b['sendInvite'])) {
        try {
            send_account_email($email, $name, $password, (($actor['name'] ?? '') !== '' ? $actor['name'] : $actor['email']), true);
        } catch (Throwable $e) {
            error_log('Welcome email failed: ' . $e->getMessage());
        }
    }
    // No broadcast needed here either — see the /api/me handler's comment above.
    send_json(200, ['users' => user_payload()]);
}, 'admin');

$router->add('PATCH', '/api/users/:id', function (array $params, ?array $me): void {
    $target = Q::userById($params['id']);
    if ($target === null) {
        throw new ApiError(404, 'not_found', 'That login no longer exists.');
    }
    $b = read_json_body();
    if (is_string($b['name'] ?? null)) {
        $name = trim($b['name']);
        Q::setUserName($name !== '' ? substr($name, 0, 80) : $target['email'], $params['id']);
    }
    $role = $b['role'] ?? null;
    if ($role === 'admin' || $role === 'member') {
        if ($role === 'member' && $target['role'] === 'admin' && Q::countAdmins() <= 1) {
            throw new ApiError(400, 'last_admin', 'The board needs at least one admin.');
        }
        Q::setUserRole($role, $params['id']);
    }
    if (array_key_exists('password', $b)) {
        check_new_password($b['password']);
        $newPassword = (string) $b['password'];
        Q::setUserPass(hash_password($newPassword), $params['id']);
        if ($params['id'] !== $me['id']) {
            Q::delUserSessions($params['id']);
        }
        // Same plaintext-only-exists-this-request constraint as the
        // welcome email above - see send_account_email()'s docblock.
        if (!empty($b['sendInvite'])) {
            try {
                send_account_email($target['email'], $target['name'], $newPassword, (($me['name'] ?? '') !== '' ? $me['name'] : $me['email']), false);
            } catch (Throwable $e) {
                error_log('Password reset email failed: ' . $e->getMessage());
            }
        }
    }
    // No broadcast needed here either — see the /api/me handler's comment above.
    send_json(200, ['users' => user_payload()]);
}, 'admin');

$router->add('DELETE', '/api/users/:id', function (array $params, ?array $me): void {
    if ($params['id'] === $me['id']) {
        throw new ApiError(400, 'self', "You can't remove your own login.");
    }
    if (Q::userById($params['id']) !== null) {
        Q::delUser($params['id']);
        // No SSE streams to close here (polling, not push) — nothing else to do.
    }
    // No broadcast needed here either — see the /api/me handler's comment above.
    send_json(200, ['users' => user_payload()]);
}, 'admin');

/* ---------- files ---------- */

$router->add('POST', '/api/files', function (array $params, ?array $user): void {
    // Sent as multipart/form-data (a real file field named "file", plus a
    // "type" field) - the standard encoding any real <input type=file>
    // form produces - rather than a raw POST body. The host's ModSecurity
    // WAF was returning a 406 for PDF uploads specifically (never images
    // or text) when sent raw.
    if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
        // Either nothing was sent, or PHP dropped the whole request before
        // populating $_FILES/$_POST at all because it exceeded
        // post_max_size (which leaves no error code to read here) - treat
        // a missing file this early in a real upload attempt as over the
        // size limit, the far more likely cause than a client sending no
        // file at all.
        throw new ApiError(413, 'too_large', 'That is over the size limit.');
    }
    $error = (int) $_FILES['file']['error'];
    if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
        throw new ApiError(413, 'too_large', 'That is over the size limit.');
    }
    if ($error !== UPLOAD_ERR_OK) {
        throw new ApiError(400, 'invalid_request', 'That file could not be uploaded.');
    }

    $type = strtolower(trim((string) ($_POST['type'] ?? '')));
    if (!in_array($type, FILE_TYPES, true)) {
        throw new ApiError(415, 'unsupported_type', 'That file type is not allowed. Use PDF, images, text or MP4.');
    }

    $size = (int) $_FILES['file']['size'];
    if ($size > max_upload_bytes()) {
        throw new ApiError(413, 'too_large', 'That is over the size limit.');
    }
    if ($size <= 0) {
        throw new ApiError(400, 'invalid_request', 'That file is empty.');
    }

    $name = (string) $_FILES['file']['name'];
    if ($name === '') {
        $name = 'file';
    }
    // Strip path separators and control characters, same set server.js's
    // name.replace(/[\\/\r\n"\x00-\x1f]/g, '_') strips.
    $name = preg_replace('#[\\\\/\r\n"\x00-\x1f]#', '_', $name);
    $name = substr($name, 0, 200);
    if ($name === '') {
        $name = 'file';
    }

    $id = new_id();
    // move_uploaded_file() (not file_put_contents()) verifies the source
    // path genuinely came from this request's multipart upload, which is
    // the whole point of using it over a plain file copy here.
    if (!move_uploaded_file($_FILES['file']['tmp_name'], upload_dir() . '/' . $id)) {
        throw new ApiError(500, 'error', 'Could not save that file.');
    }
    Q::addFile($id, $name, $type, $size, now_ms(), $user['id']);
    send_json(200, ['id' => $id, 'url' => "/_blob/$id", 'sizeBytes' => $size, 'contentType' => $type]);
}, 'user');

$router->add('GET', '/_blob/:id', function (array $params, ?array $user): void {
    $id = $params['id'];
    // Matches files.id's CHAR(32) hex format — also doubles as a path-
    // traversal guard, since this value becomes part of a filesystem path.
    $f = preg_match('/^[0-9a-f]{32}$/', $id) ? Q::getFile($id) : null;
    $path = $f !== null ? upload_dir() . '/' . $f['id'] : null;
    if ($f === null || !is_file($path)) {
        throw new ApiError(404, 'not_found', 'That file is no longer here.');
    }
    http_response_code(200);
    header('Content-Type: ' . $f['type']);
    header('Content-Length: ' . (string) filesize($path));
    header("Content-Disposition: inline; filename*=UTF-8''" . rawurlencode($f['name']));
    header('Cache-Control: private, max-age=86400');
    readfile($path);
}, 'user');

$router->add('DELETE', '/api/files/:id', function (array $params, ?array $user): void {
    $id = $params['id'];
    if (!preg_match('/^[0-9a-f]{32}$/', $id)) {
        throw new ApiError(400, 'invalid_request', 'Invalid file id.');
    }
    $f = Q::getFile($id);
    // Only the uploader or an admin can delete a given blob - this
    // endpoint has no idea which card (if any) references the id, so
    // without this check any signed-in user could delete any other
    // user's file out from under a card's files/poster reference,
    // sidestepping the admin-only-delete rule on the doc itself (that
    // rule blocks removing the *reference*, but not the underlying blob).
    // Still 'user'-level (not admin-level) so a non-admin replacing their
    // own poster can clean up the blob it's replacing.
    if ($f !== null && $f['user_id'] !== $user['id'] && $user['role'] !== 'admin') {
        throw new ApiError(403, 'forbidden', 'Only the person who uploaded this file, or an admin, can remove it.');
    }
    if ($f !== null) {
        Q::delFile($id);
        @unlink(upload_dir() . '/' . $id);
    }
    send_json(200, ['deleted' => $f !== null]);
}, 'user');

$router->add('POST', '/api/test-email', function (array $params, ?array $user): void {
    if (!mail_enabled()) {
        throw new ApiError(400, 'mail_off', 'Email is not set up. Define MAIL_ENABLED in config.php and restart.');
    }
    try {
        send_mail($user['email'], 'Event Board test email', 'Email alerts from Event Board are working.');
    } catch (Throwable $e) {
        throw new ApiError(502, 'mail_failed', 'The email could not be sent. The mail server said: ' . $e->getMessage());
    }
    send_json(200, ['ok' => true, 'to' => $user['email']]);
}, 'admin');

$router->add('POST', '/api/feedback', function (array $params, ?array $user): void {
    $b = read_json_body();
    $message = trim((string) ($b['message'] ?? ''));
    if ($message === '') {
        throw new ApiError(400, 'invalid_request', 'Write something before sending.');
    }
    $message = substr($message, 0, 5000);
    $page = trim((string) ($b['page'] ?? ''));
    $who = ($user['name'] ?? '') !== '' ? $user['name'] : $user['email'];

    // Always logged, regardless of whether FEEDBACK_EMAIL is configured or
    // the send succeeds — a fallback record visible via cPanel's error log,
    // not just lost if mail() fails or the setting was never filled in.
    error_log(sprintf(
        'Feedback from %s <%s>%s: %s',
        $who,
        $user['email'],
        $page !== '' ? " ($page)" : '',
        $message
    ));

    $to = defined('FEEDBACK_EMAIL') ? trim((string) FEEDBACK_EMAIL) : '';
    $emailed = false;
    if ($to !== '') {
        try {
            // Unconditional, not send_mail(): feedback always attempts to go
            // to this one fixed address regardless of whether the general
            // MAIL_ENABLED-gated @ mention/assignment alerts are turned on.
            send_mail_unconditional(
                $to,
                "Event Board feedback from $who",
                "From: $who <{$user['email']}>\n" . ($page !== '' ? "Page: $page\n" : '') . "\n$message\n"
            );
            $emailed = true;
        } catch (Throwable $e) {
            error_log('Feedback email failed: ' . $e->getMessage());
        }
    }
    send_json(200, ['ok' => true, 'emailed' => $emailed]);
}, 'user');

run_api($router);
