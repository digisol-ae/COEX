# Workspace administrator account recovery — implementation checkpoint

This is the earlier local checkpoint. Recovery controls subsequently passed local drawer inspection and deployed with the [30 November release](../../../ai/RELEASE-2026-11-30-GUIDED-WALKTHROUGHS.md). The historical visual-QA limit below no longer describes overall release status.

Location: Platform → Workspaces → Manage → Owner / administrator accounts.

The application does not record a unique workspace owner. The drawer lists actual Workspace Admin accounts rather than assuming the first administrator owns the company. Platform Owner accounts and ordinary members are excluded from the target list.

- Active administrator: Send password reset link (one use, 24 hours). Issuing it leaves the current password and sessions unchanged; the existing password-reset completion flow handles the actual change.
- Invited trial administrator: Resend invitation (one use, 48 hours), replacing the previous activation token. Account remains invited until password setup completes.
- Suspended administrator: Reactivate account, enforcing staff-seat capacity. An administrator whose approved trial invitation is unfinished returns to invited, preserving activation requirements. No email is sent automatically.
- Every operation requires a reason and is audited in the platform and target workspace. Neither account reactivation nor link sending changes subscriptions or workspace access. A suspended workspace must be reviewed separately.
- Recovery mail uses the configured platform registration email workspace, or the acting platform owner's workspace if none is configured. The UI reports queued, not delivered. Queue failures roll back token changes.
- Reset requests are limited to three issued links per account per hour; invitations have a one-minute resend cooldown. Standard workspace account administration remains tenant-scoped.

## Automated QA

37 targeted database tests passed: 11 new recovery cases, plus existing trial-registration and tenant-portal authentication regression suites. Tests used the isolated local MongoDB instance on port 27029 and per-suite `coex_test_*` databases. No email delivery worker ran.

New cases cover administrator listing, reset-link use and reuse prevention, trial invitation activation and reuse prevention, reactivation without email or commercial changes, restoration to invited, seat limits, forged privileges and suspended actors, account/workspace mismatch and invalid/deleted targets, invalid state and suspended workspace, transactional rollback when email is disabled, and resend limits/reason validation.

Workspace typecheck, changed-file ESLint and Prettier checks passed.

## Local review fixtures

`scripts/qa/tenant-account-local.ts` creates the synthetic Account Recovery Review workspace with five administrator rows in the dedicated `coex_test_navigation_browser` database. It refuses other database URIs and queues no mail. Addresses use example.test. These fixtures never run against production.

## Build and preview

Production build completed successfully using `.next-owner-review` and the isolated local review database. Generated tsconfig changes were restored. The updated production preview is running at `http://localhost:3112/setup/tenants`.

## Visual QA — pending

On 30 November 2026, opening the local preview in the in-app browser was rejected by automatic approval review because its usage limit was reached. No browser action executed, and no visual/layout or drawer-interaction pass is claimed. Do not use alternate browser automation to bypass that restriction. The implementation is local only; no deployment, real account recovery or production email was performed.
