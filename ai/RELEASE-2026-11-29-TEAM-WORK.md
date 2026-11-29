# Team work and focused Overview — 29 November 2026

Status: **live** on https://worktello.com. Cutover completed at **23:16 PKT on 29 November 2026**.

Owner authorized deployment, then requested a major-release summary and a five-step first-login journey. PR [#110](https://github.com/digisol-ae/COEX/pull/110) merged as `fc0e338e47173af507957125352a30006c3fd303`. Candidate source `a2c649cdfbab9b27f6b2a0f2ac5c4e7ba5a3db49` has the same application/shared/test tree as that merge.

## Scope

Personalized Overview; My Tasks and personal My Focus; independent Approvals; scoped team/project assignments and review/leave/payroll routing; covering-person handovers; team and member drawers; account administration restricted to workspace administrators; terminology/settings-icon consistency; compact informational summaries and shared light gradient cards.

What's New announces the major release with a five-item user-facing summary, including for workspaces with existing custom notes. It remains manually opened. A separate five-step internal staff journey appears on first visit after this release, selects permitted destinations, persists Skip/Finish per account and supports replay from the account menu. Portal users do not receive the internal tour. No role grant, salary import or business approval is part of deployment.

## QA

All 1,121 unit/database/API tests passed across 130 files, including 14 Overview scenarios and the journey/privacy tests. Workspace types, full source lint/format, local production webpack build and final-head PR CI passed. Local browser QA verified Overview navigation and focus-preview updates; all five tour steps; Finish, reload/non-repeat, replay and Skip; manual major-release summary. A legacy automatic-popup description was corrected without changing the manual-only behavior.

## Candidate and rollback

Candidate release: `/srv/coex/releases/team-work-20261129-a2c649c`. Live app3030 / unchanged website source on3031 with app origin3030. Existing app3028 / website3029 remain the previous live pair and warm rollback. PM2 configuration saved. Mail, desk-close and channels workers are preserved.

Private backup/evidence: `/srv/coex/shared/backups/team-work-20261129`. Database and storage gzip archives validated before candidate preparation. Current proxy files and PM2 environment were captured privately. Existing environment, storage and server-action encryption key are retained; hashed assets from the previous app are preserved.

After successful cutover, rollback consists of restoring the four `*.conf.before` files to `/etc/apache2/sites-available`, running Apache configtest/graceful and checking the previous application/website pair. Do not restore the database as part of a routine code rollback. This is not an offsite or point-in-time restore-test claim.

## Production acceptance

Final-head PR CI and merged-main CI passed. The uploaded archive SHA256 was `65a7ee22284dbee1b9581d1887353bd136a4219c53202b5a6e99a349ee36a901`; server build, action-key continuity and 43 candidate health/privacy/protected-page/asset checks passed. Protected HTML pages correctly returned explicit streamed sign-in redirects; the probe was corrected to recognize these rather than requiring only HTTP 3xx. Private APIs remained401/no-store and no private Overview content appeared anonymously. Public website content DTO matched the previous app.

Apache configtest and graceful cutover succeeded. Twenty consecutive HTTPS website/login/private-Payroll sample sets passed, and public application assets matched the new candidate. Both new processes were online with zero restarts and zero error-log bytes. Mail, desk-close and channels retained their prior PIDs. Old app3028/site3029 remain online for rollback.

The existing authenticated live browser session displayed the major-release journey at step1 of5. It was left there for owner review without completing/skipping the real account's journey. Full five-step navigation, completion/non-repeat, replay/Skip and manual summary were verified against the same release code in the synthetic local preview. No production business record, salary, role assignment, email or approval was submitted as QA.
