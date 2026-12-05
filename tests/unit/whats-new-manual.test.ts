import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
import { WhatsNew } from '@/components/navigation/whats-new';
import { COMPACT_WORK_RELEASE } from '@/modules/core/release-notes';
it('keeps an unseen release closed until explicitly opened from the account menu', () => {
  expect(
    renderToStaticMarkup(
      createElement(WhatsNew, {
        seen: null,
        releases: [COMPACT_WORK_RELEASE],
        latestId: COMPACT_WORK_RELEASE.id,
      }),
    ),
  ).toBe('');
});
