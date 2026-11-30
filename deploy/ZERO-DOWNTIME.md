## Guided Payroll walkthroughs and tenant recovery live — 30 November 2026

PR112 / merge `a6907fc` is live: compiled source `d93861c`, app3032 and unchanged website source on3033 with origin3032. Payroll has role-aware contextual walkthroughs, account-menu Guided Walkthroughs replay, per-account progress and Setup → Tutorials content/availability management. My Pay-only users are excluded. Platform Workspaces → Manage now supports administrator reset links, pending trial invitation resend and suspended-account reactivation. All 1,151 tests, types/lint/format, final local/server builds and PR/main CI passed; 46 candidate checks and 20 HTTPS sample sets passed. Authenticated live walkthrough menu verified without starting a real tour or submitting business actions. Workers unchanged; app3030/site3031 remain warm rollback. Details and limits: [release record](../ai/RELEASE-2026-11-30-GUIDED-WALKTHROUGHS.md).

## Team work major release live — 29 November 2026

PR110 / merge `fc0e338` is live: source `a2c649c`, app3030 and unchanged public website source on3031 with origin3030. Personalized Overview, My Focus, scoped team/member drawers, Approvals and role-aware navigation are deployed. What's New manually announces the major release; the separate five-step staff journey appears once per account, with Skip/Finish and menu replay. All1,121 tests, types/lint/format, local/server builds, PR/main CI, 43 candidate checks and20 public HTTPS sample sets passed. Live authenticated first-step journey verified; workers unchanged. App3028/site3029 remain warm rollback. Details and rollback: [release record](../ai/RELEASE-2026-11-29-TEAM-WORK.md).

## Generic Payroll role selection live — 28 November 2026

PR108 / merge `c817d4a` (compiled source `34578e6`) is live on app3028 / website3029. HR users, Payroll approvers and Accounts users are generic selectors, initially unselected. No name matching or fixed person is used for role assignment. Existing grants/settings remain unchanged. PR CI, server build, candidate health/privacy, 20 HTTPS sample sets and the existing owner browser passed. No form was submitted and no What’s New popup/entry was added. Mail id40 and desk/channels ids28/29 are unchanged. Prior app3026/site3027 remain warm rollback. Private proxy/PM2 snapshots and checks: `/srv/coex/shared/backups/payroll-roles-20261128`. Restore that folder’s four `*.conf.before` files and run Apache configtest/graceful to roll back this UI correction; no worker or database restore is needed. The initial candidate probe ran before startup completed; readiness and the full candidate suite passed separately before cutover. Earlier ports below are historical.

# Payroll deployed — 28 November 2026

PR106 / merge `608d3ff` is live: app3026, identical website source on3027 with its app origin updated, mail worker id40 on the same release. PR/main CI, server build, 999 release tests, public health/privacy and existing owner browser setup passed. What’s New opens only manually and the Payroll note is concise. Payroll remains off until the owner selects HR/approver/Accounts at `/payroll`; no salary import, permission grant or real payment was performed. Zoho and final payslip design remain deferred. Previous app3023/site3025 stay warm for rollback. Current evidence: [Payroll release](../ai/RELEASE-2026-11-28-PAYROLL.md). Earlier local-only and shutdown statements below are historical.

## Landing and non-payment feedback live — 26 November 2026

PR #97 merged as `13286bd`; compiled source `f26c824` is live at https://worktello.com on loopback
3020 (`coex-app-backlog-20261126`). All three workers use the same release; 19 old web slots are
stopped. Fresh quiet database/storage backup, rollback definitions and all four hardened proxy
vhosts are recorded in the [release record](../ai/RELEASE-2026-11-26-BACKLOG.md). 900 isolated tests, types/lint/format,
local/server builds and PR/main CI passed. Live landing/theme and public/static checks passed.
Public trial applications are open after owner-confirmed Inbox delivery; email verification and
owner approval remain required. Payments excluded. Storage previews match physical bytes for
both tenants, with no counter changes. The owner completed password recovery; fresh authenticated dashboard, task edit, tenant defaults
and module controls passed read-only live checks. No task, allowance or module change was submitted during these read checks. Nine staff, including two
platform admins, were flagged before deployment. No password/flag was changed to bypass policy.

Continue from the release record and `docs/BACKLOG-COMPLETION-2026-11-26.md`. Remaining external
inputs: XVERSE API contract and offsite archive destination. Registration Inbox receipt is confirmed.
Local QA server and owned MongoDB container are stopped. **The owner cancelled the Mac shutdown
request on 26 November: leave the computer running unless explicitly requested again.**
Earlier deployment/port statements below are historical.

## PWA installation live — 4 November 2026

PR #80 merged as `5657097385434b0e66b267f613c415bb4d4b5cdb` and deployed at 01:18 PKT on 4 November 2026. Active `coex-app-pwa` id 12/PID 61787 serves loopback 3010 from `/srv/coex/releases/pwa-20261104` using Node 22.23.4 / Next 16.4.5. All four app vhosts target 3010; PM2 saved. Native signing on 3009 remains healthy immediate rollback. Workers retained PIDs 906/907/908 with zero restarts.

The account menu now offers Install Worktello; `/install` provides a native install button where supported and Edge/Safari/Chrome instructions otherwise. Branded manifest/icons and standalone launch are live. The release preserves already-live Customer Resources, native signing and security patches. PR/main CI, types/lint/format, 455 unit tests, local/server standard builds, candidate checks, 20 HTTPS samples and ten matching static assets passed. Signed-in live account-menu navigation, dashboard, installation guide, signature tracking and resource library were verified. Actual Windows/Edge and Mac/Safari OS installation, prompt accept/cancel and fresh Microsoft/password sign-in in an installed window remain pilot checks. No business writes, mail, database migration, session expiry or worker restart. Full evidence/backups/rollback: `ai/RELEASE-2026-11-04-PWA.md`.

# COEX isolated web rollout — current operating state

## Native contract signing live — 4 November 2026

PR #81 merge `0dcaf6ea5f14ecd98397650085840f2ba9249103` is live at https://worktello.com. Active `coex-app-native-signing` id 11/PID 59120 runs Node 22.23.4 / Next 16.4.5 from `/srv/coex/releases/native-signing-20261104`, loopback 3009; all four app vhosts target 3009 and PM2 is saved. Customer Resources on 3008 is the healthy immediate rollback. Workers kept PIDs 906/907/908 with zero restarts.

Native signing includes tenant letterhead, draw/upload/type capture, mailbox verification, independent dated status history and protected versioned evidence receipts. Full local suite 786/786, types/lint/format, PR/main CI and server production build passed. Live checks: 20/20 HTTPS samples, eleven matching static assets, protected-route/privacy headers and authenticated tracking/letterhead UI. Tenant logo/address remain blank and must be configured before sending. No real customer email/signature, business edit, migration, credential/session change or expiry occurred. Real inbox/signing and physical touch/stylus acceptance remain pilot work. Native controls do not establish qualified signatures or independent certification. Full evidence/backups/rollback: `ai/RELEASE-2026-11-04-NATIVE-SIGNING.md`; user guide: `docs/CONTRACT-SIGNING.md`. Provider evaluation remains deferred.

## Customer Resources live — 4 November 2026

PR #79 merged as `6f704035702d8a569e063e6cbedf75bc6a2c27dc`. Active `coex-app-customer-resources` id 10/PID 56939 serves loopback 3008 from `/srv/coex/releases/customer-resources-20261104` (Node 22.23.4). All four app vhosts target 3008; prior Board slot 3007 remains healthy rollback. PM2 saved; workers retained PIDs 906/907/908 with zero restarts. PR/main CI, 455 fresh unit tests, server production build, 20/20 HTTPS monitor and authenticated live library/share-form checks passed. No customer email/upload, data migration, password/account/session change. Real customer delivery remains pilot acceptance. Scope excludes separate local signing/features work. Full evidence and rollback: `ai/RELEASE-2026-11-04-CUSTOMER-RESOURCES.md`.

## Active slot — 29 October 2026

PR #73 merge `93ec4211da581b99010e9e4ba0ca60b98155b3cb` is live on port 3005 at `/srv/coex/releases/ui-improvements-20261029` (`coex-app-ui-improvements`, PID 544805, Node 22.23.4). All four Worktello/COEX app vhosts proxy to 3005. The previous feedback release on port 3004 is the immediate rollback; 3001 and 3002 also remain online. PM2 is saved. Workers and osTicket are untouched. Backup: `/srv/coex/shared/backups/worktello-ui-improvements-20261029/`.

Rollback by restoring the four `*.before` vhost files from that backup into `/etc/apache2/sites-available/`, running `sudo apache2ctl configtest` and `sudo apache2ctl graceful`, then verifying `https://worktello.com/login`. Keep port 3005 online until 3004 traffic is confirmed. No database or session rollback is needed.

## Customer migration welcome live — 26 October 2026

PR61 merged as7831dd68278972d267043f6c2b8cae9587e63a6e; compiled application tree7272806. Active blue coex-app id20/PID385274 on3001 in /srv/coex/releases/customer-welcome-20261026. Both canonical Apache proxies target3001, PM2 saved, Node22.23.4 verified for actual Node descendants. Green coex-app-green id19/PID383390 on3002 remains immediate rollback and retains customer credential/OTP support. Workers10/11/12 retain PIDs303634/303723/303820 and zero restarts. No database, password, account/session or mail mutation is part of this release.

Customer sign-in and email-code pages show a friendly DigiSol welcome, existing registered-account login guidance and direct email-code/reset links. Agent mode omits it through the existing customer conditional. Focused formatting/lint, workspace types,405 CI tests, PR/main CI and server build passed. Anonymous HTTPS login/email-code HTML includes the exact panel and correct recovery links. Separate in-app browser visually verified the email-code welcome panel and reset-link navigation; no credentials submitted and original authenticated user tab preserved. Twenty HTTPS switch samples returned200. Native mobile and the authenticated browser's anonymous Customer/Agent toggle were not exercised; source conditional and anonymous HTML were checked. Screenshot: docs/manual/assets/customer-welcome-20261026.png.

Application rollback: verify3002/email-login healthy, restore http-before.conf/https-before.conf from /srv/coex/shared/backups/customer-welcome-20261026 into canonical Apache vhosts, configtest and graceful reload. Keep data/workers intact. Private PM2/environment snapshot is in that directory and must not be published. Docs/manual-only sync requires no restart.


## Migrated customer login live — 26 October 2026

PR59 merged as cf36b4fa613e7d38311c705296ecfcdcc5fbbe27; compiled application tree cb603ad. Active green coex-app-green id19/PID383390 on3002 in /srv/coex/releases/customer-auth-20261026. Both canonical Apache proxies target3002; PM2 saved. Node22.23.4 verified for actual launcher/Node descendants. Blue coex-app id18/PID362319 on3001 remains application rollback. Workers10/11/12 retain PIDs303634/303723/303820 and zero restarts.

The25October private source export contains17 customer account hashes:14 confirmed,3 pending. One confirmed source identity is an existing staff account and is preserved. Dry-run found13 eligible imported customer accounts; exactly13 were updated with their source bcrypt hashes/optional username and activated. Repeat dry-run foundzero eligible/zero imported and13 preserved. All12 current staff credential/status/Entra fingerprints are unchanged. No customer plaintext password was recovered, guessed or sent. No other user password was overwritten.

405 unit tests, workspace types/lint/format, PR/main CI and server production build passed. Final snapshot passed disposable Docker integration with synthetic customers: legacy email/username verification and Argon2 upgrade, OTP rate/expiry/attempt/concurrent-claim/replay boundaries, passwordless invited activation, active/invited reset and invalidation, staff/account/tenant denial. Twenty live email-login health samples returned200. Separate in-app browser verified the email-code and Forgot-password forms; anonymous HTTPS login HTML exposes email/osTicket-username, OTP link and Forgot-password link. Missing reset token is refused. Original authenticated user tab/session preserved. Admin SMTP connection/authentication and AUTH_SECRET configuration were verified without sending a message. Real customer inbox receipt and real customer password entry are untested; no bulk/test customer mail was sent.

Private backup: /srv/coex/shared/backups/customer-auth-20261026/before-auth.archive.gz (gzip and mongorestore dry-run passed), targeted account snapshot and staff fingerprint in the same private directory. Verified local backup copy is exports/osticket_db/customer-auth-before-20261026.archive.gz in the primary checkout. Source credentials remain private, never in Git. Production import/repeat results are aggregate-only JSON files there. Screenshot: docs/manual/assets/customer-email-login-20261026.png (blank production form).

Application rollback: verify3001/login, restore http-before.conf/https-before.conf from that private backup directory to canonical vhosts, configtest and graceful reload. Preserve data/workers. The older application cannot verify imported bcrypt or provide the new OTP route; do not automatically restore the database or overwrite a customer's later password change. Assess the targeted snapshot/lastSignedInAt/current hash before any separately scoped account rollback. Documentation-only sync requires no restart.


## DigiSol sidebar logo live — 25 October 2026

Expanded desktop/mobile menu headers use the existing DigiSol artwork; narrow rail keeps Worktello W. PR55 merge6567610 and theme correction PR56 merge eeb0c6c1094de8d2656910f2d156836a02d89a93; compiled final application tree6a82d01. Active blue coex-app id18/PID362319 on3001 in /srv/coex/releases/digisol-sidebar-20261025. Canonical Apache proxies target3001; PM2 saved. Explicit Node22.23.4 verified for actual Node descendants. Green17/PID356977 on3002 remains rollback. Workers10/11/12 retain their PIDs and zero restarts.

PR and merged-main CI passed, 402 tests, workspace types and focused lint/format passed; server build passed. Twenty final HTTPS samples returned200. Visual QA caught OS/app theme mismatch in the first candidate; traffic returned to green, then correction rebuilt and passed fresh CI before final switch. Final CSS uses html data-theme rather than prefers-color-scheme. Authenticated live screenshot verifies DigiSol and retained W in app dark theme; black default/light and app-dark inverse compiled CSS rules verified. A separate light-theme visual interaction and native mobile menu were not exercised. Original user tab preserved. Private screenshot: exports/osticket_db/digisol-sidebar-live.png.

Rollback: verify3002/login healthy, restore http-before.conf and https-before.conf from /srv/coex/shared/backups/digisol-sidebar-20261025 to canonical vhosts, apache configtest and graceful reload. Preserve database/workers. Private PM2 environment snapshots must not be published. Documentation-only updates need no restart.


## Section-aware header search live — 25 October 2026

PR #53 merged as 9d8e10ef66c3e026c7622ba743ff48018f4c152b. Compiled application tree33ef43d (b9f32d7 only preserves generated manual formatting). Active green coex-app-green id17/PID356977, port3002, /srv/coex/releases/section-search-20261025; both canonical Apache proxies target3002 and PM2 is saved. Patched Node22.23.4 verified for launcher and actual Node descendants. Blue coex-app id16/PID352576 on3001 remains the immediate rollback; osTicket3003 also remains. Workers10/11/12 retain the same PIDs and zero restarts.

PR and merged-main CI passed, 402 unit tests, workspace types/lint/format and server production build passed. Twenty HTTPS switch samples returned200. In a separate authenticated browser tab: Tickets header returned only ticket suggestions including resolved/closed history, Enter applied the query to the existing list and header; a lower-list query update appeared in the header; Customers changed to Search customers with Customer name hint. Existing lower search/filter component is unchanged. Original user tab preserved; no business records/messages modified. Private UI evidence: exports/osticket_db/section-search-live.png. Native mobile/touch and every CRM write flow were not exercised.

Rollback: verify http://127.0.0.1:3001/login returns200, restore http-before.conf and https-before.conf from /srv/coex/shared/backups/section-search-20261025 into canonical Apache vhosts, configtest and graceful reload. Keep data/workers intact. That private directory contains the PM2/environment snapshot and must never be published. Documentation-only follow-up requires no runtime restart.


## Expanded ticket search live — 25 October 2026

PR #51 merged as 584458b3f70da069151df3a3544e4740fa355eb7; compiled application tree b679117. Active blue coex-app id16/PID352576 on3001, /srv/coex/releases/ticket-search-20261025. Both canonical Apache proxies target3001; PM2 saved. Patched Node22.23.4 verified for the launcher and actual Node descendants. Previous osTicket release id15/PID344722 remains available on3003 as rollback; green3002 and workers10/11/12 unchanged (same PIDs, zero restarts).

PR/main CI passed, 390 unit tests, workspace types/lint and local/server builds passed. Disposable Docker integration verified field coverage, phone formats, phrases, filters and tenant/assignment/portal privacy. Read-only production queries matched expected migrated tickets by number, contact name/email, phone and conversation keyword. Authenticated separate browser tab verified customer/contact matches with resolved/closed results, exact phrase submission, and Clear search returning an empty input/Open scope. Original user tab preserved. Twenty HTTPS switch samples returned200. No business record or email mutation used for acceptance.

Rollback: verify http://127.0.0.1:3003/login returns200, restore http-before.conf and https-before.conf from /srv/coex/shared/backups/ticket-search-20261025 into the canonical Apache vhosts, configtest and graceful reload. Preserve database and workers. Private PM2/environment snapshot is in the same directory; never publish it. Source snapshot/attachment limitations of the earlier migration remain unchanged. Phone acceptance used read-only service queries; mobile-device visual QA was not exercised.

## Outlook web fixed; local interactive manual added — 25 October 2026

Application `d547d25` (PR #44) is live. Exact Outlook web embedding hosts and Microsoft client were added while retaining signed-token, tenant, scope and staff checks. Owner explicitly approved Entra preauthorization at action time; persisted state verified. All 348 tests, types/lint/format, local/server 75-page builds and PR/main CI passed. Real Outlook web SSO/list/detail and blank create-form rendering passed; fresh Teams web SSO/list/create-form reads also passed. No production task/time/message/assignment/import mutation for the demonstration.

Active green `coex-app-green` id 13 / PID 318054 on 3002, `/srv/coex/releases/outlook-web-20261025`; blue id 9 / PID 302605 on 3001 remains fallback. Workers 10/11/12 remain unchanged in `/srv/coex/releases/worktello-20261025`. All five Node process trees 22.23.4 verified. 40/40 switch samples succeeded; 1 old tenant session revoked at 2026-10-25T01:43:47Z, zero old unexpired remain and one later login preserved. Full scope/backup/rollback/evidence: `docs/resolutions/2026-10-25-outlook-web.md`.

Manual: `docs/manual/index.html` (27 chapters, searchable role guides, reading checklists, image zoom and print option), canonical content.json, generated offline content.js, CSS/JS, actual safe screenshots/provenance and QA limits. Seven documented resolutions indexed in `docs/resolutions/README.md`; each future resolution must update the dated record, manual and local screenshot evidence. Portable package: `outputs/manual/Worktello-Manual-2026-10-25.zip`. Source/assets remain organized in the local SSD checkout and GitHub; secrets/private environments/backups/business exports are excluded. Manual is a repository/local artifact, not a newly public production route. Desktop/mobile/write-flow and physical-print limits are explicit in `docs/manual/QA.md`.

Current rollback is **green 3002 → blue 3001**. First verify blue login200; restore `/srv/coex/shared/apache-before-outlook-20261025054347/` canonical configs (or change only both ProxyPass/ProxyPassReverse mappings3002→3001), configtest and graceful reload. Blue does not include the Outlook fix. Keep workers untouched. Backup archives: coex-2026-10-25-0537.archive.gz and files-2026-10-25-0537.tar.gz, integrity checked. Monitor `/tmp/coex-outlook-switch-20261025054347.log`. Earlier mapping instructions below are historical. Docs/manual-only sync requires no build/restart or second session expiry.

## Completed-work release deployed — 25 October 2026

Application `4701314` (PR #42; branding #40 and Node #41 included) is live at https://coex.digisol.ae. Fresh 342 unit tests, types/lint/format, Docker CSV/Gantt integration, local/server 75-page builds and PR/main CI passed. Active blue `coex-app` id 9 / PID 302605 on 3001; green id 8 / PID 303896 on 3002 remains fallback. Three workers now run in `/srv/coex/releases/worktello-20261025` (mail 10, desk-close 11, channels 12), not the original checkout. All five application process trees verified Node 22.23.4; PM2 saved. 40/40 switch health samples succeeded ; 20 old tenant sessions expired, zero old unexpired remain, later login preserved.

Existing Teams catalog app updated to Worktello 1.2.0 and verified after reload. Real Teams web SSO/list reads and ordinary web Microsoft sign-in passed; full role/device/write pilot remains. What's new contains user-facing planning/Teams/data-transfer features plus generic maintenance counts, no branding announcement. Full backup, PIDs, CI, limitations and rollback: `ai/RELEASE-2026-10-25.md`; operating guide: `deploy/ZERO-DOWNTIME.md`. This entry supersedes earlier pending/local-only statements. Do not repeat expiry/restart for docs-only sync. Unrelated `projects/` preserved.

Current rollback is **blue 3001 → green 3002**, after checking green login 200. Restore `/srv/coex/shared/apache-before-worktello-20261024231458/` canonical configs, configtest and graceful reload. Workers are now in the new release; the earlier “workers unchanged in /srv/coex/app” instructions below are historical. For a runtime patch, controlled one-at-a-time worker migration is necessary; a normal web-only release should leave workers alone. `/usr/bin/node` and PM2 daemon remain separate from explicit 22.23.4 application interpreters. Never change cwd with `pm2 startOrRestart` and assume it worked; verify pm_cwd/script and actual descendant executables. PM2 delete/start using a private preserved environment was required here.

## Active slots after Teams personal tab — 23 October 2026

- Apache COEX vhosts target `http://127.0.0.1:3002/`.
- Active green: coex-app-green id8 / PID214898, /srv/coex/releases/teams-tab-20261023, application merge6dfcf1509c46b1963c0e8de886adfe58c6ba004e.
- Warm blue fallback: coex-app id7 / PID184237, /srv/coex/releases/entra-redirect-20261022, port3001. Old green id6 retired only while blue served traffic.
- Exactly three unchanged workers remain in /srv/coex/app; five intentional PM2 entries saved. Existing ignored environment/shared storage retained.
- Latest monitor40/40 HTTPS200. Apache snapshots: /srv/coex/shared/apache-before-teams-tab-20261023092338. Rollback: verify blue 3001 login 200, change both canonical vhost mappings3002→3001, configtest, graceful reload and public HTTPS verification. Do not restart workers.
- Tenant-scoped session expiry: 7 old sessions revoked at cutoff2026-10-23T05:23:38Z; new post-cutoff sessions preserved. No repeated expiry for docs-only sync.
- Evidence and remaining installation/pilot: ai/RELEASE-2026-10-23-TEAMS-TAB.md. Older mapping/rollback instructions below are historical and superseded here.

Owner permits a short maintenance interruption if necessary. Isolated builds/healthy candidate switching remain the current procedure. The old `deploy/release.sh` builds in the original folder and does not target the active web slot. Inspect Apache and PM2 before acting; `/srv/coex/app` currently hosts workers/configuration only.

## Procedure used

1. Verify clean source, capacity, existing app health and unused alternate loopback port.
2. Add an isolated detached Git worktree for the exact reviewed release. Link the existing ignored `.env`; verify storage is shared/absolute. Run `npm ci` and build there while current traffic continues.
3. Privately set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` from the running build's server-reference manifest for the candidate build/runtime, preserving already-open forms. Never print the key. Copy old `.next/static` hashed files into the candidate without overwriting new files, preserving old tabs' assets. These measures reduce version skew; major server-action changes need additional compatibility planning.
4. Start only the candidate web process on a loopback alternate port. Verify login, policies, Teams dialog, asset contents and correct revision. Require passing PR and merged-main CI.
5. Back up the two COEX vhost configs privately. Change only their ProxyPass/ProxyPassReverse mappings. Preserve standard sites-enabled symlinks (`sed --follow-symlinks` when editing them), or update canonical sites-available files and atomically replace enabled links.
6. Run `sudo apache2ctl configtest`, then `sudo apache2ctl graceful`. Monitor HTTPS through the actual hostname/vhost throughout; revert mappings immediately on failure. Keep the old web app available; do not stop/restart existing workers.
7. Verify public assets and viewport layouts, inspect process state, save PM2 and document the actual active slot. A docs-only source pull does not require restarting the application.

The 22 October logo switch observed 40/40 HTTP 200 responses. That is a bounded monitor result, not a guarantee that every user request or authenticated workflow was tested.

## Owner-requested release session expiry

At verified healthy cutover, inspect unexpired/recent COEX tenant sessions. Mark existing pre-cutoff sessions revokedAt using a fixed release cutoff and explicit tenant scope; do not delete accounts, reset passwords or print session tokens. New sessions created after cutoff must remain valid. Allow already authorised work to finish. Existing auth checks return expired sessions to sign-in on next protected request/navigation; this is not an immediate client logout or unsaved-draft preservation feature. Log counts and verify zero matching old sessions remain.

For 22 October tutorial maintenance: cutoff 2026-10-22T15:19:18Z, 23 revoked, 0 old unexpired sessions remaining. No need to re-expire sessions on a docs-only pull.

## Rollback for the tutorial release

Blue fallback on port 3001 must first return 200 at `/login`. Restore both COEX ProxyPass/ProxyPassReverse mappings from `http://127.0.0.1:3002/` to `http://127.0.0.1:3001/` in canonical `/etc/apache2/sites-available/coex.conf` and `coex-le-ssl.conf`. Test Apache config before a graceful reload. Verify public HTTPS and continue monitoring. No worker or web process needs stopping for this traffic switch. Vhost snapshots: `/srv/coex/shared/apache-before-tutorial-20261022191918/`.

Fallback code restores prior self-email behavior along with prior availability. Session expiry is shared database state and stays in effect across rollback; users can sign in again. Historical logo/email snapshots and old port instructions are superseded by this active mapping. Each of the three 22 October switches observed 40/40 successful HTTPS samples, a bounded monitor result rather than proof of every user workflow.

Do not reset source, delete a release directory, rebuild fallback or remove either slot during emergency rollback. Retire fallback only through planned cleanup after acceptance, updating this runbook and saved PM2 state. Docs-only source sync needs no rebuild/restart/session expiry.
