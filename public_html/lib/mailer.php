<?php
/**
 * Email alerts, via PHP's built-in mail() rather than configuring SMTP by
 * hand — cPanel wires mail() up out of the box, and this keeps the app at
 * zero third-party dependencies. The general @ mention/assignment alerts
 * (send_mail()) are off unless MAIL_ENABLED is defined truthy in
 * config.php; the feedback link (send_mail_unconditional()) always
 * attempts to send regardless, since it's a fixed, deliberately-configured
 * destination, not the opt-in per-user notification system.
 */
declare(strict_types=1);

require_once __DIR__ . '/auth.php';

function mail_enabled(): bool
{
    return defined('MAIL_ENABLED') && MAIL_ENABLED === true;
}

function mail_from(): string
{
    return defined('MAIL_FROM') ? MAIL_FROM : 'Event Board <no-reply@localhost>';
}

/**
 * Raw mail() call shared by send_mail()/send_mail_unconditional() — not
 * gated on mail_enabled() itself, callers decide that.
 * @throws RuntimeException if mail() itself reports failure.
 */
function send_mail_unconditional(string $to, string $subject, string $text): bool
{
    $headers = 'From: ' . mail_from() . "\r\n" . "Content-Type: text/plain; charset=utf-8\r\n";
    // mail()'s return value only means "handed off to the local MTA" — not a
    // delivery guarantee — but it's good enough to report "the request
    // didn't fail outright".
    if (!mail($to, $subject, $text, $headers)) {
        throw new RuntimeException('mail() reported failure.');
    }
    return true;
}

/** Gated on MAIL_ENABLED — the general @ mention/assignment alert path. */
function send_mail(string $to, string $subject, string $text): bool
{
    if (!mail_enabled()) {
        return false;
    }
    return send_mail_unconditional($to, $subject, $text);
}

function skip_mail(string $email, array $actor): bool
{
    return !valid_email($email) || str_ends_with($email, '@example.com') || $email === $actor['email'];
}

/**
 * Whether $email's own notify-me preference (Team → Your account) allows
 * an @ mention / assignment email - a per-person opt-out layered on top
 * of (not instead of) mail_enabled()'s board-wide switch. Someone without
 * a login (no matching users row, e.g. crew added under Team who was
 * never given an account) has no such preference to check, so this
 * defaults to true for them - same behavior as before this setting existed.
 */
function should_notify(string $email): bool
{
    $u = Q::userByEmail($email);
    return $u === null || (bool) $u['notify_email'];
}

/**
 * Everyone @mentions can resolve against: the team roster (config/team)
 * plus every registered login, same shape and same precedence (team entry
 * wins over a login with the same email) as the frontend's people().
 */
function mention_roster(): array
{
    $out = [];
    $teamRaw = Q::getDoc('config', 'team');
    $team = $teamRaw !== null ? json_decode($teamRaw, true) : null;
    if (is_array($team) && is_array($team['people'] ?? null)) {
        foreach ($team['people'] as $p) {
            if (is_array($p) && !empty($p['email'])) {
                $out[strtolower((string) $p['email'])] = (string) ($p['name'] ?? $p['email']);
            }
        }
    }
    foreach (Q::listUsers() as $u) {
        $email = strtolower((string) $u['email']);
        if (!isset($out[$email])) {
            $out[$email] = (string) ($u['name'] ?: $u['email']);
        }
    }
    return $out; // email => name
}

/**
 * Same first-name resolution rule as the frontend's resolveMentionName():
 * an exact (case-insensitive) match on the roster name's first word.
 * Mentioning by first name alone is inherently ambiguous when two
 * teammates share one - treated as no match rather than guessing.
 */
function resolve_mention_name(string $firstName, array $roster): ?string
{
    $q = strtolower($firstName);
    $match = null;
    foreach ($roster as $email => $name) {
        $name = trim($name);
        if ($name === '') {
            continue;
        }
        $first = strtolower(explode(' ', $name)[0]);
        if ($first === $q) {
            if ($match !== null) {
                return null; // ambiguous - more than one match
            }
            $match = $email;
        }
    }
    return $match;
}

/** @return array<string,true> set of emails mentioned in $text */
function extract_mentions(string $text, array $roster): array
{
    $out = [];
    if (preg_match_all('/@([A-Za-z][A-Za-z\'-]{1,30})/', $text, $m)) {
        foreach ($m[1] as $word) {
            $email = resolve_mention_name($word, $roster);
            if ($email !== null) {
                $out[$email] = true;
            }
        }
    }
    return $out;
}

/**
 * Flattens every string leaf of $data into path => text pairs (e.g.
 * "sections.lighting.notes" => "..."), so extract_mentions() can be run
 * against any free-text field without the caller needing to know this
 * doc's exact shape. Path strings don't need to match the frontend's
 * sectionId scheme exactly - only used here to pair up $before/$after's
 * value for the *same* field, nothing else reads these paths.
 */
function flatten_text_fields(mixed $data, string $prefix = ''): array
{
    $out = [];
    if (!is_array($data)) {
        return $out;
    }
    foreach ($data as $k => $v) {
        $path = $prefix === '' ? (string) $k : $prefix . '.' . $k;
        if (is_string($v)) {
            $out[$path] = $v;
        } elseif (is_array($v)) {
            $out = array_merge($out, flatten_text_fields($v, $path));
        }
    }
    return $out;
}

/**
 * Generalized @mention alerts across every free-text field on the doc -
 * separate from (and skips re-scanning) the "waiting" array, which already
 * has its own dedicated notification path above using the entry's actual
 * email, not text-mention parsing. A mention only emails if it's new in
 * this specific field compared to $before - the same before/after diff
 * notify_changes() already does for "waiting"/"assignee", just generalized
 * to any string anywhere in the doc, so editing a field that already had
 * "@Jamie" in it from a prior save never re-fires on every autosave tick.
 */
function notify_mentions(string $kind, string $title, string $who, string $link, ?array $before, array $after, array $actor): void
{
    $roster = mention_roster();
    $beforeScan = $before;
    if (is_array($beforeScan)) {
        unset($beforeScan['waiting']);
    }
    $afterScan = $after;
    unset($afterScan['waiting']);
    $beforeFields = flatten_text_fields($beforeScan ?? []);
    $afterFields = flatten_text_fields($afterScan);

    $alreadyNotified = [];
    foreach ($afterFields as $path => $text) {
        $afterMentions = extract_mentions($text, $roster);
        if (!$afterMentions) {
            continue;
        }
        $beforeMentions = isset($beforeFields[$path]) ? extract_mentions($beforeFields[$path], $roster) : [];
        foreach ($afterMentions as $email => $true) {
            if (isset($beforeMentions[$email]) || isset($alreadyNotified[$email])) {
                continue; // not new in this field, or already emailed for another field in this same save
            }
            if (skip_mail($email, $actor) || !should_notify($email)) {
                continue;
            }
            $alreadyNotified[$email] = true;
            try {
                send_mail($email, "$who mentioned you: $title", "$who mentioned you in the $kind \"$title\" on Event Board.$link");
            } catch (Throwable $e) {
                error_log('Email failed: ' . $e->getMessage());
            }
        }
    }
}

/**
 * Fire-and-forget email alerts after a doc write: @ mentions in "waiting"
 * that weren't already there before, a new task assignee, and (via
 * notify_mentions() below) @mentions anywhere else in the doc's free text.
 * Never throws past this function — callers should still wrap it, since
 * mail() itself can throw (see send_mail()), and a mail failure must never
 * fail the request that triggered it (mirrors server.js's
 * `.catch((e) => console.error('Email failed:', e.message))`).
 *
 * $before/$after are assoc-decoded doc bodies (or null for $before, on a
 * brand new doc), $actor is the acting user's row from Q::userById()/
 * current_user().
 */
function notify_changes(string $col, string $id, ?array $before, array $after, array $actor): void
{
    if (!mail_enabled()) {
        return;
    }
    $kind = $col === 'tasks' ? 'task' : 'event';
    $title = (string) ($after['title'] ?? '');
    $title = $title !== '' ? $title : "Untitled $kind";
    $who = ($actor['name'] ?? '') !== '' ? $actor['name'] : $actor['email'];
    $link = (defined('BASE_URL') && BASE_URL !== '')
        ? "\n\nOpen the card: " . rtrim(BASE_URL, '/') . "/#card-$id"
        : '';

    $known = [];
    foreach ((array) ($before['waiting'] ?? []) as $w) {
        if (is_array($w) && isset($w['id'])) {
            $known[(string) $w['id']] = true;
        }
    }
    foreach ((array) ($after['waiting'] ?? []) as $w) {
        if (!is_array($w) || !empty($w['done']) || isset($known[(string) ($w['id'] ?? '')])) {
            continue;
        }
        $to = clean_email($w['email'] ?? '');
        if (skip_mail($to, $actor) || !should_notify($to)) {
            continue;
        }
        try {
            send_mail(
                $to,
                "$who is waiting on you: $title",
                "$who is waiting on you for the $kind \"$title\" on Event Board.\n\n"
                    . 'What they need: ' . (($w['what'] ?? '') !== '' ? $w['what'] : 'Your input') . $link
                    . "\n\nWhen it's handled, tick it off on the card so they know."
            );
        } catch (Throwable $e) {
            error_log('Email failed: ' . $e->getMessage());
        }
    }

    if ($col === 'tasks') {
        $to = clean_email($after['assignee'] ?? '');
        $prevTo = clean_email($before['assignee'] ?? '');
        if ($to !== '' && $to !== $prevTo && !skip_mail($to, $actor) && should_notify($to)) {
            $due = !empty($after['due']) ? "\nDue: " . $after['due'] : '';
            $notes = !empty($after['notes']) ? "\n\nNotes:\n" . substr((string) $after['notes'], 0, 1000) : '';
            try {
                send_mail($to, "$who assigned you a task: $title", "$who assigned you \"$title\" on Event Board.$due$notes$link");
            } catch (Throwable $e) {
                error_log('Email failed: ' . $e->getMessage());
            }
        }
    }

    notify_mentions($kind, $title, $who, $link, $before, $after, $actor);
}
