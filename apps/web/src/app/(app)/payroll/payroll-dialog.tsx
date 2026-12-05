'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui';
import { IconButton } from '@/components/ui/icon-button';

const PayrollDialogClose = createContext<(() => void) | undefined>(undefined);
export const usePayrollDialogClose = () => useContext(PayrollDialogClose);

export function PayrollDialog({
  label,
  title,
  description,
  wide = false,
  children,
}: {
  label: string;
  title: string;
  description?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current?.close();
  }, [open]);
  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <dialog
        ref={dialog}
        aria-label={title}
        onClose={close}
        className={`popup-glass m-auto max-h-[85vh] w-[calc(100%-2rem)] overflow-y-auto p-5 text-[var(--color-ink)] ${wide ? 'max-w-5xl' : 'max-w-xl'}`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{description}</p>
            )}
          </div>
          <IconButton icon="close" label="Close" onClick={close} />
        </div>
        <PayrollDialogClose.Provider value={close}>
          {open ? children : null}
        </PayrollDialogClose.Provider>
      </dialog>
    </>
  );
}
