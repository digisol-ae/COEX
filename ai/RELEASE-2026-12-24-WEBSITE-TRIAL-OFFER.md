# Website heading, new-trial offer and current-build content — 24-12-2026

## Owner-approved scope

Fix the overlapping public connected-workspace heading. New trials receive up to five staff users and 60 days; existing workspaces stay unchanged. Refresh applicable website sections for the current shipped build. The owner is continuing instructions from mobile, so use public links and mobile acceptance.

## Live runtime

- App PR122, merge `0dd2ee8`, compiled `58424a4`; app3047 at `/srv/coex/releases/trial-offer-20261224-58424a4`.
- Website heading PR2, merge `cf6e1bd`, compiled `4ff9c01`; initially released site3046 without changing app/workers.
- Website offer PR3, merge `e15bcd3`, compiled `d631ac3`; site3048 at `/srv/coex/releases/trial-offer-20261224-website-d631ac3`, backend app3047. The heading correction is retained.
- PM2 `trial-offer-20261224`, `trial-offer-20261224-website`, mail/desk-close/channels are online with zero restarts. Workers now use the new app root. Other prior processes retain PIDs/status; PM2 saved. All five proxy routes per vhost retain fresh-connection settings.
- Platform provisioning default is 60 days, changed through the audited owner service with storage unchanged at 2,000,000,000 bytes. New owner-provisioned and publicly approved trial tenants snapshot five seats. Existing transaction-safe admission counts active/invited staff including the administrator; customer portal contacts are separate. Existing tenant commercial allowances, expiry dates and storage settings were compared before/after and are unchanged. No existing customer migration.

## Content publication

The owner-requested current-build refresh was saved/published through the existing owner-only CMS with revision checks and version history. Published/current revision 2 contains 47 scoped text updates and 12 FAQs. Hero, captain/team follow-up, connected workspace, features, tour, integrations, audiences, overview/benefits, footer, FAQ and SEO copy were updated where applicable. Existing source content keys, images, links, contact details and legal destinations remain intact. A pre-existing unpublished draft would have been preserved separately; none existed here.

Copy now describes My Desk commitments, Team Today and reporting scope, blockers/day requests, saved views, accurate commitment ratios, task follow-up, approvals, CRM/signing, support, configured Teams/Outlook actions and optional role-restricted Payroll. It does not advertise proposed notification logs or universal mailbox/calendar sync. Public trial copy and FAQ describe 5 users / 60 days / 2 GB with approval. Public copy snapshot: independent website repository `docs/content/2026-12-24-current-build.json`.

## Validation

- App: 1,211 isolated tests passed, including concurrent admission at the five-seat boundary and unchanged existing workspace settings; types, zero-warning lint, format and production build passed. PR/main CI passed (51571431788 / 51572387878).
- Website: four boundary tests, types, optimized build and generated illustration-style assertions passed; PR2/PR3 and both main CI runs passed.
- Server app/site builds passed; 1,018 app runtime files match committed source; 41 candidate health, asset, access and website-content contract checks passed.
- Cutover passed 20 repeated HTTPS rounds on both domains, including idle gaps, registration wording and protected API guards. No business trial, invitation or test email was created in production.
- Headless Chromium checked the actual public site at 2326, 1440, 1024, 768, 390 and 320px: one semantic heading, no SVG/text duplication, no heading overflow or paragraph overlap. Updated copy, all 12 FAQ accordions and integration cards passed at desktop/390px. Actual registration at 390px passed wording/overflow checks; no form submitted.
- Public v1 delivery verified after publishing: 60-day default, 2 GB storage, all 47 approved text values and 12 FAQs. Source API shape and owner/private preview guards stay compatible. Notification inbox receipt is outside this release; no test email was sent.

## Private evidence and rollback

Restricted server backups: `/srv/coex/shared/backups/website-heading-20261224` and `/srv/coex/shared/backups/trial-offer-20261224`. The latter contains verified MongoDB/storage archives, four original proxy configs, PM2 snapshots, old/new worker declarations, build/source/candidate/cutover records, original provisioning defaults and tenant commercial/storage snapshots, CMS before-state/history and final runtime verification. Local scripts/screenshots/results remain in `.local-development/website-heading-20261224/` and `.local-development/trial-offer-20261224/` in the approved owner checkout.

Immediate prior pair is app3044/site3046. Runtime rollback: restore the four trial-release `*.before` proxy files, validate/reload Apache, restore only mail/desk-close/channels using saved rollback declarations, and save PM2. To roll back the offer as well, invoke the retained new release's `.local-development/policy.ts rollback` through the same patched Node/tsx environment; it restores the previous trial-day default without rewriting tenants. Restore the previous CMS publication from `content-before.private.json` through an owner-authorised revision-checked/audited operation if reverting offer claims. The prior published content was null (default copy); do not publish a previously private draft by accident. Retain new trial workspaces already created with their granted terms. Never restore the entire database/storage for an ordinary application rollback.

Unrelated local manual outputs and payroll feedback remain preserved and excluded. Notification logs and further walkthrough changes remain discussion items.
