# Team controls and compact details — 22-12-2026

## Reviewed scope

Pending application changes from the approved 6 December follow-up: attention queue; reporting-scope member/task/project search; attention, overdue, name and completion sorting; member drawer task priority, deadline, scoped reassignment, review and blocker resolution; compact shared icons/tooltips and collapsible filters/details across existing screens.

Today retains combined commitments and recorded activity, per-account Card/List choice with no forced default, and full reporting roster including no-commitment members. Completion sorting offers Top 10 and View all. Activity report remains available from its icon with historical date filters.

Review corrections: prevent delegated subtask owners being promoted to parent assignees during drawer reassignment; reject impossible deadlines; use actual overdue state for deadlines elapsed today; retain contract warnings when details collapse; display task dates through the shared date formatter. Existing assignment/mention notification behavior is retained and covered by database tests. A new manually opened What's New topic preserves managed tenant content and account acknowledgements.

Excluded and preserved: unrelated payroll feedback, design assets/archives, generated manuals, local QA fixtures and private recovery material. Notification logs and further walkthrough changes remain separate discussion items.

## Validation

- Full isolated localhost test run: 1,210 passed, zero failed.
- Focused database regression run: 32 passed.
- Type checks, application/package lint with zero warnings, repository format check and optimized production build passed.
- Production: verified private database and storage archives; candidate build and cutover evidence recorded after execution below.

## Deployment

PR [121](https://github.com/digisol-ae/COEX/pull/121), merge `cf89605`, compiled `a9be28d` (identical application/runtime source) is live on **app3044/site3045**. Cutover: `2026-12-22T12:06:50Z`. Final proxy verification: `2026-12-22T14:43:43Z`. PM2 application `pending-ui-release-20261222`; website `worktello-public-website-pending-ui-release-20261222`. Mail, desk-close and channels use `/srv/coex/releases/pending-ui-release-20261222-a9be28d`; all five processes are online with zero restarts. Unrelated processes retain their PIDs/status. PM2 saved. Previous app3042/site3043 remain warm rollback. No schema or data migration required.


## Release evidence and limits

- PR CI and merged main CI passed (runs 51050122398 / 51051041851).
- Server optimized build passed; 1,018 runtime source files match the committed candidate.
- 40 candidate health, asset, protected-route and website-content compatibility checks passed.
- Read-only services against existing production owner context passed: reporting members, commitments, recorded activity, task date filters, notification inbox and new release topic; account acknowledgement stayed unchanged. This was service-level acceptance, not a newly authenticated browser session.
- Local authenticated HTTP renders passed for saved Card and List views with 12 synthetic reporting members and Overview. Browser helper could not start; interactive visual/browser acceptance was unavailable.
- Live cutover passed 20 HTTPS rounds on both domains. Final proxy correction separately passed 20 rounds, three seven-second idle gaps, no new candidate backend resets, and unchanged application/website/worker PIDs.
- No production test business records, account/permission/session changes, financial transactions or test emails. Notification routing/outbox is covered by isolated tests; actual recipient inbox delivery remains unverified.

## Operational corrections during deployment

The first switch passed health rounds but a stopped unrelated PM2 process had no PID, triggering automatic rollback in the final guard. The guard now compares normalized stopped PIDs and status while still requiring every running unrelated process to retain its PID.

A subsequent public login 502 triggered another successful rollback. Apache logged backend connection resets despite stable candidate processes; similar resets existed against prior app/site ports. The release now applies `disablereuse=On` to all five Worktello proxy routes per vhost: both `ProxyPassMatch` website routes and three `ProxyPass` routes. Initial coverage omitted the two match routes; a later root-website reset revealed that gap. Final coverage passed the repeated/idle tests above. Source: [Apache connection-pool parameters](https://httpd.apache.org/docs/2.4/mod/mod_proxy.html). Headers and route targets outside Worktello remain intact.

## Rollback and private evidence

Private server directory: `/srv/coex/shared/backups/pending-ui-release-20261222` (restricted access). It contains verified compressed MongoDB/storage archives, original four Apache configs, PM2 snapshots, old/new worker definitions, build log, source verification, candidate checks, cutover, final website-proxy checks and final runtime verification. Private local recovery and operation scripts remain under `.local-development/pending-ui-release-20261222/` in the owner checkout.

Run that server directory's `rollback.py` as the deployment account to restore the four original vhost configs, validate/reload Apache, replace only mail/desk-close/channels with their saved rollback declarations and save PM2. It returns traffic/workers to app3042/site3043 without restoring the database or storage. This also restores the original proxy connection settings. Keep the new release for investigation; do not reset shared storage/database for an ordinary application rollback.

Notification-log development and further guided-walkthrough redesign remain separate discussion items.
