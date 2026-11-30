# Fixed salary entry QA

The owner approved adding, verifying and deploying exact fixed salary component entry. Salary Structures now offers fixed amounts per employee or the existing percentage package split. Salary History displays the selected fixed structure's earning components, derives the monthly gross in integer minor units, validates the amounts on the server and stores the exact component values and package. Published structures and salary history remain immutable.

## Automated verification

Four new database cases verify exact fixed-component persistence/calculation, rejection of invalid or contradictory totals, standard percentage calculation and historical immutability. Ten new unit cases cover fixed/percentage structure conversion, exact totals and decimal precision, invalid amounts/codes and total consistency. The targeted new/existing payroll suites passed 50 tests. Final full-suite/build/CI results are recorded in the release record.

## Local visual verification

Using only the isolated local synthetic review database, the in-app browser verified:

- Selecting fixed mode hides package-percentage fields and explains employee-specific assignment.
- A fixed structure saves successfully and becomes selectable in Salary History.
- Selecting it displays exact component inputs and an automatic total in the employee currency.
- A 3,500 basic plus three 1,000 allowances displays 6,500.00 exactly.
- Switching to percentage mode restores Monthly package; switching back resets amounts and total to zero.
- Saving an effective assignment persists 6,500 with the exact component breakdown visible in Records; the form resets back to the normal selection state.

No test entered a real employee's salary or executed a real payroll approval or payment. Test identities are synthetic. The source payslip, bank details and real employee data are not included in this repository.
