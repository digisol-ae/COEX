/** Product labels only; stored roles and their permissions are unchanged. */
const labels: Record<string, string> = {
  platform_admin: 'Platform Owner',
  tenant_admin: 'Workspace Admin',
  manager: 'Manager',
  senior_agent: 'Senior Team Member',
  agent: 'Team Member',
  client_contact: 'Client Contact',
};
export function roleLabel(role: string): string {
  return labels[role] ?? role.replaceAll('_', ' ');
}
