/** One source for the header's section label and API result scope. */
export const SEARCH_SCOPES = [
  'all',
  'tasks',
  'spaces',
  'tickets',
  'customers',
  'products',
  'contracts',
  'leads',
  'opportunities',
] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

export function searchContext(
  pathname: string,
): { scope: SearchScope; label: string; hint: string } | null {
  const section = pathname.split('/').filter(Boolean)[0];
  // The resource library has its own search; do not label it as a ticket search.
  if (pathname === '/support/resources' || pathname.startsWith('/support/resources/')) return null;
  if (section === 'support')
    return {
      scope: 'tickets',
      label: 'Search support requests',
      hint: 'Number, subject, description, replies, client, contact, email or phone',
    };
  if (section === 'tasks' || section === 'personal' || section === 'my-desk' || section === 'time')
    return { scope: 'tasks', label: 'Search tasks', hint: 'Task title or number' };
  if (section === 'spaces')
    return { scope: 'spaces', label: 'Search projects', hint: 'Project name' };
  if (section === 'customers')
    return { scope: 'customers', label: 'Search clients', hint: 'Client name' };
  if (section === 'products')
    return {
      scope: 'products',
      label: 'Search products',
      hint: 'Product name, code or description',
    };
  if (section === 'contracts')
    return {
      scope: 'contracts',
      label: 'Search contracts',
      hint: 'Contract title, number or client',
    };
  if (section === 'leads')
    return { scope: 'leads', label: 'Search leads', hint: 'Lead name, company, email or number' };
  if (section === 'opportunities')
    return {
      scope: 'opportunities',
      label: 'Search opportunities',
      hint: 'Opportunity title or number',
    };
  if (!section || section === 'dashboard')
    return {
      scope: 'all',
      label: 'Search all sections',
      hint: 'Tasks, projects, support requests and clients',
    };
  return null;
}
