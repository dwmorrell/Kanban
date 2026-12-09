# Event Board

A shared board for the venue. It tracks every event across **Reelworks, Tracks, Lounge and Basement** (an event can now use more than one room at once) from first inquiry to settlement, alongside the crew's fabrication and maintenance tasks.

- **Events board.** Columns for each booking stage (Inquiry, Hold, Offer out, Confirmed, Advancing, Show ready, Settled). Drag cards between them. Rename, reorder, add or remove columns from the **⋯** menu on each column.
- **One card per event.** Each card has a room (or rooms), date, doors time, contact, booking notes, a pre-filled Run of Show, a Security & EMS section, and checklists for lighting, audio, staging, deco and rider verification. You can also attach riders, stage plots and screenshots.
- **Holds and clashes.** Two events sharing any room on the same date are flagged on each other's cards. If both are confirmed, the cards say **Double-booked**.
- **Comments.** A running, timestamped log on every card for updates and call-outs — a paper trail everyone on the board can see.
- **Tasks board.** Backlog, Up next, In progress and Done, for work that isn't tied to one event. Tasks in Up next and In progress are numbered in priority order, and you drag them to reprioritise. Assign tasks to fabricators and other crew.
- **@ mentions.** In the "Waiting on" box on any card, type `@` and pick someone, then what you need from them. They see it under **Waiting on me** and, if email is set up, get an email.
- **Linked cards.** Link an event to last year's version of it, or to the build task behind it, so its notes and files are one click away.
- **Calendar.** A month view of all events, plus task due dates.
- **Report a bug / feedback.** A link next to the view tabs lets anyone signed in send a note straight to the board's maintainer by email.

Everyone signs in with an email and password. The board checks for changes every few seconds, so everyone with it open sees updates without reloading.

---

## What you need

Plain shared hosting with:
- **cPanel**, with FTP access and the **"MySQL® Databases"** tool.
- cPanel **Cron Jobs** (used for the nightly backup and, if you use it, the work order sheet sync).

No SSH is required, and nothing here needs Node.js, Docker, or a VPS — this is built specifically to run on ordinary shared cPanel hosting.

## Deploying

### 1. Create the database

cPanel → **MySQL® Databases** → create a database and a database user, then add that user to the database with **All Privileges**. Note the three names it generates (cPanel usually prefixes the database and user name with your cPanel username, e.g. `myuser_eventboard` / `myuser_ebuser`) — you'll need them in step 3.

No separate schema-import step is needed for a brand new board: the first request (or the first cron script run) automatically creates every table it needs. If you're restoring from an existing backup instead, see "Backups" below.

### 2. Upload the files

Upload everything **inside** this repo's `public_html/` folder to your hosting account's web root via FTP — not the `public_html/` folder itself, its contents. Make sure your FTP client is set to show hidden files, so `.htaccess` and `.user.ini` actually get uploaded; both are easy to miss and both matter (routing/security headers and upload size limits respectively).

The page's CSS and JavaScript live in their own files (`style.css`, `app.js`) rather than inline in `index.html`, so all three need to go up together whenever either changes. `index.html` loads them with a `?v=2` query string; browsers cache `.css`/`.js` aggressively, so after uploading a changed `style.css` or `app.js`, bump that number in `index.html` (or everyone's browser keeps the old cached copy until it expires on its own).

### 3. Configure `config.php`

Copy `config.sample.php` to `config.php` in the same folder, directly on the server (cPanel's File Manager, or rename after FTP upload) — never by committing it or pasting real credentials into chat. Fill in the real `DB_HOST`/`DB_NAME`/`DB_USER`/`DB_PASS` from step 1. `config.sample.php` documents every other optional setting (email alerts, backups, work order sync, etc.) inline.

### 4. Set folder permissions

FTP-created folders often land with permissions too restrictive for PHP to write to. Via cPanel's File Manager, set `private/`, `private/uploads/` and `private/backups/` to `755` (right-click → Permissions).

### 5. Create the admin account

Visit the site. The first visit prompts you to create the admin account.

### 6. Set up cPanel Cron Jobs

cPanel → **Cron Jobs** → **Add New Cron Job**, once for each job below. cPanel's cron environment may run a different PHP version than your site's vhost — cPanel's Cron Jobs page usually tells you the exact versioned binary path to use (e.g. `/usr/local/bin/php81`) instead of a bare `php`; use whatever it suggests for your account in place of the path shown here.

Nightly backup:
```
0 3 * * * /usr/local/bin/php81 /home/yourcpaneluser/public_html/cron/backup.php >/dev/null 2>&1
```

Work order sheet sync (optional — only does anything once `WORKORDER_APPS_SCRIPT_URL` is set in `config.php`):
```
*/15 * * * * /usr/local/bin/php81 /home/yourcpaneluser/public_html/cron/workorder_sync.php >/dev/null 2>&1
```

cPanel Cron Jobs run in the server's own system timezone, not something this app controls — set the times above with that in mind. After adding each job, run it once manually (or just wait for its first scheduled run) to confirm it works before relying on the schedule.

### Resetting a password with no admin signed in

With SSH or cPanel's Terminal app:
```
php public_html/cron/reset_password.php someone@yourvenue.com NewPassword123
```
Without either, run it once via a temporary Cron Job instead: add a one-off job with that exact command (full PHP path, as in step 6), wait for it to fire, confirm the new password works, then **delete that cron entry** — it's a one-time reset, not something that should keep running on a schedule.

### Upload size

`POST /api/files` uploads as standard multipart form data. The `.user.ini` you uploaded in step 2 raises `upload_max_filesize`/`post_max_size`, plus `memory_limit` and `max_execution_time`, with headroom over `config.php`'s default `MAX_UPLOAD_MB` of 25. If you raise `MAX_UPLOAD_MB` in `config.php`, raise `.user.ini`'s limits to match. `.user.ini` changes can take up to 5 minutes to take effect — don't panic-debug an upload failure immediately after editing it.

If uploads fail with an error page that isn't from this app (for example a "406 Not Acceptable" or similar from Apache/ModSecurity), that's your host's security module blocking the request before it reaches the app, not a bug here — check cPanel for a ModSecurity tool, or ask your hosting provider's support to look at what's being blocked.

## Adding staff

Sign in as admin and open **Team**.

- **Logins** (admins only): add each person's name, email and a temporary password. Send them the board link, their email and the password. They can change it under **Team → Your account**. Make another person an admin from the same list.
- **Crew**: add people who need tasks or @ mentions but won't sign in, such as a freelance fabricator. Everyone with a login is already included.

If someone forgets their password, an admin uses **Reset password** next to their login (see "Resetting a password" above for the no-admin-available case).

## Email alerts

When someone is @ mentioned in "Waiting on", or a task is assigned to them, the board can email them a link to the card. Uses PHP's built-in `mail()`, which cPanel wires up by default — no SMTP settings to configure. Turn it on by defining `MAIL_ENABLED` as `true` in `config.php`, then use **Team → Logins → Send me a test email** to check it. See "Email deliverability" below.

Without email, people still see their requests under **Waiting on me** when they open the board.

## Backups

The board backs itself up automatically every night via the cPanel Cron Job from step 6. Each run writes a dated folder under `private/backups/` containing `dump.sql` (a plain data-only SQL dump, not a `mysqldump` file — this works even on hosts that disable `exec()`/`shell_exec()`) and a copy of `private/uploads/`, then deletes any backups beyond the most recent `BACKUP_KEEP` (default 14) and purges deleted-card records older than 30 days.

To restore: get a fresh copy of the schema in place (visiting the site once against an empty, newly-created database is enough), import that backup's `dump.sql` via phpMyAdmin or cPanel's "MySQL® Databases" import tool, then copy that backup's `uploads/` folder back over `private/uploads/`.

Periodically copy `private/backups/` somewhere off this hosting account too — it only protects against mistakes on this account, not against losing the account itself.

## Work order sheet sync (optional)

If the crew already logs work orders in a Google Sheet, the board can turn each row into a card on the Tasks board automatically, and keep updating that card whenever the row changes (for example, marking a row Completed in the sheet moves its card to Done). This only ever **reads** the sheet — it is given no permission to change it.

This works through a small Google Apps Script you deploy yourself from your own Google account. It's free, needs no Google Cloud project, no billing, and no API key — just your existing access to the sheet.

1. Open the sheet's URL and copy the long ID out of it: `https://docs.google.com/spreadsheets/d/`**`THIS_PART`**`/edit`.
2. Make up a long random secret (for example `openssl rand -hex 24` in a terminal, or any password generator). This stops anyone else who finds the script's URL from reading the sheet through it.
3. Go to [script.google.com](https://script.google.com/home) and click **New project** (not "Extensions → Apps Script" from inside the sheet itself — a separate, standalone script never gets attached to the spreadsheet file at all).
4. Delete the placeholder code and paste in the contents of this repo's `scripts/apps-script/workorder-reader.gs`.
5. Fill in `SHEET_ID` and `SECRET` near the top with the values from steps 1 and 2.
6. **Deploy → New deployment → type: Web app.** Set **Execute as: Me** and **Who has access: Anyone**, then Deploy. Copy the Web app URL it gives you (it authorizes using your own Google account, with whatever access to the sheet you already have — Viewer is enough).
7. In `config.php`, define `WORKORDER_APPS_SCRIPT_URL` as that URL and `WORKORDER_APPS_SCRIPT_TOKEN` as the secret from step 2.

"Who has access: Anyone" makes the URL itself reachable by anyone who has it, the same way a webhook is — the secret token is what actually protects it, so keep it as private as a password. If you ever edit the script, use **Deploy → Manage deployments → Edit → New version** to publish the change; saving alone doesn't update the live URL.

By default it checks the sheet every 15 minutes and reads tab `Sheet2`, range `A1:K5000` — set `WORKORDER_SHEET_NAME` / `WORKORDER_SHEET_RANGE` in `config.php` if yours differ. It expects the same eleven columns as the source sheet (Status, Item needing repair, report date, Where, Priority, Created by, Assigned to, End date, Notes, Deliverable, Closing Notes) in that order; if the header row doesn't match, it skips that sync cycle and logs a warning rather than guessing.

Checklists, file uploads, links and @ mentions added on the board to a synced card are never touched by a resync — only the fields that come from the sheet (title, column, assignee, due date, room, notes) are kept in sync. If a row is deleted from the sheet, its card is removed from the board.

## Reporting bugs and feedback

Anyone signed in can click **Feedback** next to the Events/Tasks/Calendar tabs to send a note. It's emailed straight to the address in `config.php`'s `FEEDBACK_EMAIL` setting, and also written to the PHP error log as a fallback if mail can't be delivered. This works independently of `MAIL_ENABLED` — it's a fixed, deliberate destination, not the general @ mention/assignment alerts.

## Email deliverability

PHP's `mail()` needs no setup to start working on cPanel, but shared-IP cPanel hosts are more likely to land in spam without SPF/DKIM configured for the sending domain — check cPanel's **Email → Authentication** page after turning email alerts (or feedback) on.

## Updating

Keep `config.php` and the `private/` folder, and re-upload the rest of `public_html/` via FTP.

## Settings (`config.php`)

| Setting | What it does |
| --- | --- |
| `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS` | Required. Database connection. |
| `BASE_URL` | The address people use from outside. Used for links in emails. |
| `TRUST_PROXY`, `COOKIE_SECURE` | Only needed behind a proxy that terminates TLS itself (e.g. Cloudflare in front of cPanel) — leave unset on plain cPanel hosting. |
| `MAX_UPLOAD_MB` | Largest upload allowed (default 25). Raise `.user.ini` to match if you increase this. |
| `MAIL_ENABLED`, `MAIL_FROM` | Email alerts for @ mentions and task assignments. Off by default. |
| `FEEDBACK_EMAIL` | Where the Feedback link's submissions are sent. |
| `BACKUP_DIR`, `BACKUP_KEEP` | Where nightly backups go and how many to keep. See Backups above. |
| `WORKORDER_APPS_SCRIPT_URL`, `WORKORDER_APPS_SCRIPT_TOKEN`, `WORKORDER_SHEET_NAME`, `WORKORDER_SHEET_RANGE` | Optional work order sheet sync. See above. |

## Files that can be uploaded

PDF, PNG, JPG, GIF, WebP, plain text, CSV, Markdown and MP4. Save Word documents as PDF first.

## How it's built

- `public_html/api.php` + `public_html/lib/*.php`: the entire backend. PDO/MySQL for storage (no database server to install beyond MySQL itself, no ORM), password hashing via PHP's `password_hash()`, HttpOnly session cookies, and a polling endpoint (`GET /api/changes`) instead of a push connection, since shared hosting can't hold a long-lived connection open — the frontend checks for changes every few seconds instead.
- `public_html/index.html`: the whole board page, a single file with no build step.
- `public_html/cron/*.php`: the nightly backup, the optional work order sheet sync, and the no-admin-available password reset tool — all cPanel Cron Job targets, not web-reachable.
- `public_html/private/`: created on first run. Not tracked in git; holds uploaded files and backups.
- `scripts/apps-script/workorder-reader.gs`: the Google Apps Script source for the optional work order sheet sync (see above) — not part of the PHP app itself, pasted into your own Apps Script project.

## Prior Node.js version

An earlier version of this board ran on Node.js with a built-in SQLite database, for an always-on machine you control (Docker or a bare `node server.js`, with Cloudflare Tunnel or Tailscale for remote access). It's no longer part of this repo's active branch, since the project has standardized on the cPanel/PHP deployment above, but nothing is lost — it's fully preserved on the `archive/node-event-board` branch and the `archive-node-2026-11-24` tag if a Node-capable host is ever needed again.
