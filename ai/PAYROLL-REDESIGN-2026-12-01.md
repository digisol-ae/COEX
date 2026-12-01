# Payroll simplification

The owner approved a two-part Payroll interface and requested deployment on 1 December 2026.

- **Salary Setup:** define an employee's total monthly salary and breakup together. Custom named allowances support fixed amounts or percentages of the total package; Basic is the balance. No Behaviour or Punctuality rate is prescribed. The complete definition creates an immutable structure and effective assignment in one transaction. Existing salaries are not converted automatically.
- **Monthly Payroll:** saved salary definitions feed the existing calculation engine. Employee inputs and optional adjustments open on demand; totals and the current next action remain visible. Approval and payment permissions, independent approval rules and the existing engine remain intact.
- **Payslips:** separate earnings, reimbursements and deductions; separate monthly and YTD columns; net payable, company letterhead branding, masked account and state-sensitive draft label. Work-activity statistics are not appended to salary slips. No signature or stamp is fabricated. Employee/bank copies may continue onto additional salary pages for unusually long breakdowns.

Salary revisions in the new editor start at the beginning of a selected payroll month and must follow the latest saved effective date. Existing same-date history cannot be overwritten. This change does not add split-month salary proration or alter existing calculated/approved snapshots. Legacy advanced assignment entry remains available.

Local validation: 1,169 tests passed across 136 files using isolated `coex_test_*` databases. Browser verified synthetic HR sign-in, custom percentage component, salary save/history, and unchanged November calculation after a December revision. PDF sample and long-breakdown pagination were generated for visual review. Production build, CI and deployment results are recorded separately after completion.

All work uses the existing approved checkout. Local documentation/manual changes and supplied artifacts are excluded from the release. No live salary data, role grants, approvals, payment records or email sends are part of deployment acceptance. What's New remains manual-only.
