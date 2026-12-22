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

Pending candidate build and verified cutover. Previous app3042/site3043 and three worker definitions retained for rollback. No schema/data migration required. No test business updates or outbound messages will be created in production.
