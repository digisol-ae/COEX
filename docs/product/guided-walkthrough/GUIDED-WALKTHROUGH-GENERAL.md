# Guided Walkthrough General Instructions

Approved owner instructions · Version 1.0 · 30 November 2026

Audience: development teams and AI implementation agents.

These are reusable requirements for module-level guided walkthroughs in any product. Apply them to the product's own modules, navigation, roles and organization model. They do not claim that a walkthrough system has already been implemented.

Use this document independently when briefing another product team. For implementation, first map the product-wide content authority, organization administrator, eligible audiences, initial module and its actual screen targets. Do not copy another product's module names, role names or permission rules without adapting them.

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

## Product adoption checklist

Before implementation, record the first module and its eligible workflows; map the actual menu/control targets; map product and organization administration permissions; and identify normal business actions that must remain under explicit user control.

Deliver the shared engine with the first module, then add each remaining module through its own definition and content. A walkthrough's step count should fit its workflow.
