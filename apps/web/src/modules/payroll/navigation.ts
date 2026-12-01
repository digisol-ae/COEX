/** Personal pay is a separate context even for someone who also administers payroll. */
export function payrollManagementLinks(pathname: string, canReadAll: boolean): [string, string][] {
  if (!canReadAll || pathname === '/payroll/my-pay' || pathname.startsWith('/payroll/my-pay/'))
    return [];
  return [
    ['', 'Overview'],
    ['salary-setup', 'Employee salaries'],
    ['employees', 'Team Members'],
    ['assignments', 'Advanced salary assignments'],
    ['structures', 'Salary Structures'],
    ['runs', 'Monthly payroll'],
    ['leave', 'Leave'],
    ['loans', 'Loans & Advances'],
    ['reimbursements', 'Reimbursements'],
    ['categories', 'Adjustment types'],
    ['recurring', 'Recurring Pay'],
    ['commissions', 'Commissions'],
    ['reports', 'Reports'],
    ['import', 'Import'],
    ['settings', 'Settings'],
  ];
}

export const PAYROLL_SETUP_PATHS = [
  'salary-setup',
  'employees',
  'assignments',
  'structures',
  'categories',
  'recurring',
  'commissions',
  'import',
  'settings',
];
