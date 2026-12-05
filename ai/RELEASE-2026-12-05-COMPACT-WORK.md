# Compact planning and searchable selections — 05-12-2026

Status: LIVE. Cutover completed at 06-12-2026 00:03:13 Asia/Dubai (2026-12-05T20:03:13Z).

PR [#119](https://github.com/digisol-ae/COEX/pull/119) merged as `0b6093806623bb0f518497123846a0e08d8c0fc4`. Final compiled source is `e892cb026cef0b82432f7b765ba3ef1134d6de41`; its runtime/test/workflow tree is identical to the merge. The standby source starts from verified archive `3f6a4a0` and a four-file overlay applied and checked before the build. A 1,156-file Git blob manifest supplies the final source check.

## Included

- My Desk replaces My Focus with a compact Today’s commitments panel using the existing Focus styling. Task actions use compact labelled icons and touch targets. Legacy bookmark controls are removed from active task/project screens; original bookmark records remain preserved.
- Shared record selectors and checkbox picker menus support text search across the application. Native form names, values, required/disabled/group/multiple-selection semantics remain authoritative. Short static choices stay simple.
- Tasks & Priorities defaults to newest-created first and includes Created dates, Due Today beside Overdue, and a creation-date calendar supporting one day or an inclusive range followed by Confirm. Creation filters combine with other filters; deadline toggles are mutually exclusive. Dates use office time and dd-mm-yyyy; month-only labels use Jan2026.
- Pending Payroll form/dialog and monthly adjustment improvements, plus a dedicated Contact/Client column in Support.
- What’s New includes `2026-12-05-compact-planning` and remains manual-only. Existing managed drafts, acknowledgement and journey state are retained.

## Validation before cutover

622 unit cases passed. The database run passed 553 cases and exposed one old release ordering assertion; that assertion was corrected and rerun alongside affected release cases. A new unpublished-topic preservation case also passed, bringing unique verified database cases to 555. All 27 API cases passed. Types, source lint and formatting passed; final head PR CI [47561275349](https://github.com/digisol-ae/COEX/actions/runs/47561275349) passed. Merged-main CI [47561714607](https://github.com/digisol-ae/COEX/actions/runs/47561714607) passed, including the production build.

Local browser verified searchable selection/filter behaviour, native form payloads, compact desktop/mobile commitments, newest-created ordering and date filters. The earlier browser usage gate later cleared; final calendar checks confirmed one date, reverse range selection, explicit Confirm and matching ISO URLs. A small usable-viewport spacing correction followed the phone-width check and is included in final CI. No production task, salary, payment or permission action was submitted during browser checks.

## Runtime and recovery plan

Live: `/srv/coex/releases/compact-work-20261205-3f6a4a0`, app3042/site3043. Despite the base-archive directory suffix, compiled source is e892cb0 as recorded above. Separate website source stays the same, with backend3042. Previous app3040/site3041 remain online as immediate rollback. Mail, desk-close and channels now use the new source with their existing environment/runtime. All five new/replaced processes are online with zero restarts; unrelated processes retained their PIDs. App/site error logs are empty. Worker stderr contains only optional .env.local absence notices, with no error/failure patterns. PM2 is saved.

Private backup/evidence directory: `/srv/coex/shared/backups/compact-work-20261205`. Database/storage archives passed integrity checks; four original vhosts and private PM2/worker declarations are retained. No backup restore rehearsal was performed.

Rollback: confirm old3040/3041 health; restore the four `*.conf.before` files, run Apache configtest and reload; replace each changed worker using its `coex-*-rollback.config.cjs` declaration with explicit delete/start, verify public/private routes and save PM2. Runtime rollback does not delete adopted commitment records or restore the full database.

## Adoption requirement

The migration applied for office date 06-12-2026. Actual models returned 33 selections: 11 My Desk and 22 My Focus task bookmarks; 32 unique selections after one duplicate. Ten eligible commitments were created, 22 selections skipped by eligibility rules, and no focused-project or unassigned-task exceptions required review. Immediate dry rerun returned 10 existing and zero created. Original bookmarks, ownership, deadlines and daily history remain preserved. No retroactive inbox/email notifications were sent.

An earlier raw preflight queried an incorrect collection for My Focus and undercounted selections. The model-based applied result above supersedes that inventory.

## Live acceptance

- Server production build, 39 candidate route/access/website-contract/asset checks and the 1,156-file source manifest passed before cutover.
- Twenty repeated HTTPS check sets passed on both domains after cutover, including login/assets, private Payroll access and staff notification guards. Apache configuration passed and all four app/website vhosts now route to 3042/3043.
- Read-only stored-owner service checks confirmed 8 members, 10 commitments, recorded-work visibility, the new release note, newest-created ordering, due-today and inclusive created-date filters. Release acknowledgements were unchanged and the database replica set was ready.
- Existing authenticated live Worktello UI confirmed compact My Desk commitments/search; Team Today displayed 06-12-2026, 8 members, 10 commitments and 2/10 completed. Card/List choices remained unselected for the account, respecting the no-default requirement. No view preference was changed during acceptance.
- Live Tasks displayed Created, Due today beside Overdue, and the date calendar with dd-mm-yyyy dates, Dec2026 month, quick choices and disabled Confirm until a selection. Single-date and reverse-range Confirm behaviour was exercised locally.
- What’s New stayed closed on initial live screens. It was manually opened from the account menu, the new planning topic was visible, and it was closed without acknowledgement.

No production task/payroll/payment/permission action or test email was submitted. Real inbox receipt and physical-device acceptance are not claimed. Notification logs and a redesigned guided walkthrough remain future discussion items.
