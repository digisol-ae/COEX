'use client';

import { useId, useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/ui';
import { DetailsToggle } from '@/components/ui/collapsible-details';

/** Keep the request identifiable while folding its context and editing controls. */
export function TicketDetails({
  title,
  clientName,
  createdAt,
  description,
  breadcrumb,
  action,
  children,
}: {
  title: string;
  clientName: string;
  createdAt: string;
  description: ReactNode;
  breadcrumb: ReactNode;
  action: ReactNode;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(true);
  const panelId = useId();

  return (
    <section aria-label="Support request details">
      <div hidden={!expanded}>{breadcrumb}</div>
      <div className="mt-2 [&>div]:mb-2">
        <PageHeader
          title={title}
          description={
            <>
              {!expanded ? (
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <span className="min-w-0 truncate" title={clientName}>
                    {clientName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="shrink-0 whitespace-nowrap">{createdAt}</span>
                </div>
              ) : null}
              <div id={`${panelId}-context`} hidden={!expanded}>
                {description}
              </div>
            </>
          }
          action={
            <div className="flex items-start gap-2">
              {action}
              <DetailsToggle
                expanded={expanded}
                aria-controls={`${panelId}-context ${panelId}`}
                onClick={() => setExpanded((value) => !value)}
              />
            </div>
          }
        />
      </div>
      <div id={panelId} hidden={!expanded}>
        {children}
      </div>
    </section>
  );
}
