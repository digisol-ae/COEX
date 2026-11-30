'use client';

import { useActionState } from 'react';
import { Badge, Button, Field, Input, Notice } from '@/components/ui';
import type { WorkspaceAdministrator } from '@/modules/core/services/tenant-account.service';
import { tenantAccountAction } from './actions';

function AccountActions({
  tenantId,
  account,
}: {
  tenantId: string;
  account: WorkspaceAdministrator;
}) {
  const [state, action, pending] = useActionState(tenantAccountAction, {});
  const available = account.status !== 'invited' || account.canResendInvitation;
  return (
    <div className="border-b border-[var(--color-line)] py-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{account.name}</p>
          <p className="break-all text-sm text-[var(--color-ink-muted)]">{account.email}</p>
        </div>
        <Badge tone={account.status === 'active' ? 'ok' : 'warn'}>{account.status}</Badge>
      </div>
      {available ? (
        <form action={action} className="mt-3 space-y-3">
          <input type="hidden" name="tenantId" value={tenantId} />
          <input type="hidden" name="userId" value={account.id} />
          <Field label="Reason">
            <Input
              name="reason"
              maxLength={500}
              required
              placeholder="Why is this account action needed?"
            />
          </Field>
          <Button
            type="submit"
            variant="secondary"
            name="operation"
            value={
              account.status === 'suspended'
                ? 'reactivate'
                : account.status === 'invited'
                  ? 'resend-invitation'
                  : 'reset-link'
            }
            disabled={pending}
            title={
              account.status === 'suspended'
                ? 'Enables this account only. Workspace subscription and access remain unchanged. No email is sent.'
                : account.status === 'invited'
                  ? 'Sends a new one-time activation link, valid for 48 hours. The previous invitation link will expire.'
                  : 'Sends a one-time link valid for 24 hours. Their current password stays unchanged until they use it.'
            }
          >
            {pending
              ? 'Please wait…'
              : account.status === 'suspended'
                ? 'Reactivate account'
                : account.status === 'invited'
                  ? 'Resend invitation'
                  : 'Send password reset link'}
          </Button>
          {state.error && <Notice tone="alert">{state.error}</Notice>}
          {state.message && <Notice tone="ok">{state.message}</Notice>}
        </form>
      ) : (
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
          No pending trial invitation was found for this account.
        </p>
      )}
    </div>
  );
}

export function OwnerAccounts({
  tenantId,
  accounts,
}: {
  tenantId: string;
  accounts: WorkspaceAdministrator[];
}) {
  return (
    <section className="mb-5 border-b border-[var(--color-line)] pb-4" aria-label="Owner accounts">
      <h3
        className="font-semibold"
        title="Workspace Admin accounts. A workspace can have multiple administrators; account recovery is separate from workspace access and subscription."
      >
        Owner / administrator accounts
      </h3>
      {accounts.length ? (
        accounts.map((account) => (
          <AccountActions key={account.id} tenantId={tenantId} account={account} />
        ))
      ) : (
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
          No Workspace Admin accounts found.
        </p>
      )}
    </section>
  );
}
