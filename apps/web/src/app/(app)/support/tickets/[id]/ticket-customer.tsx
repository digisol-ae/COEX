'use client';
import { useEffect, useState } from 'react';
import { useSaveCloseAction } from '@/components/ui/use-save-close-action';
import { SavedDialogButton } from '@/components/ui/saved-dialog-button';
import { DetailPopup } from '@/components/ui/detail-popup';
import { Field, Select, Notice } from '@/components/ui';
import { setTicketCustomerAction } from '../../actions';
export function TicketCustomer({
  id,
  organisationId,
  contactId,
  customers,
}: {
  id: string;
  organisationId: string | null;
  contactId: string | null;
  customers: { id: string; name: string }[];
}) {
  const {
    state,
    formAction: action,
    pending,
    saved,
    markEdited,
  } = useSaveCloseAction(setTicketCustomerAction, {});
  const [customer, setCustomer] = useState(organisationId ?? '');
  const [contact, setContact] = useState(contactId ?? '');
  const [contacts, setContacts] = useState<{ id: string; name: string; email: string | null }[]>(
    [],
  );
  const [loading, setLoading] = useState(Boolean(organisationId));
  const [reload, setReload] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    if (!customer) return;
    fetch(`/api/crm/contacts?organisationId=${encodeURIComponent(customer)}`, {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => setContacts(d.contacts))
      .catch((e) => {
        if (e.name !== 'AbortError')
          setError('Could not load contacts. Choose the customer again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [customer, reload]);
  return (
    <DetailPopup
      title="Edit client and contact"
      icon="edit"
      onOpen={() => {
        markEdited();
        setError('');
        setLoading(!!customer);
        setReload((value) => value + 1);
      }}
    >
      <form
        action={action}
        onChange={markEdited}
        onReset={(event) => event.preventDefault()}
        className="space-y-3"
      >
        <input type="hidden" name="ticketId" value={id} />
        <Field label="Client">
          <Select
            searchable
            name="organisationId"
            value={customer}
            onChange={(e) => {
              setCustomer(e.target.value);
              setContact('');
              setContacts([]);
              setError('');
              setLoading(!!e.target.value);
            }}
          >
            <option value="">No client</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Contact">
          <Select
            searchable
            name="contactId"
            value={contact}
            disabled={!customer || loading}
            onChange={(e) => setContact(e.target.value)}
          >
            <option value="">{loading ? 'Loading contacts' : 'No contact'}</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.email ? ` · ${c.email}` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <p className="text-xs text-[var(--color-ink-muted)]">
          Changing the client/contact changes who may see this support request in the client portal.
          The original sender remains in the conversation.
        </p>
        {error ? <Notice tone="alert">{error}</Notice> : null}
        {state.error ? <Notice tone="alert">{state.error}</Notice> : null}
        {saved ? <Notice tone="ok">Saved.</Notice> : null}
        <SavedDialogButton saved={saved} pending={pending} disabled={loading || !!error} />
      </form>
    </DetailPopup>
  );
}
