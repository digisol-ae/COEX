import { formatTimestamp as appTimestamp } from '@coex/shared/core/date-format';
import { roleLabel } from '@/modules/core/role-labels';
import { asUser, requireUserAdministrator } from '@/lib/session';
import { listUsers } from '@/modules/core/services/user.service';
import { Badge, Card, PageHeader, Table, Td, Th } from '@/components/ui';
import { Avatar } from '@/components/ui/avatar';
import { CreateUserPanel } from './create-user-panel';
import { RoleSelect, StatusButton, ResetPasswordButton, AccessEditor } from './row-actions';

export async function UserAdministration({ customers = false }: { customers?: boolean }) {
  const actor = await requireUserAdministrator();
  const users = await asUser(actor, () => listUsers({ kind: customers ? 'customers' : 'staff' }));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={customers ? 'Client portal accounts' : 'Members & Access'}
        description={
          customers
            ? 'Client sign-ins for raising and following support requests. These accounts are separate from Worktello staff.'
            : 'Manage workspace invitations, roles and account access.'
        }
        action={
          !customers && actor.permissions.includes('user.manage') ? <CreateUserPanel /> : undefined
        }
      />

      <p className="mb-3 text-xs text-[var(--color-ink-muted)]">
        {users.length} {customers ? 'client portal accounts' : 'team members'}
      </p>
      <Card>
        <Table>
          <thead>
            <tr>
              <Th>Name</Th>
              <Th>Access role</Th>
              <Th>Status</Th>
              <Th>Last signed in</Th>
              <Th>{''}</Th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <Td>
                  <div className="flex items-center gap-3">
                    <Avatar name={user.name} size="small" />
                    <div>
                      <div className="font-medium text-[var(--color-ink)]">{user.name}</div>
                      <div className="text-xs text-[var(--color-ink-subtle)]">{user.email}</div>
                    </div>
                  </div>
                </Td>
                <Td>
                  {!customers &&
                  actor.permissions.includes('user.manage') &&
                  user.id !== actor.id ? (
                    <RoleSelect userId={user.id} role={user.role} />
                  ) : (
                    <span className="text-[var(--color-ink-muted)]">{roleLabel(user.role)}</span>
                  )}
                </Td>
                <Td>
                  <Badge tone={user.status === 'active' ? 'ok' : 'warn'}>{user.status}</Badge>
                </Td>
                <Td className="text-[var(--color-ink-muted)]">
                  {user.lastSignedInAt ? appTimestamp(user.lastSignedInAt) : 'Never'}
                </Td>
                <Td>
                  {actor.permissions.includes('user.manage') && user.id !== actor.id ? (
                    <div className="flex justify-end gap-2">
                      {!customers ? (
                        <AccessEditor
                          userId={user.id}
                          role={user.role}
                          grants={user.permissionGrants}
                          denials={user.permissionDenials}
                        />
                      ) : null}
                      <ResetPasswordButton userId={user.id} email={user.email} />
                      <StatusButton userId={user.id} status={user.status} />
                    </div>
                  ) : null}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
