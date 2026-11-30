# Guided Payroll walkthrough and tenant recovery QA

## Scope

Shared module walkthrough engine, HR/Approver/Accounts Payroll paths, user-account Guided Walkthroughs submenu, account-scoped progress and restart, centralized draft/preview/publish/version history, workspace availability, and Platform Workspaces administrator recovery.

Payroll tours exclude My Pay-only staff and disabled Payroll workspaces. Standard content requires the stored Platform Owner role. Workspace Admins can preview and toggle their own workspace availability. Editable copy never supplies DOM selectors or routes. Tutorial clicks only observe normal navigation; calculation, approval, payment and other business controls are informational steps and are never activated by the engine.

## Automated checks

Exact final source: 1,151 tests across 133 files passed. Final-head PR CI, merged-main CI, local/server production builds, types, lint and formatting passed. Production cutover and live checks passed; see the [release record](../../../ai/RELEASE-2026-11-30-GUIDED-WALKTHROUGHS.md).

New database cases cover HR/Approver/Accounts and combined roles, exclusion of My Pay-only and generic read-only users, disabled modules, permission denials, inactive/portal/foreign actors, separate account/path progress and restart, workspace-only availability, forged admin privileges, draft privacy and publication, minor/major updates, version history, stale writes, predefined target validation and global audience availability. Placement unit cases cover desktop, right/bottom edges and narrow viewports.

Tenant recovery has 11 database cases covering one-time reset/invitation links, unchanged current password until reset completion, correct target scope/platform sender, reactivation without email/commercial changes, unactivated accounts returning to invited, seat limits, unauthorized/mismatched/deleted targets, failed-email rollback and resend limits.

## Local visual QA

Tested with the in-app browser on localhost:3113 and a dedicated `coex_test_navigation_browser` database. Synthetic fixture source: `scripts/qa/guided-walkthrough-local.ts`; five users, five employees and five payroll runs. Recovery fixture: `scripts/qa/tenant-account-local.ts`; five administrator rows. No production fixtures were created.

Observed:

- Combined-role chooser offers Prepare Payroll, Review Payroll and Record Payments.
- HR-only user starts directly with Prepare Payroll; eleven steps follow actual Payroll menus and run details.
- Small guidance bubbles sit beside outlined targets; the application stays visible. Screenshots inspected menu, employee detail and payslip targets.
- Clicking highlighted menus advances; pages and target controls load before guidance is attached.
- Missing-run guidance provides Continue without creating a run.
- HR, review and payment paths finish without calculating, approving, paying, locking or downloading anything.
- Account-menu submenu restarts from step one; Skip persists and HR completion stays closed after reload.
- Content editor saves draft copy, previews that draft on the real Payroll screen and publishes version 2 while retaining major version 1 in the isolated QA database.
- Workspaces → Manage displays all five administrator rows with state-appropriate reset, resend invitation and reactivation actions. No browser recovery action was submitted.

QA corrections: a completed combined-role path now acknowledges the module's automatic first-visit prompt; remaining paths stay available through the account menu. Guide interaction waits for placement of the current target so a fast click cannot land on a control exposed by a moving bubble. Back from run details to a run-selection step returns to the run list.

## Limits

A final attempt to sign in as the synthetic My Pay-only user encountered the login security check and was stopped without bypassing it. My Pay exclusion is covered by the database and role-selection tests; no final employee-login visual pass is claimed. Native/mobile viewport placement has unit coverage, not a full device visual pass. Real email delivery/inbox receipt and real payroll operations were not part of QA.

The earlier browser usage-limit rejection occurred before this session. It had expired by the time the successful local browser checks above ran.

## Live acceptance

Deployed at 13:00 PKT on 30 November 2026. All 46 candidate checks and 20 consecutive HTTPS sample sets passed. The authenticated live account-menu submenu visibly listed all three permitted Payroll paths. No real tour progress, payroll action, recovery email or account reactivation was submitted during live acceptance.
