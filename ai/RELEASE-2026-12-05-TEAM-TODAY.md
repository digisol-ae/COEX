# Team Today release — 05-12-2026

Status: live at https://worktello.com and https://coex.digisol.ae.

PR [#118](https://github.com/digisol-ae/COEX/pull/118) merged as `b5e003616fe4c394664159633ea160b9e755a3ed`. Compiled source `bef11215842c1a2a966af1e1ac0a7ee77a36b831` has identical apps/packages/scripts/tests/workflow content; the merged documentation files were subsequently applied to the release directory.

## Delivered

Team Overview Today combines daily commitments and recorded work, completion ranking, attention filters and member drawers. Card/List controls use icons and retain each account's choice without forcing an initial view. The Activity report remains accessible with its report filters and sharing. Assignment, self-commitment, blocker/day-change requests and selected mentions use the staff inbox and email queue. The Post exclamation tooltip explains missing mention recipients. Shared date controls/display use dd-mm-yyyy and month labels such as Jan2026.

What's New includes `2026-12-05-team-today`, injected into existing published tenant content while preserving saved draft choices. It remains manual-only: no automatic opening, acknowledgement reset or release-journey reset.

## Verification

- 616 unit cases, 550 unique database cases and 27 API cases verified. One old release-order expectation was updated, and the affected release database tests passed afterward.
- Types, source lint and formatting passed. PR CI [47527880025](https://github.com/digisol-ae/COEX/actions/runs/47527880025) and merged-main CI [47528398993](https://github.com/digisol-ae/COEX/actions/runs/47528398993) passed.
- Server production build and 40 standby health/access/website-contract/asset checks passed.
- Live cutover passed 20 repeated HTTPS check sets on both domains. Payroll private APIs retained 401/no-store; staff notifications retained the logged-out 403 guard. All three replaced workers were online without restarts; unrelated processes retained their PIDs. PM2 saved.
- Read-only service acceptance verified the stored owner's reporting scope (8 members), commitment access, recorded-time visibility, published note, notification inbox and existing Mongo replica set. Reading did not change release acknowledgements.
- Existing signed-in production app visibly showed Today, 05-12-2026, 8 commitments, scoped members, completion and recorded time. No forced view was chosen. What's New was initially closed, manually opened to inspect the new note, then closed with acknowledgement unchecked. No production task, request, mention or mail test was submitted; real inbox delivery remains unverified.

## Data adoption

The idempotent, date-guarded legacy My Desk adoption inspected 18 selections: 8 eligible open selections became daily commitments for 2026-12-05; 10 were skipped. Original selections, task ownership and deadlines were preserved. Adoption generated no retroactive notifications or emails. No payroll, payment, role, credential or session change occurred.

## Runtime and recovery

- App: `/srv/coex/releases/team-today-20261205-bef1121`, PM2 `team-today-20261205`, loopback 3040.
- Separate website source retained; PM2 `worktello-public-website-team-today-20261205`, loopback 3041, backend 3040.
- `coex-mail`, `coex-desk-close` and `coex-channels` now use the new app release source and their existing environment/runtime.
- Four canonical Apache vhosts route app3040/site3041. Previous app3038/site3039 remain available for rollback.
- Private recovery directory: `/srv/coex/shared/backups/team-today-20261205` contains verified compressed database/storage backups, four `*.conf.before` files, private PM2 snapshots, worker rollback/new declarations, candidate checks and `cutover.json`. Backup archives were integrity checked; no restore rehearsal was performed.

Rollback: confirm old app3038/site3039 health; restore all four vhost snapshots, run Apache configuration check then reload, and replace each of the three workers using its saved `coex-*-rollback.config.cjs` declaration (explicit delete/start so the working directory changes). Verify both HTTPS domains and save PM2. Do not delete adopted commitment records or restore the whole database as part of a normal runtime rollback.

Unrelated local Payroll work was restored from exact private backups after release validation; existing manual/output edits were preserved. Notification logs and a less obstructive guided walkthrough remain separate future discussions.
