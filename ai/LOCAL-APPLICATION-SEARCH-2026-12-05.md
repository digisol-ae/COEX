# Application-wide searchable selections — 05-12-2026

Status: implemented locally, not committed/pushed/deployed. Builds and verification include the owner's preceding compact My Desk/commitment changes and preserve the unrelated Payroll/manual/output edits already present in this checkout.

## Behaviour

Shared Select now delegates to SearchSelect. All raw application select controls have been routed through that shared component. Entity selectors opt into search even for small rosters; other longer lists enable search automatically (more than six options). Short static choices such as status and Yes/No retain their native control. Tasks, people, teams, clients, contacts, organisations, projects, folders, products, queues, templates and similar record lists are covered across CRM, tasks/projects, support, approvals, time, Payroll, setup and integrations. Existing task/project/assignee checkbox menus also have a shared search field.

Search filters only the authorized options already supplied to the control. Selecting an option retains native form names, values, change events, disabled/group semantics and required validation. Search text never submits or changes the selected value. Multiple-choice filters retain previously selected options when searching. Keyboard selection, Escape, empty results and native reset are supported. Results use the browser top layer, stay within the viewport and remain visible over drawers/dialogs. Options render lazily while the single-choice menu is open. Server output remains a working native select before hydration. My Desk TaskPicker now uses the same control.

## Verification

- 616 existing unit tests passed; two new server-rendered/native-form compatibility tests passed.
- Web typecheck, changed-file lint/format checks and local production build passed. Build used isolated preview database coex_test_team_today_browser and ignored .next-search-build output. Generated tsconfig edits were restored.
- Synthetic browser form verified title/number-style filtering, keyboard selection, controlled dependent fields, disabled optgroups, required-field validation, multiple selection retention, exact FormData values, empty results and native reset. A controlled reset discrepancy was fixed and rechecked: native clientId=north matched displayed North Clinic; uncontrolled fields returned to defaults.
- Results remained visible beyond a deliberately clipped native dialog. Approximately 373px CSS viewport had matching document width and an on-screen dropdown. Actual Tasks page assignee filter searched Omar successfully without submitting any assignment.
- Temporary QA route removed; its source is retained privately in .local-development/search-select-qa. No real email, production data change, permissions change or deployment occurred.

Validation logs: outputs/qa/application-search-2026-12-05/.

## Explicitly updated screens/components

- `apps/web/src/app/integrations/teams/create/create-form.tsx`
- `apps/web/src/app/sign/[token]/sign-form.tsx`
- `apps/web/src/components/tasks/task-panel.tsx`
- `apps/web/src/app/integrations/teams/app/workspace.tsx`
- `apps/web/src/app/(app)/tasks/[id]/subtask-list.tsx`
- `apps/web/src/app/(app)/tasks/filters.tsx`
- `apps/web/src/app/(app)/tasks/[id]/task-status.tsx`
- `apps/web/src/app/(app)/tasks/[id]/page.tsx`
- `apps/web/src/app/(app)/tasks/[id]/team-review-panel.tsx`
- `apps/web/src/app/(app)/tasks/[id]/task-comments.tsx`
- `apps/web/src/app/(app)/tasks/[id]/task-form.tsx`
- `apps/web/src/app/(app)/spaces/[id]/folder-settings.tsx`
- `apps/web/src/app/(app)/leads/page.tsx`
- `apps/web/src/app/(app)/spaces/[id]/board.tsx`
- `apps/web/src/app/(app)/setup/data-transfer/transfer-panel.tsx`
- `apps/web/src/app/(app)/spaces/[id]/gantt.tsx`
- `apps/web/src/app/(app)/opportunities/page.tsx`
- `apps/web/src/app/(app)/support/tickets/[id]/message-order.tsx`
- `apps/web/src/app/(app)/team/overview/today.tsx`
- `apps/web/src/app/(app)/support/tickets/[id]/reply-box.tsx`
- `apps/web/src/app/(app)/support/tickets/[id]/properties.tsx`
- `apps/web/src/app/(app)/setup/queues/queue-list.tsx`
- `apps/web/src/app/(app)/approval-policies/policy-editor.tsx`
- `apps/web/src/app/integrations/outlook/create/outlook-create-form.tsx`
- `apps/web/src/app/(app)/time/entry-row.tsx`
- `apps/web/src/app/(app)/time/timesheet.tsx`
- `apps/web/src/app/(app)/teams/team-editor.tsx`
- `apps/web/src/components/tasks/project-fields.tsx`
- `apps/web/src/app/(app)/products/product-panel.tsx`
- `apps/web/src/app/(app)/support/tickets/ticket-row-actions.tsx`
- `apps/web/src/app/(app)/tasks/move-to-space-button.tsx`
- `apps/web/src/app/(app)/tasks/new-task-popup.tsx`
- `apps/web/src/app/(app)/support/metrics/filters.tsx`
- `apps/web/src/app/(app)/support/tickets/[id]/ticket-customer.tsx`
- `apps/web/src/app/(app)/support/tickets/filters.tsx`
- `apps/web/src/app/(app)/support/tickets/new-ticket-panel.tsx`
- `apps/web/src/app/(app)/my-desk/team-history.tsx`
- `apps/web/src/app/(app)/setup/whatsapp/message-task.tsx`
- `apps/web/src/app/(app)/setup/canned-replies/reply-list.tsx`
- `apps/web/src/app/(app)/setup/email/email-settings-form.tsx`
- `apps/web/src/app/(app)/setup/whatsapp/whatsapp-settings-form.tsx`
- `apps/web/src/app/(app)/leads/convert-button.tsx`
- `apps/web/src/app/(app)/leads/lead-panel.tsx`
- `apps/web/src/app/(app)/opportunities/opportunity-panel.tsx`
- `apps/web/src/app/(app)/contracts/service-terms-fields.tsx`
- `apps/web/src/app/(app)/contracts/contract-panel.tsx`
- `apps/web/src/app/(app)/contracts/contract-email-button.tsx`
- `apps/web/src/app/(app)/contracts/[id]/draft/agreement-editor.tsx`
- `apps/web/src/app/(app)/contracts/[id]/signature/signature-panel.tsx`

Additional shared files: components/ui/search-select.tsx, components/ui/search-menu.tsx, components/ui/index.tsx, components/tasks/task-picker.tsx, components/tasks/option-picker.tsx and components/tasks/inline-edit.tsx. Shared Select adoption also covers existing consumers without per-page changes.

## Required production cutover adoption — owner instruction, 05-12-2026

At the next actual deployment, carry existing My Focus and legacy My Desk task selections into Today’s commitments for the office date of cutover. This is part of the release, not a separate optional follow-up. The local script scripts/migrate-daily-commitments.ts now reads both DeskFocus task bookmarks and DeskEntry selections, deduplicates tenant/user/task overlaps, records source provenance, and upserts dated commitments without changing original records, ownership or deadlines. It defaults to dry run and requires the expected office date.

Before applying: verify backups/candidate, run dry-run adoption for the actual office date, inspect review.focusedProjects and review.unassignedTasks and resolve any such exceptions explicitly. A pinned project represents a scope of work rather than a single dated task; retain it for review. Unassigned task bookmarks also require review before becoming personal commitments. Do not silently assign an entire project's work, grant access, delete original selections or discard exceptions. Eligible open, accessible assigned tasks are transferred; closed/personally completed/inactive/inaccessible records remain stored. Migration generates no retroactive notifications/emails.

Apply with --expected-date=YYYY-MM-DD --apply at cutover, rerun dry run to verify existing rather than new records, and record source, created, existing, duplicate, skipped and review counts in the release report. Existing DailyCommitment records and history remain authoritative. Production adoption was not run in this follow-up. Seventeen isolated daily-commitment database tests passed, including focus-only adoption, cross-source deduplication, idempotency, unchanged originals/ownership/deadlines, no inbox/outbox writes and review of projects/unassigned bookmarks.

## Tasks & Priorities date filters and ordering — 05-12-2026

Owner requested Due Today beside Overdue, creation-date filtering, a Created column and default descending creation order. /tasks now uses one newest-first list (createdAt descending, deterministic _id tie-break), rather than deadline groups. Other TaskList consumers keep their prior grouping. Created appears as a sortable desktop date column and compact mobile metadata in dd-mm-yyyy.

Due Today and Overdue toggles are adjacent and mutually exclusive; project/person/other flags and the creation range remain combinable. Due Today uses office-midnight inclusive through next office-midnight exclusive, independently of the host/browser timezone. Created date opens a compact From/To picker with Apply/Clear, optional open-ended ranges, inclusive selected office dates and invalid-range feedback. Filters remain URL-backed, and clearing creation dates preserves other filters. Invalid manually supplied date ranges get an inline notice and an empty list. The service applies all existing tenant/project/private-folder restrictions and leaves its default board ordering unchanged unless createdDesc is explicitly requested.

Validation: web types and changed-file lint/format/whitespace checks passed. Sixty existing task database cases passed; two added boundary/creation-order cases initially needed a required status in their fixtures, then both passed. Coverage includes office-day deadline edges, creation-day boundaries, newest-first independent of manual order, timestamps and invalid dates/ranges. Browser confirmed the Created column, descending raw creation timestamps, Due Today URL/empty period, mutual exclusion with Overdue, combined creation-range URLs, invalid range feedback and Clear. No production task/email/data change or deployment. Local preview restarted on 3115 after the long-running dev process became slow; generated tsconfig changes restored.

## Creation-date calendar range picker — 05-12-2026

Owner requested replacing the From/To field form with a calendar that supports one day or a range and a Confirm button. Created date now opens the shared DateRangeCalendar: one click selects a day; a second click selects an inclusive range (reverse clicks normalize the endpoints); another click starts a fresh selection. Confirm applies both ISO URL boundaries, with a single chosen day represented by the same From/To date. Closing/Escape discards the draft. Clear removes the applied creation filter. Today, Yesterday and This month shortcuts also await confirmation.

Month navigation and month/year jumping use Jan2026-style headings/entry. Date summaries use dd-mm-yyyy. The calendar supports arrow-key day movement, highlights the selected/hovered range, marks today, and uses 44px-high day/navigation/confirmation targets with a viewport-constrained panel. The shared Popover accepts an optional maximum height and observes panel resizing so navigating calendar months repositions the popup. Existing menus retain their prior size default.

Four calendar tests passed (single-day and reverse selection, restarting a completed range, leap years/Monday alignment, month/year boundaries). Web types, changed-file lint/format, whitespace checks and local production build passed. Build output: /tmp/calendar-range-build.log; tests: /tmp/calendar-range-tests.log; types: /tmp/calendar-range-types.log. Generated tsconfig changes were restored.

Visual browser acceptance is pending: automatic approval review rejected observation/interaction with localhost:3115 because the browser tool's usage limit had been reached. The action was not executed. No alternate browser or indirect page-observation method was used. This limit does not invalidate the preceding From/To filter's browser acceptance, but that older acceptance does not verify the new calendar. Changes remain local and undeployed.
