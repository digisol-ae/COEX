# Exact fixed salary entry

Status: live on https://worktello.com on 30 November 2026.

Owner authorized adding fixed component entry, QA and deployment before continuing real payroll preparation. PR [#114](https://github.com/digisol-ae/COEX/pull/114) merged as `952deef13f8148d3f781b2f320a93e68eb173d65`; compiled source candidate `aeb0666196f8da91bbffd4de1380c83a898b4e16` matches its runtime/shared/test tree.

Salary Structures offers percentage/package or fixed calculation. Salary History shows individual component amounts for fixed structures and calculates the monthly earning total. Existing package structures retain their monthly package field. Server validation rejects negative/non-finite values, fractions below a currency cent, unknown components and contradictory package totals. All fixed earnings are normalized in currency minor units. No schema, dependency, role or permission migration is required.

## QA

- 1,165 tests across 135 files passed, including 14 new fixed salary tests.
- Workspace types, full source lint/format and local production build passed.
- Local browser verified mode switching, component entry, exact total, persistence and form reset using synthetic data in an isolated local database.
- PR CI and merged-main CI passed. Candidate passed 46 health, private API, protected-route, website-contract and asset checks. Cutover passed 20 HTTPS sample sets; public assets matched the candidate.
- New app/site processes were online with zero restarts and empty error logs. Existing mail, desk-close and channels worker PIDs were unchanged. PM2 configuration saved.

## Operations

Private backup/evidence: `/srv/coex/shared/backups/fixed-salary-20261130`.
Candidate app: `/srv/coex/releases/fixed-salary-20261130-aeb0666`, loopback3036. Candidate website: unchanged source, loopback3037 with app origin3036. Current rollback app3032/site3033 retained. Ports3034/3035 were not used because3035 was already occupied by an unrelated listener.

Database and storage gzip archives validated before building. Dependencies copied from prior release only after identical package and lockfile checks; workspace links validated. Existing environment, storage and action encryption key retained; previous static assets copied forward. Workers are not part of this cutover.

Source archive SHA256: `288bf5fa80d720d2b3f31236c78293a6379e0bd1519ff85af278879f40c862cb`.

## Rollback

Verify app3032/login and site3033, restore all four `*.conf.before` proxy files from the private backup directory, run Apache configtest and graceful reload, and recheck public website/login/private Payroll access. Keep business data and workers intact. Fixed components were already supported by the previous backend, so code rollback does not require restoring the database.

Production employee salary amounts and personal bank details must not be recorded in this release document or repository.
