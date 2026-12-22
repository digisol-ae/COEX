'use client';

import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { IconButton } from './icon-button';

/** One disclosure affordance for optional details and filters throughout the app. */
export function DetailsToggle({
  expanded,
  ...props
}: Omit<ComponentProps<typeof IconButton>, 'icon' | 'label' | 'aria-expanded'> & {
  expanded: boolean;
}) {
  return (
    <IconButton
      {...props}
      icon="next"
      label={expanded ? 'Hide details' : 'Show details'}
      aria-expanded={expanded}
      className={`[@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 ${expanded ? '[&>svg]:-rotate-90' : '[&>svg]:rotate-90'} ${props.className ?? ''}`}
    />
  );
}

/** Keep controls mounted so folding never clears selections, edits or running timers. */
export function CollapsibleDetails({
  title,
  summary,
  children,
  className,
  defaultExpanded = true,
}: {
  title: string;
  summary?: ReactNode;
  children: ReactNode;
  className?: string;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const id = useId();

  return (
    <section aria-label={title} className={className}>
      <div className="flex min-w-0 items-center gap-2">
        <span
          id={`${id}-title`}
          className="shrink-0 whitespace-nowrap text-xs font-medium text-[var(--color-ink-muted)]"
        >
          {title}
        </span>
        {!expanded && summary ? (
          <span className="min-w-0 truncate text-xs text-[var(--color-ink-subtle)]">{summary}</span>
        ) : null}
        <DetailsToggle
          expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
        />
      </div>
      <div id={id} aria-labelledby={`${id}-title`} hidden={!expanded}>
        {children}
      </div>
    </section>
  );
}
