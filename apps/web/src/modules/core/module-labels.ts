/** Human-facing module names; feature flags and storage keys remain unchanged. */
export function moduleLabel(module: string): string {
  const labels: Record<string, string> = {
    tasks: 'Projects & Time',
    tickets: 'Support',
    crm: 'Clients & Sales',
    payroll: 'Payroll',
  };
  return labels[module] ?? module;
}
