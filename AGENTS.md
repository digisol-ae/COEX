## Compact action controls — owner instruction, 6 December 2026

Use shared IconButton/IconLink for compact actions. Keep longer explanations and guides in keyboard-accessible tooltips. Reuse the application's standard icons and semantic color tokens consistently for the same action across screens; do not invent page-specific icon/color meanings. Retain visible field labels, concise status text and accessible names.

## Guided Walkthrough instructions — owner decision, 30 November 2026

Before implementing or changing guided walkthroughs, read `docs/product/guided-walkthrough/GUIDED-WALKTHROUGH-WORKTELLO.md`. It is the Worktello instruction document: separate module walkthroughs, contextual target-adjacent bubbles, role/access eligibility, persistent Skip/completion, account-menu Guided Walkthroughs replay, central content editing/publishing, workspace enable/disable, and voluntary replay of major content updates. Payroll is first and is limited to HR, Approver and Accounts users; My Pay-only users are excluded. These are agreed requirements, not an implementation-status claim.

For other products, share `docs/product/guided-walkthrough/GUIDED-WALKTHROUGH-GENERAL.md` and map that product's own modules and roles. Preserve these instructions during future tutorial improvements; do not infer permission to replace the existing release journey or automatically execute business actions.

## Major release journey — owner instruction, 29 November 2026

What's New must announce the major release and summarize the user-facing changes. It remains manually opened. This release separately introduces a five-step first-visit journey for internal staff, using permitted destinations, with Skip/Finish persisted on the current account and a replay action in the account menu. Do not show the internal journey to client portal users or automatically open What's New alongside it.

## Compact summaries and progressive detail — owner instruction, 29 November 2026

Apply throughout the website wherever applicable. A useful metric does not automatically need a separate card. Prefer compact unboxed summary rows with clear labels, a thin progress bar when useful, and an adjacent period selector. Keep explanations/calculation details in accessible tooltips rather than permanent paragraphs. Show a short plain-text message for an empty period instead of an empty progress card. In member drawers, Monthly task completion belongs immediately after assigned-task counts and before the project breakdown. Its ratio is currently completed tasks due in the selected month divided by all assigned tasks due that month; exclude undated tasks and never label this overall employee performance. Keep actionable counts, forms, necessary content boundaries and semantic warning/error treatments recognizable. Use shared components so this pattern stays consistent across future screens.

## Overview card styling — owner instruction, 29 November 2026

All Overview-related screens must use the shared `--gradient-card` / `card-tint` treatment for existing summary and navigation cards, including Overview, Team Overview and Activity, Payroll Overview and Reports Overview. Use the same shared token for custom cards instead of introducing page-specific gradients. Keep the approved subtle fluorescent lavender–blue–sage tint and its 20% density increase consistent. Plain text, table rows and informational labels remain unboxed; do not add containers solely to apply a gradient.

## Containers and informational content — owner instruction, 29 November 2026

Apply this consistently across the website: do not put static labels, context/scope text, team names, roles or other informational values in oversized bordered/tinted boxes merely for decoration. Prefer plain text, compact rows, spacing and light separators. Use cards/containers only where they serve a clear purpose, such as an actionable summary, an interactive group, a form, or a distinct content region that needs a boundary. A gradient is a shared treatment for justified cards, not a reason to introduce more cards. In particular, member drawers must keep reporting scope and team responsibilities compact and unboxed. Preserve meaningful semantic status/error treatments and accessible interactive targets.

## Payroll role assignments — owner clarification, 28 November 2026

HR and approvers may be any authorized members. Use generic role labels and explicit user selections; never hardcode or preselect people by name.

## What’s New — owner instruction, 28 November 2026

Keep entries specific, brief and informative: describe the user-facing change and its action.
The Payroll release must not automatically open the What’s New popup for any user.

## Required local working location — owner instruction, updated 6 December 2026

All Worktello development must stay in `/Volumes/DigiSol/Developer/DigiSol-apps/worktello`.
The independent website repository is `website/` inside that folder. Do not create sibling
or home-folder checkouts or new worktrees without an explicit owner instruction.
`.local-development/` holds private recovery copies, not active development.
Read `ai/LOCAL-DEVELOPMENT.md` for preserved work and `ai/RELEASE-2026-11-28-PAYROLL.md`
for the current deployment. Older paths and ports in historical notes are not current instructions.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
