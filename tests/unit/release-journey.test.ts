import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
import { renderToStaticMarkup } from 'react-dom/server';
import { releaseJourneySteps } from '@/modules/core/release-journey';
import { MAJOR_RELEASE } from '@/modules/core/release-notes';
import { WhatsNew } from '@/components/navigation/whats-new';
it('gives an ordinary member five permitted stops without administration or project management', () => {
  const steps = releaseJourneySteps(['task.read.own', 'tenant.read'], false);
  expect(steps).toHaveLength(5);
  expect(steps.map((step) => step.href)).toEqual([
    '/dashboard',
    '/my-desk',
    '/teams',
    '/approvals',
    '/personal',
  ]);
});
it('lets scoped captains discover projects without granting global task access', () => {
  expect(releaseJourneySteps(['task.read.own', 'tenant.read'], true)[4].href).toBe('/spaces');
});
it('gives support-only staff a five-step journey without task or payroll destinations', () => {
  const steps = releaseJourneySteps(['ticket.read.own', 'tenant.read'], false);
  expect(steps).toHaveLength(5);
  expect(steps[1].href).toBe('/support/tickets');
  expect(
    steps.some((step) => ['/my-desk', '/spaces', '/payroll', '/approvals'].includes(step.href)),
  ).toBe(false);
});
it('keeps the major-release summary visible in the manual notes without automatically opening them', () => {
  expect(MAJOR_RELEASE.title).toContain('Major release announced');
  expect(MAJOR_RELEASE.sections[0].items).toHaveLength(5);
  expect(
    renderToStaticMarkup(
      createElement(WhatsNew, {
        seen: null,
        releases: [MAJOR_RELEASE],
        latestId: MAJOR_RELEASE.id,
      }),
    ),
  ).toBe('');
});
