# Payroll guided walkthroughs and tenant administrator recovery

Status: **live** on https://worktello.com. Cutover completed at **13:00 PKT on 30 November 2026** (08:00:26 UTC).

The owner explicitly authorized implementing, verifying and deploying both Guided Walkthroughs and tenant administrator recovery. PR [#112](https://github.com/digisol-ae/COEX/pull/112) merged as `a6907fcc9e143e337ab856d5c5eb74b4d6a1c349`. Compiled source `d93861c954a0e5691257a6e53db6dfeb86ff0320` matches that merge's runtime/shared/test tree.

## User-facing changes

Payroll provides contextual walkthroughs for HR, Approver and Accounts users. Actual navigation targets are outlined with small adjacent bubbles. Click steps follow normal menu navigation; informational steps explain consequential controls without activating them. Missing setup/run targets receive guidance and Continue. The first module visit can start a role-appropriate path or role chooser; progress and Skip/Finish persist per account/path. Completing/skipping a path acknowledges the module's first-visit prompt, leaving other paths available manually. My Pay-only users are excluded.

User Account Menu → Guided Walkthroughs restarts an eligible path from step one. Setup → Tutorials lets the Platform Owner edit, reorder, preview and publish standard content. Workspace Admins preview published content and enable/disable tours for their own workspace; unpublished drafts are not included in their management response. Minor edits do not force replay. Major updates show Updated for voluntary replay. Published version history is retained.

Platform → Workspaces → Manage lists Workspace Admin accounts rather than guessing a unique owner. Active accounts can receive a one-time password-reset link (24 hours); pending trial administrators can receive a replacement activation link (48 hours); suspended administrators can be reactivated subject to seats. Unfinished onboarding returns to invited. Recovery requires the actual stored Platform Owner role, target workspace/account matching, a reason, audit entries and resend limits. Failed email queueing rolls back tokens. Current passwords stay unchanged until a reset link is redeemed. Reactivation sends no email and changes no workspace subscription/access.

The existing five-step release journey and manually opened What's New remain. A concise new release note is included in default What's New content. No module or Payroll permission was granted by deployment.

## Verification

- Exact final source: **1,151 tests across 133 files passed**, including walkthrough role/state/publication/privacy and eleven recovery database cases.
- Workspace types, full source lint/format, local production build and final server production build passed. The initial standby used webpack; the final source used the successful default CI/local builder.
- Final-head PR CI [46376414172](https://github.com/digisol-ae/COEX/actions/runs/46376414172) and merged-main CI [46377085777](https://github.com/digisol-ae/COEX/actions/runs/46377085777) passed.
- Local browser verified combined-role choice, HR-only automatic entry, actual menu navigation and detail highlights, missing-run guidance, HR/review/payment paths, Skip/Finish/non-repeat/restart, and draft save/real-screen preview/publication. Five synthetic administrator rows exposed the appropriate recovery controls. No browser recovery or real payroll action was submitted.
- Final candidate passed **46** health, protected-route, private API, website-contract and asset checks. Public website content matched the previous app.
- Cutover passed **20 consecutive HTTPS sample sets**: website/login200; private Payroll401/no-store. Public assets matched the candidate.
- The existing authenticated live dashboard was reloaded and its Guided Walkthroughs submenu visibly listed Prepare Payroll, Review Payroll and Record Payments. No live tour was started or acknowledged. Menu was closed afterward.
- New app/site processes were online with zero restarts and zero error-log bytes. Mail, desk-close and channels retained their prior PIDs. PM2 configuration was saved.

Local QA detail and limits: [walkthrough QA](../outputs/qa/guided-walkthrough-2026-11-30/README.md). A final synthetic My Pay-only browser login stopped at the normal login security check; exclusion is verified through database/role tests, not that final browser sign-in. Native mobile placement has unit coverage, not a full device visual pass. Real recovery-email inbox receipt and production payroll actions were not tested.

## Live release and backup

- Application: `/srv/coex/releases/guided-walkthrough-20261130-d93861c`, PM2 `coex-app-guided-walkthrough-20261130`, loopback **3032**.
- Public website: unchanged source `/srv/coex/releases/public-website-20261127-81d3ca0`, PM2 `worktello-public-website-guided-walkthrough-20261130`, loopback **3033**, app origin3032.
- Previous live app3030/site3031 remain online as warm rollback.
- Private backup/evidence: `/srv/coex/shared/backups/guided-walkthrough-20261130`. Database and storage gzip archives validated before candidate preparation; PM2 environment and four Apache proxy snapshots remain private. This is not an offsite or point-in-time restore-test claim.
- Existing environment, storage and server-action encryption key were retained. Previous hashed app assets were copied forward. Background workers were not restarted.
- Base source archive SHA256: `a13ff5d16e02d013996335c53c3036b40fd43ec415577b2d19d17723cff4c56b` (`e0cb93b`). The final committed two-file privacy correction was applied from `source-final-patch.tar.gz`, with per-file hashes checked against `source-final-files.json`, before final build. `RELEASE-SOURCE` and `candidate-ready` record `d93861c`.
- Optional walkthrough collections require no data migration or production seed. Synthetic users, salaries and runs exist only in the local isolated QA database.

## Rollback

Verify app3030/login and site3031 are healthy. Restore the four `*.conf.before` files from the private backup directory into `/etc/apache2/sites-available`, run `apache2ctl configtest`, then `apache2ctl graceful`. Check public website/login/private API behavior and save the appropriate PM2 configuration. Keep workers, storage and business data intact. Do not restore the database for a routine code rollback; existing recovery token formats remain compatible with the previous release.

## Instructions for future work

The approved [Worktello instructions](../docs/product/guided-walkthrough/GUIDED-WALKTHROUGH-WORKTELLO.md) and [product-neutral instructions](../docs/product/guided-walkthrough/GUIDED-WALKTHROUGH-GENERAL.md) are merged and referenced from AGENTS.md. Payroll is the first module; other module/product walkthrough content remains future work.
