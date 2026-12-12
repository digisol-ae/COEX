import type { ReactNode } from 'react';

/**
 * My Desk's own icons, drawn on a 24px grid with rounded strokes. Each one stands for a single
 * meaning on this page, so the same picture never means two things (the shared set reused a
 * warning sign for "overdue" and "blocker", and a calendar for "upcoming" and "another day").
 */
export type DeskGlyphName =
  | 'plan'
  | 'tasks'
  | 'completed'
  | 'history'
  | 'open'
  | 'overdue'
  | 'upcoming'
  | 'timer'
  | 'complete'
  | 'reopen'
  | 'blocker'
  | 'moveDay'
  | 'remove'
  | 'restore'
  | 'addToday'
  | 'add'
  | 'collapse'
  | 'expand'
  | 'info'
  | 'team';

const GLYPHS: Record<DeskGlyphName, ReactNode> = {
  // Today's commitments: a clipboard with a tick, the day's plan.
  plan: (
    <>
      <rect x="8" y="2.5" width="8" height="4" rx="1" />
      <path d="M16 4.5h2a2 2 0 0 1 2 2V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </>
  ),
  // My tasks: a checklist.
  tasks: (
    <>
      <path d="m3.5 6.5 1.5 1.5 3-3" />
      <path d="m3.5 16.5 1.5 1.5 3-3" />
      <path d="M12 6.5h8.5M12 12h8.5M12 17.5h8.5" />
    </>
  ),
  // Completed work: a box of finished work with a tick.
  completed: (
    <>
      <rect x="2.5" y="3.5" width="19" height="5" rx="1.5" />
      <path d="M4.5 8.5V18.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8.5" />
      <path d="m9 14 2 2 4-4" />
    </>
  ),
  // Work history: a calendar with a clock.
  history: (
    <>
      <path d="M21 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4.5" />
      <path d="M16 2v4M8 2v4M3 10h6" />
      <circle cx="17" cy="17" r="5" />
      <path d="M17 14.5V17l1.5 1.5" />
    </>
  ),
  // Open tasks: a circle with a dot, work not yet closed.
  open: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
    </>
  ),
  // Overdue: an alarm clock.
  overdue: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 1.5" />
      <path d="M5 3 2.5 5.5M19 3l2.5 2.5" />
    </>
  ),
  // Upcoming: a calendar with a forward arrow.
  upcoming: (
    <>
      <path d="M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="M15 18.5h6.5M19 16l2.5 2.5L19 21" />
    </>
  ),
  // Time recorded: a stopwatch.
  timer: (
    <>
      <circle cx="12" cy="14" r="8" />
      <path d="M10 2h4M12 14V10M19 7l1.5-1.5" />
    </>
  ),
  // Complete a commitment: a tick in a circle.
  complete: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.75 2.75L16 9.5" />
    </>
  ),
  // Reopen: an arrow turning back.
  reopen: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5" />
      <path d="M3.5 3.5v5h5" />
    </>
  ),
  // Blocker: a raised flag, "something is holding this up".
  blocker: (
    <>
      <path d="M5 21.5V3.5" />
      <path d="M5 4h11.5l-2.5 4.25L16.5 12.5H5" />
    </>
  ),
  // Request another day: a calendar with a sideways arrow.
  moveDay: (
    <>
      <path d="M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="M14 17h7.5M18.5 14l3 3-3 3" />
    </>
  ),
  // Remove from today: a minus in a circle, not a delete.
  remove: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </>
  ),
  // Restore: an undo arrow.
  restore: (
    <>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </>
  ),
  // Add to today: a calendar with a plus.
  addToday: (
    <>
      <path d="M21 12V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7.5" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="M18.5 15v7M15 18.5h7" />
    </>
  ),
  add: <path d="M12 5v14M5 12h14" />,
  // Team history: two people.
  team: (
    <>
      <circle cx="9" cy="8" r="3.25" />
      <path d="M3 19.5c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" />
      <path d="M15.5 4.9a3.25 3.25 0 0 1 0 6.2" />
      <path d="M17.5 14.3c2 .7 3.5 2.6 3.5 5.2" />
    </>
  ),
  // About this page: an "i" in a circle.
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 7.5h.01" />
    </>
  ),
  // Collapse the side panel: a panel with an arrow pointing out to the right.
  collapse: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      <path d="M15 3v18" />
      <path d="m8 9 3 3-3 3" />
    </>
  ),
  // Show the side panel again: the arrow points back in.
  expand: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      <path d="M15 3v18" />
      <path d="m11 9-3 3 3 3" />
    </>
  ),
};

export function DeskGlyph({ name, size = 18 }: { name: DeskGlyphName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {GLYPHS[name]}
    </svg>
  );
}
