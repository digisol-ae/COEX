'use client';
import { useActionState, useState } from 'react';
import { Button, Field, Input, Textarea, Notice } from '@/components/ui';
import {
  AUDIENCES,
  walkthroughSteps,
  type WalkthroughContent,
} from '@/modules/tutorials/walkthrough-definitions';
import { useGuidedWalkthroughs } from '@/modules/tutorials/guided-walkthrough';
import type { WalkthroughManagement } from '@/modules/tutorials/walkthrough.service';
import { manageWalkthroughAction } from './walkthrough-actions';

type Entry = WalkthroughManagement['entries'][number];
function WalkthroughEditor({ entry, canEdit }: { entry: Entry; canEdit: boolean }) {
  const [content, setContent] = useState<WalkthroughContent>(
    canEdit ? entry.draft : entry.published,
  );
  const [preview, setPreview] = useState(false),
    [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(manageWalkthroughAction, {});
  const { tours } = useGuidedWalkthroughs();
  const eligible = tours.find((t) => t.id === entry.id);
  function move(index: number, offset: number) {
    setContent((value) => {
      const steps = [...value.steps];
      [steps[index], steps[index + offset]] = [steps[index + offset], steps[index]];
      return { ...value, steps };
    });
  }
  return (
    <section className="border-b border-[var(--color-line)] py-5 last:border-0">
      <h3 className="font-semibold">{entry.published.title}</h3>
      <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
        Published version {entry.version} · Major version {entry.major}
      </p>
      <form action={action} className="my-3 flex flex-wrap items-center gap-3">
        <input type="hidden" name="id" value={entry.id} />
        <input type="hidden" name="operation" value="availability" />
        <label className="flex items-center gap-2 text-sm">
          <input name="enabled" type="checkbox" defaultChecked={entry.enabled} />
          Enabled in this workspace
        </label>
        <Button variant="secondary" disabled={pending}>
          Save availability
        </Button>
      </form>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setPreview((v) => !v)}>
          {preview ? 'Hide preview' : canEdit ? 'Preview draft steps' : 'Preview published steps'}
        </Button>
        {canEdit && (
          <Button variant="secondary" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Close editor' : 'Edit standard content'}
          </Button>
        )}
        {eligible && (
          <Button
            variant="secondary"
            title="Opens Payroll and previews the relevant screen targets without saving your tour progress."
            onClick={() => {
              const allowed = new Set(eligible.steps.map((s) => s.target));
              const steps = walkthroughSteps(content, [
                'payroll.manage',
                'payroll.approve',
                'payroll.pay',
              ]).filter((s) => allowed.has(s.target));
              if (steps.length)
                window.dispatchEvent(
                  new CustomEvent('worktello:walkthrough-preview', {
                    detail: { ...eligible, title: content.title, steps },
                  }),
                );
            }}
          >
            Preview in Payroll
          </Button>
        )}
      </div>
      {preview && (
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm">
          {content.steps.map((step) => (
            <li key={step.target}>
              <p className="font-medium">{step.title}</p>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
      )}
      {canEdit && editing && (
        <>
          <form action={action} className="mt-5 space-y-4">
            <input type="hidden" name="id" value={entry.id} />
            <input type="hidden" name="operation" value="draft" />
            <input type="hidden" name="revision" value={entry.revision} />
            <input type="hidden" name="content" value={JSON.stringify(content)} />
            <Field label="Walkthrough title">
              <Input
                maxLength={100}
                required
                value={content.title}
                onChange={(e) => setContent({ ...content, title: e.target.value })}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={content.enabled}
                onChange={(e) => setContent({ ...content, enabled: e.target.checked })}
              />
              Publish as available across workspaces
            </label>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Audience</legend>
              <div className="flex flex-wrap gap-4">
                {AUDIENCES.map((audience) => (
                  <label className="flex items-center gap-2 text-sm" key={audience}>
                    <input
                      type="checkbox"
                      checked={content.audiences.includes(audience)}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          audiences: e.target.checked
                            ? [...content.audiences, audience]
                            : content.audiences.filter((a) => a !== audience),
                        })
                      }
                    />
                    {audience === 'hr' ? 'HR' : audience === 'approver' ? 'Approver' : 'Accounts'}
                  </label>
                ))}
              </div>
            </fieldset>
            {content.steps.map((step, index) => (
              <div key={step.target} className="space-y-2 border-t border-[var(--color-line)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex-1 text-sm font-medium">Step {index + 1}</span>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={index === 0}
                    aria-label={`Move step ${index + 1} up`}
                    onClick={() => move(index, -1)}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={index === content.steps.length - 1}
                    aria-label={`Move step ${index + 1} down`}
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </Button>
                </div>
                <Field label="Title">
                  <Input
                    required
                    maxLength={100}
                    value={step.title}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        steps: content.steps.map((s, i) =>
                          i === index ? { ...s, title: e.target.value } : s,
                        ),
                      })
                    }
                  />
                </Field>
                <Field label="Explanation and instruction">
                  <Textarea
                    required
                    maxLength={1600}
                    rows={4}
                    value={step.body}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        steps: content.steps.map((s, i) =>
                          i === index ? { ...s, body: e.target.value } : s,
                        ),
                      })
                    }
                  />
                </Field>
                <p
                  className="text-xs text-[var(--color-ink-muted)]"
                  title="This predefined target connects the step to a real application control. It is not editable."
                >
                  Screen target: {step.target}
                </p>
              </div>
            ))}
            <Button disabled={pending}>Save draft</Button>
          </form>
          <form action={action} className="mt-4 flex flex-wrap items-center gap-3">
            <input type="hidden" name="id" value={entry.id} />
            <input type="hidden" name="operation" value="publish" />
            <input type="hidden" name="revision" value={entry.revision} />
            <label className="flex items-center gap-2 text-sm">
              <input name="major" type="checkbox" />
              Major update — show Updated badge
            </label>
            <Button disabled={pending || entry.revision === 0}>Publish saved draft</Button>
          </form>
        </>
      )}
      {state.error && <Notice tone="alert">{state.error}</Notice>}
      {state.message && <Notice tone="ok">{state.message}</Notice>}
    </section>
  );
}
export function WalkthroughManager({ initial }: { initial: WalkthroughManagement }) {
  return (
    <section aria-label="Guided walkthrough management" className="mb-8">
      <h2 className="text-lg font-semibold">Guided walkthroughs</h2>
      <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
        {initial.canEdit
          ? 'Manage standard walkthrough content. Save a draft, preview it, then publish. Workspace availability is separate.'
          : 'Preview standard walkthroughs and choose which are enabled in your workspace. Standard content is managed by the Platform Owner.'}
      </p>
      {initial.entries.map((entry) => (
        <WalkthroughEditor key={entry.id} entry={entry} canEdit={initial.canEdit} />
      ))}
    </section>
  );
}
