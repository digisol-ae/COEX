'use client';
import { Field, Input, Select } from '@/components/ui';
import { StatusEditor } from './status-editor';
import { ProjectAssignmentSelect } from './project-assignment-select';
import { DEFAULT_STATUSES } from '@coex/shared/tasks/statuses';
export type ProjectFieldValues = {
  name: string;
  description?: string | null;
  organisationId?: string | null;
  dueDate?: string | null;
  memberIds: string[];
  statuses: { name: string; isClosed: boolean }[];
};
export function ProjectFields({
  initial,
  users,
  customers,
}: {
  initial?: ProjectFieldValues;
  users: { id: string; name: string }[];
  customers: { id: string; name: string }[];
}) {
  return (
    <>
      <Field label="Project name">
        <Input name="name" required defaultValue={initial?.name ?? ''} />
      </Field>
      <Field label="Description">
        <Input name="description" defaultValue={initial?.description ?? ''} />
      </Field>
      <Field label="Client">
        <Select searchable name="organisationId" defaultValue={initial?.organisationId ?? ''}>
          <option value="">None</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Due date">
        <Input type="date" name="dueDate" defaultValue={initial?.dueDate?.slice(0, 10) ?? ''} />
      </Field>
      <ProjectAssignmentSelect
        label="Assigned members"
        name="memberIds"
        initial={initial?.memberIds}
        options={users}
        help="Choose one or more members to limit project access to them. Leave empty for everyone in the assigned teams, or existing workspace access when no teams are assigned. When both teams and members are selected, members must also belong to an assigned team. Private folder rules still apply."
      />
      <StatusEditor initial={initial?.statuses ?? DEFAULT_STATUSES} />
    </>
  );
}
