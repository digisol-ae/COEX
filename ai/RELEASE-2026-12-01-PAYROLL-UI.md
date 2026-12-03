# Payroll simplification live — 1 December 2026

Cutover completed at **17:49 PKT**. PR [#116](https://github.com/digisol-ae/COEX/pull/116) merged as `bc220ffda44ada66b46161838664ce8b3745804c`. Compiled source `0fbbbe115843561efa3864723a773dfc2a115174` has the same committed tree as the merge.

## Delivered

Payroll navigation separates **Monthly Payroll** and **Salary Setup**. The new salary editor saves an employee's total package and custom fixed/percentage breakup together as an immutable structure and assignment. Basic is the remaining balance. Behaviour and Punctuality rates are left to the user. Monthly inputs open on demand; totals, next actions and existing approval/payment controls remain available. PDFs use configured company letterhead, separate financial sections and monthly/YTD columns, masked account details and state-sensitive draft labeling. Work-activity statistics are not appended. Walkthrough targets follow the revised navigation without performing business actions.

No existing salary was converted, and no real salary assignment, allowance rate, payroll calculation, approval, payment, role grant or email was submitted during deployment acceptance. Salary revisions in the simplified editor start at the selected month's beginning and must follow the latest saved effective date. Same-date corrections and split-month proration are not added. Zoho mapping remains pending.

## Verification

- 1,169 tests across 136 files passed on isolated local `coex_test_*` databases; final focused salary/navigation/walkthrough checks also passed.
- Workspace types, full source lint/format passed. Local webpack production build and separate server Turbopack production build passed. The first sandboxed local Turbopack attempt failed on an internal port bind; webpack completed the local production build.
- PR CI [46647907151](https://github.com/digisol-ae/COEX/actions/runs/46647907151) and merged-main CI [46648925301](https://github.com/digisol-ae/COEX/actions/runs/46648925301) passed.
- Synthetic local browser verified HR salary revision/custom percentage component, preserved history, and unchanged November calculation after a December revision. Normal and 40-component PDFs were rendered and visually checked.
- Candidate passed 39 health, privacy, protected-route, website-contract and asset checks. Next.js streams the unauthenticated login redirect in a 200 response, matching the previous live version; APIs return 401/no-store. The initial probe expected HTTP307 and was corrected after comparison with the prior release.
- Cutover passed 20 HTTPS health/privacy sample sets and matching application assets. The signed-in owner browser verified new navigation, existing salary breakup, custom-component control and compact calculated-run view, without submitting a business form. No fresh live PDF download/visual verification is claimed.
- App and website candidates are online with zero restarts and empty error logs after acceptance. Existing mail, desk-close and channels worker PIDs are unchanged. PM2 saved.

## Runtime and rollback

App: `/srv/coex/releases/payroll-ui-20261201-0fbbbe1`, PM2 `payroll-ui-20261201`, loopback3038. Website: unchanged website source, PM2 `worktello-public-website-payroll-ui-20261201`, loopback3039, app origin3038. Previous app3036/site3037 retained for rollback.

Private server evidence/backups: `/srv/coex/shared/backups/payroll-ui-20261201`. Database gzip and storage archive integrity checks passed; this is not a new isolated restore test. Existing environment, storage, server-action encryption key and hashed assets were preserved. Dependency manifests/lockfile matched the previous release before copying installed dependencies. No schema or dependency migration.

To roll back, verify app3036/login and site3037, restore all four `*.conf.before` files from the private backup directory to their corresponding Apache vhosts, run Apache configtest and graceful reload, then recheck website/login and private API guards. Preserve business data and workers; do not restore the database for a routine code rollback.

Source archive SHA256: `707cae7ac691d7dc7d12d1520339b1194f66805e091279815d561b39b501a563`. This release record was saved locally after live acceptance; it is not part of the compiled source commit. Unrelated manual changes and supplied artifacts remain untouched.
