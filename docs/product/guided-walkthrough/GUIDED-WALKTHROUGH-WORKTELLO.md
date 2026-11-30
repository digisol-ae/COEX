# Worktello Guided Walkthrough Instructions

Approved owner instructions · Version 1.0 · 30 November 2026

Audience: Bilal, Uzair and AI implementation agents working on Worktello.

These instructions govern the planned Worktello guided walkthrough system. Implement the shared system with Payroll first, then add separate walkthroughs for other modules. This document records agreed requirements, not a claim that the new system is already implemented.

The standalone product-neutral version is [Guided Walkthrough General Instructions](GUIDED-WALKTHROUGH-GENERAL.md).

## Purpose

Teach users how to work in the actual application through contextual, interactive guidance. At every step, the user must understand which module or menu they are using, which item to click, what the action does, and what happens next.

## Separate walkthroughs for each module

Each module must have its own walkthrough. Do not require users to complete one long application-wide tutorial before learning a module. Where a module has distinct role-based workflows, provide separate relevant paths.

Store progress, skipped status and completion separately for each user and walkthrough. One module's completion must not mark another module complete. Availability depends on a published, enabled walkthrough and the user's actual permissions.

## First-time activation

Start the relevant walkthrough when an eligible user opens that module for the first time, rather than at application login. Do not repeatedly start it on every visit. Skip and completion must persist on the user account.

When a user has multiple applicable roles, let them choose among the workflows they are authorized to use. Never show inaccessible menus, data or actions through a walkthrough.

## Contextual placement and visibility

Do not use a large centered tutorial window that hides the interface. Highlight the actual menu, button, field or section and place a small guidance bubble beside it. Keep the target and enough surrounding context visible.

Scroll to targets outside the current viewport and adjust bubble placement to stay within the screen. Clearly identify the menu path and target; vague descriptions such as “click here” are insufficient.

## Step interaction and navigation

- Give a short explanation and a specific instruction for the current step.
- For action steps, advance after the user performs the expected interaction.
- For explanation-only steps, provide Next.
- Provide Back, Next where applicable, Skip and Finish, plus a visible step indicator such as “Step 2 of 5.” The example is not a fixed step count for every walkthrough.
- Continue across page changes. Wait for the destination screen and its intended target to load before displaying the next instruction.
- Handle missing targets, insufficient permissions and incomplete setup with suitable guidance. Do not attach a bubble to the wrong control or leave the user stuck.

## Restart from the user account menu

Provide a submenu at **User Account Menu → Guided Walkthroughs**. This is the consistent replay entry point across the application.

List only available, enabled walkthroughs relevant to the user's access. Selecting an entry restarts that walkthrough from its beginning. Where multiple role paths apply, show the relevant workflow choices.

A module-level **Take Tour** shortcut may also be provided, while retaining the account-menu entry.

## Content management and permissions

Provide **Setup → Tutorials**, using the product's equivalent setup area where necessary.

| Authority                                            | Allowed management                                                                                                                  |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Platform Owner or equivalent product-wide authority  | Edit step titles and explanations, reorder steps, select audiences/roles, preview drafts, publish updates and disable walkthroughs. |
| Workspace Admin or equivalent organization authority | Enable or disable available walkthroughs for their own workspace and preview them.                                                  |

Standard content is centrally managed. Workspace-specific content editing is outside the agreed initial scope.

Keep the connection to application menus, screens and controls predefined in code. Content editors must not need to edit fragile navigation selectors, and wording edits must not break target connections. Draft changes require publication before reaching users.

## Continuous improvement and versions

Tutorials will be improved over time. Support versioned content and controlled publishing.

- Minor wording changes must not automatically restart a completed walkthrough.
- Major walkthrough updates must display an **Updated** badge so users can choose to replay them.
- Do not force an automatic replay solely because a major content update was published.
- Preserve user-specific and walkthrough-specific progress and completion records as content evolves.

## Business actions

A walkthrough may explain and highlight consequential controls. It must never automatically submit, approve, pay, sign or perform another consequential business operation on the user's behalf.

Any real business action remains an explicit user action through the application's normal workflow and permissions.

## Shared implementation approach

Use a shared walkthrough engine with separate module definitions, role/audience rules, content and navigation-target mappings. Keep product-specific definitions separate from shared interaction and state-management behavior.

Use stable application targets rather than deriving targets from editable text. Keep user eligibility checks aligned with actual application permissions. This is implementation guidance for the agreed behavior, not a mandate to use a particular library or storage schema.

## Acceptance criteria

1. An eligible user receives the correct walkthrough on first opening the module.
2. Ineligible users do not receive it, and the tour does not reveal inaccessible controls or information.
3. Users with multiple applicable roles can choose an authorized workflow.
4. The correct target is highlighted and remains visible beside its guidance bubble.
5. Action steps advance after the expected interaction; informational steps support Next.
6. Guidance continues correctly across navigation and waits for targets to load.
7. Missing targets, incomplete setup and unavailable actions receive appropriate handling.
8. Back, Skip, Finish and the step indicator behave correctly.
9. Skip and completion persist separately for each user and walkthrough without repeated automatic starts.
10. The account-menu submenu lists eligible walkthroughs and restarts a selected walkthrough from the beginning.
11. Content-management permissions enforce central editing/publishing and workspace-scoped enable/disable controls.
12. Draft edits do not reach users until published; wording changes do not break target mappings.
13. Minor edits do not trigger replay; major updates display Updated and allow voluntary replay.
14. Walkthroughs never automatically execute consequential business actions.

## Worktello first delivery: Payroll

Enable the Payroll walkthrough only for users with HR, Payroll Approver or Accounts access. Users whose only Payroll access is **My Pay** must not see this walkthrough or its replay entry.

The automatic trigger is the eligible user's first opening of Payroll, not first login. Derive eligibility from actual Payroll access, not a person's seniority, name or general job title.

| Eligible audience | Proposed content sequence                                                        | Replay/workflow choice |
| ----------------- | -------------------------------------------------------------------------------- | ---------------------- |
| HR                | Team Members → Salary Structures → Pay Items → Payroll Run → Submit for Approval | Prepare Payroll        |
| Payroll Approver  | Pending Payroll → Pay Breakdown → Request Changes → Approve                      | Review Payroll         |
| Accounts          | Approved Payroll → Payment Details → Record Payment → Payslips                   | Record Payments        |

These sequences are the agreed starting content outline. Map the final steps to the actual Worktello screens and available controls during implementation. Request Changes and Approve are alternative decisions; the walkthrough must not require both actions on the same payroll run. Explain alternative decisions without forcing a live business action.

A user with multiple Payroll responsibilities can choose among the applicable paths. A missing setup prerequisite must receive relevant setup guidance. Never automatically create or submit payroll, approve a run, record payment or otherwise change real payroll business state.

An example instruction is: “Open Payroll → Payroll Runs, then click New Payroll Run.” Highlight the actual menu and control in sequence; do not show this wording if those targets are unavailable to the user.

## Worktello content authorities

The Platform Owner manages standard walkthrough content, drafts, previews, publishing and versions. Workspace Admins may enable/disable and preview walkthroughs only for their own workspace. They do not edit standard content in the initial scope.

## Relationship to the existing release journey

The existing application release journey and What's New announcement serve a different purpose from module walkthroughs. This instruction document does not authorize removing them or automatically reopening What's New. Introduce the module walkthroughs without launching competing overlays together.

## Delivery and verification

Deliver the shared engine and Payroll paths first. Apply all acceptance criteria above to HR, Approver, Accounts, combined-role and My Pay-only users. Include first visit, skip, completion, restart, published update, navigation, missing-target and incomplete-setup scenarios.

Keep local implementation, automated QA, visual QA and deployment status separate in handoffs. Do not report this planned walkthrough as complete merely because the instructions have been saved.
