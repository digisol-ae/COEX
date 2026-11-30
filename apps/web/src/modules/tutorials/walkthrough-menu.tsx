'use client';
import { useState } from 'react';
import { useGuidedWalkthroughs } from './guided-walkthrough';
export function GuidedWalkthroughMenu({ onSelect }: { onSelect: () => void }) {
  const { tours, start } = useGuidedWalkthroughs();
  const [expanded, setExpanded] = useState(false);
  if (!tours.length) return null;
  return (
    <div>
      <button
        type="button"
        role="menuitem"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-[var(--color-surface-muted)]"
      >
        <span aria-hidden="true">↗</span>
        <span className="flex-1">Guided Walkthroughs</span>
        <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
        {tours.some((t) => t.updated) && <span className="text-xs">Updated</span>}
      </button>
      {expanded && (
        <div role="group" aria-label="Available guided walkthroughs" className="space-y-1 pl-5">
          {tours.map((tour) => (
            <button
              type="button"
              role="menuitem"
              key={tour.id}
              onClick={() => {
                start(tour.id);
                onSelect();
              }}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-[var(--color-surface-muted)]"
            >
              {tour.title}
              {tour.updated && <span className="text-xs font-semibold">Updated</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
