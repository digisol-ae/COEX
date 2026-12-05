/** One-time, idempotent release adoption. Existing selections, ownership and deadlines stay intact. */
import mongoose from 'mongoose';
import { DeskFocusModel } from '@coex/shared/tasks/models/desk-focus.model';
import { DeskEntryModel } from '@coex/shared/tasks/models/desk-entry.model';
import { DailyCommitmentModel } from '@coex/shared/tasks/models/daily-commitment.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import { permissionsFor } from '@coex/shared/core/permissions';
import { taskAssigneeIds } from '@coex/shared/tasks/assignees';
import { officeDate } from '@coex/shared/tasks/office-day';
import { connectToDatabase } from '@/lib/db';
import { runWithContext } from '@/lib/tenant-context';
import { moduleAvailable } from '@/modules/core/services/module-access.service';
import { getTask } from '@/modules/tasks/services/task.service';

export async function adoptLegacyDeskSelections(apply: boolean, expectedDate: string) {
  if (expectedDate !== officeDate()) throw new Error('Expected office date must match today.');
  await connectToDatabase();
  const [desk, focus] = await Promise.all([
    DeskEntryModel.find({}).lean(),
    DeskFocusModel.find({}).lean(),
  ]);
  const selections = [
    ...desk.map((entry) => ({ ...entry, source: 'My Desk' })),
    ...focus
      .filter((entry) => entry.kind === 'task')
      .map((entry) => ({ ...entry, taskId: entry.itemId, source: 'My Focus' })),
  ];
  const entries = new Map<
    string,
    {
      tenantId: mongoose.Types.ObjectId;
      userId: mongoose.Types.ObjectId;
      taskId: mongoose.Types.ObjectId;
      sources: string[];
      originalDates: Date[];
    }
  >();
  for (const entry of selections) {
    const key = `${entry.tenantId}:${entry.userId}:${entry.taskId}`;
    const existing = entries.get(key);
    if (existing) {
      existing.sources.push(entry.source);
      existing.originalDates.push(entry.createdAt);
    } else
      entries.set(key, {
        tenantId: entry.tenantId,
        userId: entry.userId,
        taskId: entry.taskId,
        sources: [entry.source],
        originalDates: [entry.createdAt],
      });
  }
  const result = {
    date: expectedDate,
    selected: selections.length,
    uniqueSelections: entries.size,
    duplicateSelections: selections.length - entries.size,
    sources: {
      myDesk: desk.length,
      myFocusTasks: focus.filter((entry) => entry.kind === 'task').length,
    },
    review: {
      focusedProjects: focus.filter((entry) => entry.kind === 'project').length,
      unassignedTasks: 0,
    },
    eligible: 0,
    existing: 0,
    created: 0,
    skipped: 0,
  };
  for (const entry of entries.values()) {
    const person = await UserModel.findOne({
      _id: entry.userId,
      tenantId: entry.tenantId,
      status: 'active',
      deletedAt: null,
    });
    if (
      !person ||
      person.mustChangePassword ||
      person.role === 'client_contact' ||
      !permissionsFor(person).has('task.read.own') ||
      !(await moduleAvailable('tasks', String(entry.tenantId)))
    ) {
      result.skipped++;
      continue;
    }
    await runWithContext(
      {
        tenantId: entry.tenantId,
        userId: entry.userId,
        isPlatformAdmin: person.role === 'platform_admin',
      },
      async () => {
        const task = await getTask(String(entry.taskId));
        if (
          !task ||
          task.isClosed ||
          task.mySubtaskDoneByIds?.some((id) => String(id) === String(entry.userId))
        ) {
          result.skipped++;
          return;
        }
        if (!taskAssigneeIds(task).includes(String(entry.userId))) {
          result.skipped++;
          result.review.unassignedTasks++;
          return;
        }
        const filter = {
          tenantId: entry.tenantId,
          userId: entry.userId,
          taskId: entry.taskId,
          workDate: expectedDate,
        };
        result.eligible++;
        if (await DailyCommitmentModel.exists(filter)) {
          result.existing++;
          return;
        }
        if (!apply) return;
        if (expectedDate !== officeDate())
          throw new Error('Office date changed; stop and review adoption.');
        const written = await DailyCommitmentModel.updateOne(
          filter,
          {
            $setOnInsert: {
              addedById: entry.userId,
              history: [
                {
                  action: `carried over existing ${[...new Set(entry.sources)].join(' and ')} selection`,
                  actorId: entry.userId,
                  at: new Date(),
                  detail: `Original selections recorded ${entry.originalDates.map((date) => date.toISOString()).join(', ')}; ownership and deadline unchanged.`,
                },
              ],
            },
          },
          { upsert: true },
        );
        result.created += written.upsertedCount;
      },
    );
  }
  return result;
}
if (process.argv[1]?.endsWith('/migrate-daily-commitments.ts')) {
  const expectedDate = process.argv
    .find((arg) => arg.startsWith('--expected-date='))
    ?.split('=')[1];
  if (!expectedDate)
    throw new Error('Supply --expected-date=YYYY-MM-DD. Default is dry run; --apply writes.');
  adoptLegacyDeskSelections(process.argv.includes('--apply'), expectedDate)
    .then((result) => console.log(JSON.stringify(result)))
    .catch(() => {
      console.error('Desk adoption failed. Review private deployment diagnostics.');
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
