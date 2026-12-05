import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
import { WhatsNew } from '@/components/navigation/whats-new';
import { TEAM_TODAY_RELEASE } from '@/modules/core/release-notes';
it('keeps an unseen release closed until explicitly opened from the account menu', () => {
  expect(
    renderToStaticMarkup(
      createElement(WhatsNew, {
        seen: null,
        releases: [TEAM_TODAY_RELEASE],
        latestId: TEAM_TODAY_RELEASE.id,
      }),
    ),
  ).toBe('');
});
