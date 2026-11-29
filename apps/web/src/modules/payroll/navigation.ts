/** Personal pay is a separate context even for someone who also administers payroll. */
export function payrollManagementLinks(pathname: string, canReadAll: boolean): [string, string][] {
  if (!canReadAll || pathname === '/payroll/my-pay' || pathname.startsWith('/payroll/my-pay/'))
    return [];
  return [
    ['', 'Overview'],
    ['employees', 'Team Members'],
    ['assignments', 'Salary History'],
    ['structures', 'Salary Structures'],
    ['runs', 'Payroll Runs'],
    ['leave', 'Leave'],
    ['loans', 'Loans & Advances'],
    ['reimbursements', 'Reimbursements'],
    ['categories', 'Pay Items'],
    ['recurring', 'Recurring Pay'],
    ['commissions', 'Commissions'],
    ['reports', 'Reports'],
    ['import', 'Import'],
    ['settings', 'Settings'],
  ];
}
