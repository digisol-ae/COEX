import { primaryNavigationGroup } from './navigation';

/** A destination has one primary module even when it is also linked from My Work or Reports. */
export function isRailActive(pathname: string, href: string, group?: string): boolean {
  if (group === 'tasks') return pathname === href || pathname.startsWith(`${href}/`);
  if (group) return primaryNavigationGroup(pathname) === group;
  return pathname === href || pathname.startsWith(`${href}/`);
}
