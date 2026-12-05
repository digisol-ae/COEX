import { createTestTenants } from '../setup';
import sharp from 'sharp';
import * as taskEmail from '@/modules/core/services/email.service';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { clearDatabase, connectForTests, disconnectFromTests } from '../setup';
import { runWithContext } from '@/lib/tenant-context';
import { TenantModel } from '@coex/shared/core/models/tenant.model';
import { UserModel } from '@coex/shared/core/models/user.model';
import {
  archiveSpace,
  createSpace,
  listArchivedSpaces,
  personalSpaceForCurrentUser,
  listSpaces,
  restoreSpace,
} from '@/modules/tasks/services/space.service';
import { listFolders } from '@/modules/tasks/services/folder.service';
import { startTimer, stopTimer } from '@/modules/time/services/time.service';
import { createFolder, updateFolder } from '@/modules/tasks/services/folder.service';
import {
  addDocumentLink,
  archiveTask,
  addSubtask,
  setSubtaskAssignee,
  setMySubtaskDone,
  toggleSubtask,
  createTask,
  getTask,
  listTasks,
  moveTask,
  moveTaskToPosition,
  patchTask,
  countMyOpenTasks,
  taskOrigin,
  listNewAssignmentsToMe,
  moveTaskToSpace,
  editTaskUpdate,
  deleteTaskUpdate,
  listTaskComments,
  taskUpdateImage,
  addTaskComment,
} from '@/modules/tasks/services/task.service';
import { AuditLogModel } from '@coex/shared/core/models/audit-log.model';
import { TaskModel } from '@coex/shared/tasks/models/task.model';
import { TaskCommentModel } from '@coex/shared/tasks/models/task-comment.model';
import { loadDashboard } from '@/modules/tasks/services/dashboard.service';
import { officeDate, officeInstant, nextOfficeDate } from '@coex/shared/tasks/office-day';

it('filters due today using office midnight boundaries and retains creation timestamps', async () => {
  const spaceId = await aSpace();
  const day = officeDate();
  const start = officeInstant(day, 0, 0, 0);
  const next = officeInstant(nextOfficeDate(day), 0, 0, 0);
  const rows = await TaskModel.create([
    {
      tenantId,
      status: 'To do',
      spaceId,
      number: 'BOUNDARY-1',
      title: 'Before today',
      endAt: new Date(start.getTime() - 1),
      createdById: userId,
    },
    {
      tenantId,
      status: 'To do',
      spaceId,
      number: 'BOUNDARY-2',
      title: 'Midnight',
      endAt: start,
      createdById: userId,
    },
    {
      tenantId,
      status: 'To do',
      spaceId,
      number: 'BOUNDARY-3',
      title: 'Last instant',
      endAt: new Date(next.getTime() - 1),
      createdById: userId,
    },
    {
      tenantId,
      status: 'To do',
      spaceId,
      number: 'BOUNDARY-4',
      title: 'Tomorrow',
      endAt: next,
      createdById: userId,
    },
  ]);
  const found = await runWithContext(context, () => listTasks({ dueTodayOnly: true }));
  expect(found.map((task) => task.title).sort()).toEqual(['Last instant', 'Midnight']);
  expect(found.find((task) => task.title === 'Midnight')!.createdAt).toEqual(rows[1].createdAt);
});

it('filters creation dates inclusively in office time and sorts newest first independently of deadline/order', async () => {
  const spaceId = await aSpace();
  const start = officeInstant('2026-11-15', 0, 0, 0);
  const next = officeInstant('2026-11-16', 0, 0, 0);
  await TaskModel.create([
    {
      tenantId,
      status: 'To do',
      spaceId,
      number: 'CREATED-1',
      title: 'Earlier',
      createdAt: new Date(start.getTime() - 1),
      createdById: userId,
    },
    {
      tenantId,
      status: 'To do',
      spaceId,
      number: 'CREATED-2',
      title: 'First',
      createdAt: start,
      sortOrder: -100,
      createdById: userId,
    },
    {
      tenantId,
      status: 'To do',
      spaceId,
      number: 'CREATED-3',
      title: 'Newest',
      createdAt: new Date(next.getTime() - 1),
      sortOrder: 100,
      createdById: userId,
    },
    {
      tenantId,
      status: 'To do',
      spaceId,
      number: 'CREATED-4',
      title: 'Following day',
      createdAt: next,
      createdById: userId,
    },
  ]);
  const found = await runWithContext(context, () =>
    listTasks({ createdFrom: '2026-11-15', createdTo: '2026-11-15', sortBy: 'createdDesc' }),
  );
  expect(found.map((task) => task.title)).toEqual(['Newest', 'First']);
  await expect(
    runWithContext(context, () =>
      listTasks({ createdFrom: '2026-11-16', createdTo: '2026-11-15' }),
    ),
  ).rejects.toThrow(/From/);
  await expect(
    runWithContext(context, () => listTasks({ createdFrom: '2026-99-99' })),
  ).rejects.toThrow(/valid creation dates/);
});

const tenantId = new Types.ObjectId();
const otherTenantId = new Types.ObjectId();
const userId = new Types.ObjectId();
const strangerId = new Types.ObjectId();
const adminId = new Types.ObjectId();

const context = { tenantId, userId, isPlatformAdmin: false };
const otherContext = {
  tenantId: otherTenantId,
  userId: new Types.ObjectId(),
  isPlatformAdmin: false,
};

async function aSpace(scope = context): Promise<string> {
  return runWithContext(scope, () => createSpace({ name: 'Implementation' }));
}

beforeAll(async () => {
  await connectForTests('tasks');
});

afterAll(async () => {
  await disconnectFromTests();
});

beforeEach(async () => {
  await clearDatabase();
  await createTestTenants(otherTenantId);

  await TenantModel.create({
    _id: tenantId,
    name: 'DigiSol',
    slug: 'digisol',
    numbering: { taskPrefix: 'DGS-T', ticketPrefix: 'DGS-S' },
  });

  // Three people, because folder visibility depends on who is asking: the member, someone who is
  // not, and an administrator who sees everything.
  await UserModel.create([
    {
      _id: userId,
      tenantId,
      name: 'Syed Ali',
      email: 'ali@example.com',
      role: 'manager',
      passwordHash: 'x',
      status: 'active',
    },
    {
      _id: strangerId,
      tenantId,
      name: 'Fatima Noor',
      email: 'fatima@example.com',
      role: 'agent',
      passwordHash: 'x',
      status: 'active',
    },
    {
      _id: adminId,
      tenantId,
      name: 'Admin',
      email: 'admin@example.com',
      role: 'tenant_admin',
      passwordHash: 'x',
      status: 'active',
    },
  ]);
});

describe('tasks', () => {
  it('numbers tasks in sequence using the tenant prefix, without reuse', async () => {
    const spaceId = await aSpace();

    const firstId = await runWithContext(context, () =>
      createTask({ spaceId, title: 'First task' }),
    );
    const secondId = await runWithContext(context, () =>
      createTask({ spaceId, title: 'Second task' }),
    );

    const first = await runWithContext(context, () => getTask(firstId));
    const second = await runWithContext(context, () => getTask(secondId));

    expect(first?.number).toBe('DGS-T-1');
    expect(second?.number).toBe('DGS-T-2');
  });

  it('never hands the same number to two tasks created at the same moment', async () => {
    const spaceId = await aSpace();

    const ids = await runWithContext(context, () =>
      Promise.all(
        Array.from({ length: 5 }, (_, index) =>
          createTask({ spaceId, title: `Task ${index + 1}` }),
        ),
      ),
    );

    const numbers = await runWithContext(context, async () =>
      Promise.all(ids.map(async (id) => (await getTask(id))?.number)),
    );

    expect(new Set(numbers).size).toBe(5);
    expect([...numbers].sort()).toEqual(
      ['DGS-T-1', 'DGS-T-2', 'DGS-T-3', 'DGS-T-4', 'DGS-T-5'].sort(),
    );
  });

  it('opens a task in the first column and closes it in the closed column', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () => createTask({ spaceId, title: 'A task' }));

    const opened = await runWithContext(context, () => getTask(id));
    expect(opened?.status).toBe('To do');
    expect(opened?.isClosed).toBe(false);

    await runWithContext(context, () => moveTask(id, 'Done'));

    const closed = await runWithContext(context, () => getTask(id));
    expect(closed?.isClosed).toBe(true);
    expect(closed?.closedAt).not.toBeNull();
  });

  it('refuses a column the project does not have', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () => createTask({ spaceId, title: 'A task' }));

    await expect(runWithContext(context, () => moveTask(id, 'Invented'))).rejects.toThrow(
      /does not exist/,
    );
  });

  it('keeps tasks inside their tenant', async () => {
    const spaceId = await aSpace();
    await runWithContext(context, () => createTask({ spaceId, title: 'Ours' }));

    const otherSpaceId = await aSpace(otherContext);
    await runWithContext(otherContext, () =>
      createTask({ spaceId: otherSpaceId, title: 'Theirs' }),
    );

    const ours = await runWithContext(context, () => listTasks());
    const theirs = await runWithContext(otherContext, () => listTasks());

    expect(ours.map((task) => task.title)).toEqual(['Ours']);
    expect(theirs.map((task) => task.title)).toEqual(['Theirs']);
  });

  it('counts subtasks and documents on the summary', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () => createTask({ spaceId, title: 'A task' }));

    await runWithContext(context, async () => {
      await addSubtask(id, 'Prepare the environment');
      await addSubtask(id, 'Run the import');
      await addDocumentLink(id, 'https://digisol.sharepoint.com/sites/ops/plan.docx');
    });

    const [summary] = await runWithContext(context, () => listTasks());

    expect(summary.subtaskCount).toBe(2);
    expect(summary.subtasksDone).toBe(0);
    expect(summary.documentCount).toBe(1);
  });
});

describe('estimated time and the planned window', () => {
  it('keeps the estimate as typed and does not derive hours from the number of days', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () =>
      createTask({
        spaceId,
        title: 'Scheduled',
        startAt: '2026-09-21T09:00:00',
        endAt: '2026-09-23T18:00:00',
        estimateMinutes: 120,
      }),
    );

    const task = await runWithContext(context, () => getTask(id));

    expect(task?.estimateMinutes).toBe(120);
    expect(task?.plannedMinutes ?? null).toBeNull();
  });

  it('stores a typed start and end as office time, so 9:00 stays 9:00 for everyone', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () =>
      createTask({
        spaceId,
        title: 'Office time',
        startAt: '2026-09-21T09:00',
        endAt: '2026-09-21T10:00',
      }),
    );

    const task = await runWithContext(context, () => getTask(id));

    // Asia/Dubai is four hours ahead of UTC.
    expect(task?.startAt?.toISOString()).toBe('2026-09-21T05:00:00.000Z');
    expect(task?.endAt?.toISOString()).toBe('2026-09-21T06:00:00.000Z');
  });
});

describe('board ordering', () => {
  it('places a dragged task between its new neighbours', async () => {
    const spaceId = await aSpace();

    const ids = await runWithContext(context, async () => [
      await createTask({ spaceId, title: 'First' }),
      await createTask({ spaceId, title: 'Second' }),
      await createTask({ spaceId, title: 'Third' }),
    ]);

    // Drag the third card to the top of the same column.
    await runWithContext(context, () => moveTaskToPosition(ids[2], 'To do', null, ids[0]));

    const order = await runWithContext(context, () => listTasks({ spaceId }));

    expect(order.map((task) => task.title)).toEqual(['Third', 'First', 'Second']);
  });

  it('changes the column when a task is dragged into another one', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () => createTask({ spaceId, title: 'Moving' }));

    await runWithContext(context, () => moveTaskToPosition(id, 'In progress', null, null));

    const task = await runWithContext(context, () => getTask(id));

    expect(task?.status).toBe('In progress');
  });
});

describe('dashboard counts', () => {
  it('counts open, overdue and unassigned work', async () => {
    const spaceId = await aSpace();

    await runWithContext(context, async () => {
      await createTask({
        spaceId,
        title: 'Overdue and unassigned',
        startAt: '2026-01-01T09:00:00',
        endAt: '2026-01-02T17:00:00',
      });
      await createTask({ spaceId, title: 'Assigned', assigneeIds: [String(userId)] });
      const done = await createTask({ spaceId, title: 'Finished' });
      await moveTask(done, 'Done');
    });

    const data = await runWithContext(context, () => loadDashboard({}));

    expect(data.tiles.open).toBe(2);
    expect(data.tiles.overdue).toBe(1);
    expect(data.tiles.unassigned).toBe(1);
  });

  it('keeps project and person drilldown counts aligned with open task filters, including delegated subtasks', async () => {
    const spaceId = await aSpace();
    await runWithContext(context, async () => {
      const direct = await createTask({ spaceId, title: 'Direct', assigneeIds: [String(userId)] });
      const delegated = await createTask({ spaceId, title: 'Delegated' });
      const closed = await createTask({ spaceId, title: 'Closed', assigneeIds: [String(userId)] });
      await moveTask(closed, 'Done');
      // A person may be assigned the task and multiple subtasks without counting it twice.
      for (const id of [direct, delegated]) {
        await TaskModel.updateOne(
          { _id: id },
          {
            $set: {
              subtasks: [
                { title: 'Review', done: false, assigneeId: userId },
                { title: 'Check', done: false, assigneeId: userId },
              ],
            },
          },
        );
      }
      const data = await loadDashboard({});
      const projectTasks = await listTasks({ spaceIds: [spaceId] });
      const personTasks = await listTasks({ assigneeIds: [String(userId)] });
      expect(data.bySpace.find((row) => row.id === spaceId)?.count).toBe(projectTasks.length);
      expect(data.byAssignee.find((row) => row.id === String(userId))?.count).toBe(
        personTasks.length,
      );
      expect(personTasks.map((row) => row.id).sort()).toEqual([direct, delegated].sort());
    });
  });

  it('shows an agent only their own work', async () => {
    const spaceId = await aSpace();

    await runWithContext(context, async () => {
      await createTask({ spaceId, title: 'Mine', assigneeIds: [String(userId)] });
      await createTask({ spaceId, title: 'Someone else' });
    });

    const data = await runWithContext(context, () =>
      loadDashboard({ onlyAssigneeId: String(userId) }),
    );

    expect(data.tiles.open).toBe(1);
  });
});

describe('editing one task field from a row', () => {
  it('changes only the field it is given', async () => {
    const spaceId = await aSpace();
    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Discovery' }),
    );

    const id = await runWithContext(context, () =>
      createTask({
        spaceId,
        title: 'Write the migration',
        priority: 'low',
        assigneeIds: [String(userId)],
        folderId,
        estimateMinutes: 120,
      }),
    );

    await runWithContext(context, () => patchTask(id, { priority: 'urgent' }));

    const task = await runWithContext(context, () => getTask(id));

    expect(task?.priority).toBe('urgent');
    expect(task?.title).toBe('Write the migration');
    expect(String(task?.folderId)).toBe(folderId);
    expect(task?.estimateMinutes).toBe(120);
    expect(task?.assigneeIds.map(String)).toEqual([String(userId)]);
  });

  it('moves only the end and leaves the start and the estimate alone', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () =>
      createTask({
        spaceId,
        title: 'Plan the week',
        startAt: '2026-01-05T09:00:00',
        endAt: '2026-01-05T17:00:00',
        estimateMinutes: 90,
      }),
    );

    const before = await runWithContext(context, () => getTask(id));

    await runWithContext(context, () => patchTask(id, { endAt: '2026-01-06T17:00:00' }));

    const after = await runWithContext(context, () => getTask(id));

    expect(after?.startAt?.toISOString()).toBe(before?.startAt?.toISOString());
    expect(after?.endAt?.getTime()).toBeGreaterThan(before?.endAt?.getTime() ?? 0);
    expect(after?.estimateMinutes).toBe(90);
  });

  it('refuses an end that lands before the start already on the task', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () =>
      createTask({
        spaceId,
        title: 'Backwards',
        startAt: '2026-01-05T09:00:00',
        endAt: '2026-01-07T17:00:00',
      }),
    );

    await expect(
      runWithContext(context, () => patchTask(id, { endAt: '2026-01-04T17:00:00' })),
    ).rejects.toThrow();
  });

  it('clears both dates when both are sent empty', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () =>
      createTask({
        spaceId,
        title: 'Unschedule me',
        startAt: '2026-01-05T09:00:00',
        endAt: '2026-01-07T17:00:00',
      }),
    );

    await runWithContext(context, () => patchTask(id, { startAt: null, endAt: null }));

    const task = await runWithContext(context, () => getTask(id));

    expect(task?.startAt).toBeNull();
    expect(task?.endAt).toBeNull();
  });

  it('reports subtasks in the list so a row can open without another query', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () => createTask({ spaceId, title: 'Has steps' }));

    await runWithContext(context, async () => {
      await addSubtask(id, 'First step');
      await addSubtask(id, 'Second step');
    });

    const [summary] = await runWithContext(context, () => listTasks({ spaceId }));

    expect(summary.subtasks.map((subtask) => subtask.title)).toEqual(['First step', 'Second step']);
    expect(summary.subtasks.every((subtask) => subtask.id.length > 0)).toBe(true);
    expect(summary.assigneeIds).toEqual([]);
  });
});

describe('adding a task straight into a column', () => {
  it('opens it in the column it was typed under, not the first one', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () =>
      createTask({ spaceId, title: 'Typed under In progress', status: 'In progress' }),
    );

    const task = await runWithContext(context, () => getTask(id));

    expect(task?.status).toBe('In progress');
  });

  it('marks it closed when the column is a closed one, so the counts stay honest', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () =>
      createTask({ spaceId, title: 'Typed under Done', status: 'Done' }),
    );

    const task = await runWithContext(context, () => getTask(id));

    expect(task?.isClosed).toBe(true);
  });

  it('refuses a column the project does not have', async () => {
    const spaceId = await aSpace();

    await expect(
      runWithContext(context, () => createTask({ spaceId, title: 'Nowhere', status: 'Imaginary' })),
    ).rejects.toThrow(/no column/i);
  });
});

describe('the badge on the rail', () => {
  it('counts only my own open work', async () => {
    const spaceId = await aSpace();

    await runWithContext(context, async () => {
      await createTask({ spaceId, title: 'Mine and open', assigneeIds: [String(userId)] });
      await createTask({ spaceId, title: 'Someone else' });

      const closed = await createTask({
        spaceId,
        title: 'Mine and done',
        assigneeIds: [String(userId)],
        status: 'Done',
      });

      expect(closed).toBeTruthy();
    });

    const count = await runWithContext(context, () => countMyOpenTasks(String(userId)));

    expect(count).toBe(1);
  });
});

describe('the Assigned by me filter', () => {
  it('lists the tasks I handed to other people, and not those I kept or others assigned', async () => {
    const spaceId = await aSpace();

    await runWithContext(context, async () => {
      await createTask({ spaceId, title: 'Handed over', assigneeIds: [String(adminId)] });
      await createTask({ spaceId, title: 'Kept for myself', assigneeIds: [String(userId)] });
    });
    await runWithContext({ ...context, userId: adminId }, () =>
      createTask({ spaceId, title: 'Assigned by someone else', assigneeIds: [String(userId)] }),
    );

    const found = await runWithContext(context, () => listTasks({ assignedById: String(userId) }));

    expect(found.map((task) => task.title)).toEqual(['Handed over']);
  });
});

describe('new assignments for browser notifications', () => {
  it('lists tasks others assigned to me since a moment, never ones I assigned myself', async () => {
    const spaceId = await aSpace();
    const before = new Date(Date.now() - 60_000);

    await runWithContext({ ...context, userId: adminId }, () =>
      createTask({ spaceId, title: 'From the admin', assigneeIds: [String(userId)] }),
    );
    await runWithContext(context, () =>
      createTask({ spaceId, title: 'Self assigned', assigneeIds: [String(userId)] }),
    );

    const found = await runWithContext(context, () => listNewAssignmentsToMe(before));
    const none = await runWithContext(context, () =>
      listNewAssignmentsToMe(new Date(Date.now() + 60_000)),
    );

    expect(found.map((task) => task.title)).toEqual(['From the admin']);
    expect(none).toEqual([]);
  });
});

describe('moving a Personal task into a Space', () => {
  it('lands in the first column of the Space, in the chosen folder, and its time follows', async () => {
    const personalId = await runWithContext(context, () => personalSpaceForCurrentUser());
    const spaceId = await aSpace();
    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Rollout' }),
    );

    const id = await runWithContext(context, () =>
      createTask({ spaceId: personalId, title: 'Mine for now', status: 'In progress' }),
    );
    await runWithContext(context, () => moveTaskToSpace(id, { spaceId, folderId }));

    const task = await runWithContext(context, () => getTask(id));
    const space = await runWithContext(context, () => listSpaces());
    const first = space.find((row) => row.id === spaceId)?.statuses[0]?.name;

    expect(String(task?.spaceId)).toBe(spaceId);
    expect(String(task?.folderId)).toBe(String(folderId));
    expect(task?.status).toBe(first);
  });

  it('refuses a task that is already in a Space, and a folder from another Space', async () => {
    const spaceId = await aSpace();
    const otherSpaceId = await aSpace();
    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId: otherSpaceId, name: 'Elsewhere' }),
    );
    const inSpace = await runWithContext(context, () =>
      createTask({ spaceId, title: 'Already shared' }),
    );

    await expect(
      runWithContext(context, () => moveTaskToSpace(inSpace, { spaceId: otherSpaceId })),
    ).rejects.toThrow('Only a task kept in Personal');

    const personalId = await runWithContext(context, () => personalSpaceForCurrentUser());
    const mine = await runWithContext(context, () =>
      createTask({ spaceId: personalId, title: 'Mine' }),
    );
    await expect(
      runWithContext(context, () => moveTaskToSpace(mine, { spaceId, folderId })),
    ).rejects.toThrow('not in the Space you chose');
  });
});

describe('editing and deleting work updates', () => {
  it('lets the author edit, shows it as edited, and keeps others out', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () => createTask({ spaceId, title: 'Talk' }));
    await runWithContext(context, () => addTaskComment(id, 'First draft'));

    const [comment] = await runWithContext(context, () => listTaskComments(id));
    expect(comment.canEdit).toBe(true);

    await runWithContext(context, () => editTaskUpdate(id, comment.id, 'Corrected text'));
    const [after] = await runWithContext(context, () => listTaskComments(id));
    expect(after.body).toBe('Corrected text');
    expect(after.editedAt).toBeTruthy();

    await expect(
      runWithContext({ ...context, userId: adminId }, () =>
        editTaskUpdate(id, comment.id, 'Hijacked'),
      ),
    ).rejects.toThrow('Only the person who wrote');
  });

  it('hides a deleted update but keeps it in the database', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () => createTask({ spaceId, title: 'Talk' }));
    await runWithContext(context, () => addTaskComment(id, 'Remove me'));
    const [comment] = await runWithContext(context, () => listTaskComments(id));

    await runWithContext(context, () => deleteTaskUpdate(id, comment.id));

    expect(await runWithContext(context, () => listTaskComments(id))).toHaveLength(0);
    expect(await TaskCommentModel.countDocuments({ taskId: new Types.ObjectId(id) })).toBe(1);
  });
});

describe('task origin', () => {
  it('does not list a person who put themselves on their own task', async () => {
    const spaceId = await aSpace();

    const id = await runWithContext(context, () =>
      createTask({ spaceId, title: 'Mine', assigneeIds: [String(userId), String(adminId)] }),
    );
    const task = await TaskModel.findById(id);
    const origin = await runWithContext(context, () => taskOrigin(task!));

    // Assigning myself is not news; assigning somebody else still is.
    expect(origin.assignedBy.map((entry) => entry.userId)).toEqual([String(adminId)]);
  });
});

describe('listing one space', () => {
  // Every list used to come back with every visible space's tasks: the visibility filter was
  // merged in under the same spaceId key and replaced the space asked for (John, 1 Oct 2026).
  it('returns only the tasks of the space asked for', async () => {
    const implementation = await aSpace();
    const support = await runWithContext(context, () => createSpace({ name: 'Support' }));

    await runWithContext(context, () =>
      createTask({ spaceId: implementation, title: 'Implementation work' }),
    );
    await runWithContext(context, () => createTask({ spaceId: support, title: 'Support work' }));

    const listed = await runWithContext(context, () => listTasks({ spaceId: support }));

    expect(listed.map((task) => task.title)).toEqual(['Support work']);
  });

  it('shows only my personal tasks on Personal', async () => {
    const project = await aSpace();
    await runWithContext(context, () =>
      createTask({ spaceId: project, title: 'Project work', assigneeIds: [String(userId)] }),
    );

    const personal = await runWithContext(context, () => personalSpaceForCurrentUser());
    await runWithContext(context, () => createTask({ spaceId: personal, title: 'Call the bank' }));

    const listed = await runWithContext(context, () =>
      listTasks({ spaceId: personal, includeClosed: true }),
    );

    expect(listed.map((task) => task.title)).toEqual(['Call the bank']);
  });
});

describe('who created and assigned a task', () => {
  const asAdmin = { tenantId, userId: adminId, isPlatformAdmin: false };

  it('records the creator and who assigned each person, kept through later changes', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () =>
      createTask({ spaceId, title: 'Draft the email', assigneeIds: [String(strangerId)] }),
    );

    // The administrator adds a second person later; the first keeps Syed as their assigner.
    await runWithContext(asAdmin, () =>
      patchTask(id, { assigneeIds: [String(strangerId), String(userId)] }),
    );

    const origin = await runWithContext(context, async () => taskOrigin((await getTask(id))!));
    expect(origin.createdBy?.name).toBe('Syed Ali');
    expect(origin.assignedBy.map((entry) => [entry.userId, entry.byName])).toEqual([
      [String(strangerId), 'Syed Ali'],
      [String(userId), 'Admin'],
    ]);

    // Taken off the task, a person drops out of the record.
    await runWithContext(asAdmin, () => patchTask(id, { assigneeIds: [String(userId)] }));
    const after = await runWithContext(context, async () => taskOrigin((await getTask(id))!));
    expect(after.assignedBy.map((entry) => entry.userId)).toEqual([String(userId)]);
  });

  it('writes assignee changes to the audit log', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () => createTask({ spaceId, title: 'Audit me' }));
    await runWithContext(context, () => patchTask(id, { assigneeIds: [String(strangerId)] }));

    const entry = await AuditLogModel.findOne({ entityId: id, action: 'task.updated' }).lean();
    expect(entry?.after).toMatchObject({ assigneeIds: [String(strangerId)] });
  });

  it('shows no assigner for people assigned before the record existed', async () => {
    const spaceId = await aSpace();
    const id = await runWithContext(context, () =>
      createTask({ spaceId, title: 'Older task', assigneeIds: [String(strangerId)] }),
    );
    await TaskModel.updateOne({ _id: id }, { $set: { assignments: [] } });

    const origin = await runWithContext(context, async () => taskOrigin((await getTask(id))!));
    expect(origin.assignedBy).toEqual([]);
    expect(origin.createdBy?.name).toBe('Syed Ali');
  });
});

describe('folders, and who can see what', () => {
  it('shows an open folder to everyone in the space', async () => {
    const spaceId = await aSpace();

    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Delivery' }),
    );

    await runWithContext(context, () => createTask({ spaceId, folderId, title: 'Visible to all' }));

    const seen = await runWithContext(
      { tenantId, userId: strangerId, isPlatformAdmin: false },
      () => listTasks({ spaceId }),
    );

    expect(seen.map((task) => task.title)).toEqual(['Visible to all']);
  });

  it('hides a private folder from everyone who is not in it', async () => {
    const spaceId = await aSpace();

    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Salary review', memberIds: [String(userId)] }),
    );

    await runWithContext(context, () => createTask({ spaceId, folderId, title: 'Private work' }));
    await runWithContext(context, () => createTask({ spaceId, title: 'Open work' }));

    const stranger = await runWithContext(
      { tenantId, userId: strangerId, isPlatformAdmin: false },
      () => listTasks({ spaceId }),
    );

    expect(stranger.map((task) => task.title)).toEqual(['Open work']);
  });

  it('still shows a private folder to its own members', async () => {
    const spaceId = await aSpace();

    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Salary review', memberIds: [String(strangerId)] }),
    );

    await runWithContext(context, () => createTask({ spaceId, folderId, title: 'Private work' }));

    const member = await runWithContext(
      { tenantId, userId: strangerId, isPlatformAdmin: false },
      () => listTasks({ spaceId }),
    );

    expect(member.map((task) => task.title)).toEqual(['Private work']);
  });

  it('refuses to put work in a private folder on someone outside it', async () => {
    const spaceId = await aSpace();

    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Salary review', memberIds: [String(userId)] }),
    );

    await expect(
      runWithContext(context, () =>
        createTask({
          spaceId,
          folderId,
          title: 'Assigned to an outsider',
          assigneeIds: [String(strangerId)],
        }),
      ),
    ).rejects.toThrow(/private/i);
  });

  it('refuses to close a folder around work its owners could no longer see', async () => {
    const spaceId = await aSpace();

    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Delivery' }),
    );

    await runWithContext(context, () =>
      createTask({
        spaceId,
        folderId,
        title: 'Someone else is doing this',
        assigneeIds: [String(strangerId)],
      }),
    );

    await expect(
      runWithContext(context, () =>
        updateFolder(folderId, { name: 'Delivery', memberIds: [String(userId)] }),
      ),
    ).rejects.toThrow(/assigned to people outside/i);
  });

  it('shows a private folder to a tenant administrator, who has to be able to find things', async () => {
    const spaceId = await aSpace();

    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Salary review', memberIds: [String(userId)] }),
    );

    await runWithContext(context, () => createTask({ spaceId, folderId, title: 'Private work' }));

    const admin = await runWithContext({ tenantId, userId: adminId, isPlatformAdmin: false }, () =>
      listTasks({ spaceId }),
    );

    expect(admin.map((task) => task.title)).toEqual(['Private work']);
  });

  it('leaves the work behind in the space when a folder is archived', async () => {
    const spaceId = await aSpace();

    const folderId = await runWithContext(context, () =>
      createFolder({ spaceId, name: 'Delivery' }),
    );

    await runWithContext(context, () => createTask({ spaceId, folderId, title: 'Still needed' }));

    const { archiveFolder } = await import('@/modules/tasks/services/folder.service');
    await runWithContext(context, () => archiveFolder(folderId));

    const remaining = await runWithContext(context, () => listTasks({ spaceId }));

    expect(remaining.map((task) => task.title)).toEqual(['Still needed']);
    expect(remaining[0].folderId).toBeNull();
  });
});

describe('listing several spaces and several people', () => {
  it('returns tasks of any chosen space and any chosen assignee', async () => {
    const alpha = await aSpace();
    const beta = await runWithContext(context, () => createSpace({ name: 'Beta' }));
    const gamma = await runWithContext(context, () => createSpace({ name: 'Gamma' }));
    await runWithContext(context, () =>
      createTask({ spaceId: alpha, title: 'A', assigneeIds: [String(userId)] }),
    );
    await runWithContext(context, () =>
      createTask({ spaceId: beta, title: 'B', assigneeIds: [String(strangerId)] }),
    );
    await runWithContext(context, () => createTask({ spaceId: gamma, title: 'C' }));

    const twoSpaces = await runWithContext(context, () => listTasks({ spaceIds: [alpha, beta] }));
    expect(twoSpaces.map((task) => task.title).sort()).toEqual(['A', 'B']);

    const twoPeople = await runWithContext(context, () =>
      listTasks({ assigneeIds: [String(userId), String(strangerId)] }),
    );
    expect(twoPeople.map((task) => task.title).sort()).toEqual(['A', 'B']);

    const both = await runWithContext(context, () =>
      listTasks({ spaceIds: [beta, gamma], assigneeIds: [String(strangerId)] }),
    );
    expect(both.map((task) => task.title)).toEqual(['B']);
  });
});

describe('archiving a folder with its tasks', () => {
  it('archives the folder and its tasks, leaves other folders alone, and is audited', async () => {
    const spaceId = await aSpace();
    const doomed = await runWithContext(context, () => createFolder({ spaceId, name: 'Old' }));
    const kept = await runWithContext(context, () => createFolder({ spaceId, name: 'Current' }));
    await runWithContext(context, () => createTask({ spaceId, folderId: doomed, title: 'Gone' }));
    await runWithContext(context, () => createTask({ spaceId, folderId: kept, title: 'Stays' }));

    const { archiveFolder } = await import('@/modules/tasks/services/folder.service');
    const result = await runWithContext(context, () => archiveFolder(doomed, { withTasks: true }));
    expect(result.tasks).toBe(1);

    const remaining = await runWithContext(context, () => listTasks({ spaceId }));
    expect(remaining.map((task) => task.title)).toEqual(['Stays']);

    const folders = await runWithContext(context, () => listFolders(spaceId));
    expect(folders.map((folder) => folder.name)).toEqual(['Current']);
  });

  it('refuses while a timer runs on one of its tasks', async () => {
    const spaceId = await aSpace();
    const folderId = await runWithContext(context, () => createFolder({ spaceId, name: 'Busy' }));
    const taskId = await runWithContext(context, () =>
      createTask({ spaceId, folderId, title: 'Being timed' }),
    );
    await runWithContext(context, () => startTimer(taskId));

    const { archiveFolder } = await import('@/modules/tasks/services/folder.service');
    await expect(
      runWithContext(context, () => archiveFolder(folderId, { withTasks: true })),
    ).rejects.toThrow(/timer running/);
  });
});

describe('archiving a space', () => {
  it('takes its folders and tasks with it, and restore brings back exactly those', async () => {
    const spaceId = await runWithContext(context, () => createSpace({ name: 'Old project' }));
    await runWithContext(context, () => createFolder({ spaceId, name: 'Phase 1' }));
    const kept = await runWithContext(context, () => createTask({ spaceId, title: 'Keep' }));
    const earlier = await runWithContext(context, () =>
      createTask({ spaceId, title: 'Already archived' }),
    );
    await runWithContext(context, () => archiveTask(earlier));

    const archived = await runWithContext(context, () => archiveSpace(spaceId));
    expect(archived).toEqual({ tasks: 1, folders: 1 });

    const afterArchive = await runWithContext(context, async () => ({
      spaces: (await listSpaces()).map((space) => space.id),
      tasks: (await listTasks({})).map((task) => task.id),
      folders: (await listFolders(spaceId)).length,
      archivedList: (await listArchivedSpaces()).map((space) => space.name),
    }));
    expect(afterArchive.spaces).not.toContain(spaceId);
    expect(afterArchive.tasks).not.toContain(kept);
    expect(afterArchive.folders).toBe(0);
    expect(afterArchive.archivedList).toEqual(['Old project']);

    await runWithContext(context, () => restoreSpace(spaceId));
    const tasks = (await runWithContext(context, () => listTasks({}))).map((task) => task.id);
    expect(tasks).toContain(kept);
    // Archived on its own before the space was, so it stays archived.
    expect(tasks).not.toContain(earlier);
    expect(await runWithContext(context, () => listFolders(spaceId))).toHaveLength(1);
  });

  it('refuses while someone has a timer running in it', async () => {
    const spaceId = await runWithContext(context, () => createSpace({ name: 'Busy' }));
    const taskId = await runWithContext(context, () => createTask({ spaceId, title: 'Work' }));
    await runWithContext(context, () => startTimer(taskId));
    await expect(runWithContext(context, () => archiveSpace(spaceId))).rejects.toThrow(/timer/i);
    await runWithContext(context, () => stopTimer());
    await expect(runWithContext(context, () => archiveSpace(spaceId))).resolves.toEqual({
      tasks: 1,
      folders: 0,
    });
  });
});

it('keeps task creator fixed when reassigning or attempting to change the stored creator', async () => {
  await runWithContext(context, async () => {
    const spaceId = await createSpace({ name: 'Creator test' });
    const id = await createTask({ spaceId, title: 'Creator fixed', assigneeIds: [String(userId)] });
    await patchTask(id, { assigneeIds: [String(strangerId)] });
    await TaskModel.updateOne({ _id: id, tenantId }, { $set: { createdById: strangerId } });
    const task = await getTask(id);
    expect(String(task?.createdById)).toBe(String(userId));
    expect(task?.assigneeIds.map(String)).toEqual([String(strangerId)]);
  });
});

it('counts exactly the visible open assigned task list for the Tasks badge', async () => {
  const spaceId = await aSpace();
  await runWithContext(context, async () => {
    await createTask({ spaceId, title: 'Visible', assigneeIds: [String(userId)] });
    const folderId = await createFolder({ spaceId, name: 'Private', memberIds: [String(userId)] });
    const privateTaskId = await createTask({
      spaceId,
      folderId,
      title: 'Private',
      assigneeIds: [String(userId)],
    });
    // Simulate an older inconsistent assignment after membership changed; it must not leak in the badge.
    const { FolderModel } = await import('@coex/shared/tasks/models/folder.model');
    await FolderModel.updateOne({ _id: folderId, tenantId }, { $set: { memberIds: [strangerId] } });
    expect(privateTaskId).toBeTruthy();
    expect(await countMyOpenTasks(String(userId))).toBe(
      (await listTasks({ assigneeId: String(userId) })).length,
    );
    expect(await countMyOpenTasks(String(userId))).toBe(1);
  });
});

it('alerts only the new subtask assignee after a changed assignment', async () => {
  const alert = vi.spyOn(taskEmail, 'alertStaff').mockResolvedValue(undefined);
  try {
    await runWithContext(context, async () => {
      const spaceId = await aSpace();
      const taskId = await createTask({
        title: 'Subtask notification QA',
        spaceId,
        assigneeIds: [String(userId), String(strangerId)],
      });
      await addSubtask(taskId, 'Review the result');
      const task = await getTask(taskId);
      const subtaskId = String(task!.subtasks[0]._id);
      alert.mockClear();
      await setSubtaskAssignee(taskId, subtaskId, String(strangerId));
      expect(alert).toHaveBeenCalledTimes(1);
      expect(alert).toHaveBeenCalledWith(
        'task_assigned',
        String(strangerId),
        expect.stringContaining('Subtask assigned to you: Review the result'),
        expect.arrayContaining([
          'Subtask: Review the result',
          expect.stringContaining(`/tasks/${taskId}`),
        ]),
        { evenIfSelf: true, sourceModule: 'tasks' },
      );
      expect(String((await getTask(taskId))!.subtasks[0].assigneeId)).toBe(String(strangerId));
      await setSubtaskAssignee(taskId, subtaskId, String(strangerId));
      await setSubtaskAssignee(taskId, subtaskId, null);
      expect(alert).toHaveBeenCalledTimes(1);
      await setSubtaskAssignee(taskId, subtaskId, String(adminId));
      expect(alert).toHaveBeenCalledTimes(2);
      await expect(
        setSubtaskAssignee(taskId, subtaskId, String(new Types.ObjectId())),
      ).rejects.toThrow();
      expect(alert).toHaveBeenCalledTimes(2);
    });
  } finally {
    alert.mockRestore();
  }
});

it('keeps My subtask done personal, reversible and reactivates reopened or newly assigned work', async () => {
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const taskId = await createTask({
      title: 'Personal completion QA',
      spaceId,
      assigneeIds: [String(userId), String(strangerId)],
    });
    await addSubtask(taskId, 'My piece');
    await addSubtask(taskId, 'Other piece');
    const task = (await getTask(taskId))!;
    const own = String(task.subtasks[0]._id);
    const other = String(task.subtasks[1]._id);
    await setSubtaskAssignee(taskId, own, String(userId));
    await setSubtaskAssignee(taskId, other, String(strangerId));
    await expect(setMySubtaskDone(taskId, true)).rejects.toThrow(
      'Complete your assigned subtasks first',
    );
    await toggleSubtask(taskId, own, true);
    await setMySubtaskDone(taskId, true);
    expect((await listTasks({ assigneeId: String(userId) })).map((t) => t.id)).not.toContain(
      taskId,
    );
    expect(
      (await listTasks({ assigneeId: String(userId), personalWork: 'done' })).map((t) => t.id),
    ).toContain(taskId);
    expect(
      (await listTasks({ assigneeId: String(userId), personalWork: 'all' })).map((t) => t.id),
    ).toContain(taskId);
    expect((await getTask(taskId))!.isClosed).toBe(false);
    await runWithContext({ ...context, userId: strangerId }, async () => {
      expect((await listTasks({ assigneeId: String(strangerId) })).map((t) => t.id)).toContain(
        taskId,
      );
    });
    await runWithContext({ ...context, userId: adminId }, async () => {
      await expect(setMySubtaskDone(taskId, true)).rejects.toThrow('Only an assignee');
    });
    await setMySubtaskDone(taskId, false);
    expect((await listTasks({ assigneeId: String(userId) })).map((t) => t.id)).toContain(taskId);
    await setMySubtaskDone(taskId, true);
    await toggleSubtask(taskId, own, false);
    expect((await listTasks({ assigneeId: String(userId) })).map((t) => t.id)).toContain(taskId);
    await toggleSubtask(taskId, own, true);
    await setMySubtaskDone(taskId, true);
    await setSubtaskAssignee(taskId, other, String(userId));
    expect((await listTasks({ assigneeId: String(userId) })).map((t) => t.id)).toContain(taskId);
  });
});

it('updates legacy subtasks when personal completion state is missing', async () => {
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const id = await createTask({
      title: 'Legacy subtask QA',
      spaceId,
      assigneeIds: [String(userId)],
    });
    await addSubtask(id, 'Legacy step');
    const task = (await getTask(id))!;
    const subtaskId = String(task.subtasks[0]._id);
    await setSubtaskAssignee(id, subtaskId, String(userId));
    await toggleSubtask(id, subtaskId, true);
    const legacy = (await getTask(id))!;
    legacy.mySubtaskDoneByIds = undefined as unknown as typeof legacy.mySubtaskDoneByIds;
    const find = vi.spyOn(TaskModel, 'findOne').mockResolvedValueOnce(legacy);
    try {
      await expect(toggleSubtask(id, subtaskId, false)).resolves.toBeUndefined();
    } finally {
      find.mockRestore();
    }
    expect((await getTask(id))!.subtasks[0].done).toBe(false);
    const legacyAssignment = (await getTask(id))!;
    legacyAssignment.subtasks[0].assigneeId = null;
    legacyAssignment.mySubtaskDoneByIds =
      undefined as unknown as typeof legacyAssignment.mySubtaskDoneByIds;
    const assignFind = vi.spyOn(TaskModel, 'findOne').mockResolvedValueOnce(legacyAssignment);
    try {
      await expect(setSubtaskAssignee(id, subtaskId, String(userId))).resolves.toBeUndefined();
    } finally {
      assignFind.mockRestore();
    }
  });
});

it('stores pasted task images privately and keeps linked ticket images internal', async () => {
  const { TicketMessageModel } = await import('@coex/shared/tickets/models/ticket-message.model');
  const png = await sharp({ create: { width: 4, height: 4, channels: 4, background: '#ff0000' } })
    .png()
    .toBuffer();
  const image = { fileName: 'pasted.png', contentType: 'image/png', body: png };
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const id = await createTask({
      title: 'Image update QA',
      spaceId,
      assigneeIds: [String(userId)],
    });
    await addTaskComment(id, '', [], [image]);
    const comments = await listTaskComments(id);
    expect(comments[0].body).toBe('Image update');
    expect(comments[0].attachments).toHaveLength(1);
    const attachmentId = comments[0].attachments[0].id;
    expect((await taskUpdateImage(id, attachmentId))!.body).toEqual(png);
    const foreignTask = await createTask({ title: 'Other task', spaceId });
    expect(await taskUpdateImage(foreignTask, attachmentId)).toBeNull();
    await runWithContext(otherContext, async () => {
      expect(await taskUpdateImage(id, attachmentId)).toBeNull();
    });
    await expect(
      addTaskComment(id, '', [], [{ ...image, body: Buffer.from('not an image') }]),
    ).rejects.toThrow('could not be read');
    await expect(
      addTaskComment(id, '', [], [{ ...image, contentType: 'image/svg+xml' }]),
    ).rejects.toThrow('PNG, JPEG or WebP');
    const sourceTicketId = new Types.ObjectId();
    await TaskModel.updateOne({ _id: id }, { $set: { sourceTicketId } });
    await addTaskComment(id, 'Private screenshot', [], [image]);
    const note = await TicketMessageModel.findOne({ ticketId: sourceTicketId });
    expect(note!.visibility).toBe('internal');
    expect(note!.attachments).toHaveLength(1);
    expect((await listTaskComments(id))[0].attachments).toHaveLength(1);
    expect((await taskUpdateImage(id, String(note!.attachments[0]._id)))!.body).toEqual(png);
  });
});

it('delegates a subtask beyond parent owners and includes it in the delegate’s personal work', async () => {
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const taskId = await createTask({
      spaceId,
      title: 'Delegated work',
      assigneeIds: [String(userId)],
    });
    await addSubtask(taskId, 'Independent contribution');
    const subtaskId = String((await getTask(taskId))!.subtasks[0]._id);
    await setSubtaskAssignee(taskId, subtaskId, String(strangerId));
    expect((await getTask(taskId))!.assigneeIds.map(String)).toEqual([String(userId)]);
    await runWithContext({ ...context, userId: strangerId }, async () => {
      expect((await listTasks({ assigneeId: String(strangerId) })).map((row) => row.id)).toContain(
        taskId,
      );
      expect(await countMyOpenTasks(String(strangerId))).toBe(1);
      expect((await loadDashboard({ onlyAssigneeId: String(strangerId) })).tiles.open).toBe(1);
      await expect(setMySubtaskDone(taskId, true)).rejects.toThrow(
        'Complete your assigned subtasks first',
      );
    });
    await toggleSubtask(taskId, subtaskId, true);
    await runWithContext({ ...context, userId: strangerId }, async () => {
      await setMySubtaskDone(taskId, true);
      expect(
        (await listTasks({ assigneeId: String(strangerId) })).map((row) => row.id),
      ).not.toContain(taskId);
    });
    expect((await getTask(taskId))!.isClosed).toBe(false);
  });
});

it('keeps delegated subtask owners inside private boundaries when assigning or moving work', async () => {
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const folderId = await createFolder({ spaceId, name: 'Private', memberIds: [String(userId)] });
    const taskId = await createTask({
      spaceId,
      title: 'Delegated work',
      assigneeIds: [String(userId)],
    });
    await addSubtask(taskId, 'Contribution');
    const subtaskId = String((await getTask(taskId))!.subtasks[0]._id);
    await setSubtaskAssignee(taskId, subtaskId, String(strangerId));
    await expect(patchTask(taskId, { folderId })).rejects.toThrow('folder is private');
    const privateTask = await createTask({
      spaceId,
      folderId,
      title: 'Private work',
      assigneeIds: [String(userId)],
    });
    await addSubtask(privateTask, 'Private contribution');
    const privateSubtask = String((await getTask(privateTask))!.subtasks[0]._id);
    await expect(
      setSubtaskAssignee(privateTask, privateSubtask, String(strangerId)),
    ).rejects.toThrow('private Space or Folder');
    await runWithContext({ ...context, userId: strangerId }, async () => {
      await expect(setSubtaskAssignee(privateTask, privateSubtask, String(userId))).rejects.toThrow(
        'Task not found',
      );
    });
  });
});

it('refuses narrowing a Space or Folder around a delegated subtask owner', async () => {
  const { updateSpace } = await import('@/modules/tasks/services/space.service');
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const folderId = await createFolder({ spaceId, name: 'Shared folder' });
    const taskId = await createTask({
      spaceId,
      folderId,
      title: 'Delegated work',
      assigneeIds: [String(userId)],
    });
    await addSubtask(taskId, 'Contribution');
    await setSubtaskAssignee(
      taskId,
      String((await getTask(taskId))!.subtasks[0]._id),
      String(strangerId),
    );
    await expect(
      updateFolder(folderId, { name: 'Private folder', memberIds: [String(userId)] }),
    ).rejects.toThrow('outside this list');
    await expect(
      updateSpace(spaceId, { name: 'Private space', memberIds: [String(userId)] }),
    ).rejects.toThrow('outside this private Space');
  });
});

it('validates initial subtask staff and privacy before creating the parent', async () => {
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const folderId = await createFolder({ spaceId, name: 'Private', memberIds: [String(userId)] });
    await expect(
      createTask({
        spaceId,
        folderId,
        title: 'Must not be created',
        subtasks: [{ title: 'Outside', assigneeId: String(strangerId) }],
      }),
    ).rejects.toThrow('folder is private');
    expect((await listTasks({ spaceId })).length).toBe(0);
    const id = await createTask({
      spaceId,
      title: 'Delegated initially',
      assigneeIds: [String(userId)],
      subtasks: [{ title: 'Contribution', assigneeId: String(strangerId) }],
    });
    expect(String((await getTask(id))!.subtasks[0].assigneeId)).toBe(String(strangerId));
  });
});

it('restores an archived folder and only the tasks captured by that archive', async () => {
  const { archiveFolder } = await import('@/modules/tasks/services/folder.service');
  const { restoreFolder, listArchivedFolders } =
    await import('@/modules/tasks/services/folder-archive.service');
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const folderId = await createFolder({ spaceId, name: 'Recoverable' });
    const kept = await createTask({ spaceId, folderId, title: 'Retained with folder' });
    const separate = await createTask({ spaceId, folderId, title: 'Individually archived' });
    await archiveTask(separate);
    await archiveFolder(folderId, { withTasks: true });
    expect((await listArchivedFolders(spaceId))[0]).toMatchObject({
      id: folderId,
      taskCount: 1,
      legacyArchive: false,
    });
    expect(await restoreFolder(folderId)).toEqual({ tasks: 1 });
    expect(await getTask(kept)).not.toBeNull();
    expect(await getTask(separate)).toBeNull();
    expect(await listArchivedFolders(spaceId)).toEqual([]);
    await expect(restoreFolder(folderId)).rejects.toThrow('no longer archived');
  });
});

it('does not list or restore another tenant or private folder', async () => {
  const { archiveFolder } = await import('@/modules/tasks/services/folder.service');
  const { restoreFolder, listArchivedFolders } =
    await import('@/modules/tasks/services/folder-archive.service');
  const spaceId = await aSpace();
  const folderId = await runWithContext(context, async () => {
    const id = await createFolder({
      spaceId,
      name: 'Private archive',
      memberIds: [String(userId)],
    });
    await archiveFolder(id, { withTasks: true });
    return id;
  });
  await runWithContext({ ...context, userId: strangerId }, async () => {
    expect(await listArchivedFolders(spaceId)).toEqual([]);
    await expect(restoreFolder(folderId)).rejects.toThrow('Folder not found');
  });
  await runWithContext(otherContext, async () => {
    expect(await listArchivedFolders(spaceId)).toEqual([]);
    await expect(restoreFolder(folderId)).rejects.toThrow('Folder not found');
  });
});

it('rolls back a folder restoration if its audit cannot be recorded', async () => {
  const { archiveFolder } = await import('@/modules/tasks/services/folder.service');
  const { restoreFolder, listArchivedFolders } =
    await import('@/modules/tasks/services/folder-archive.service');
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const folderId = await createFolder({ spaceId, name: 'Atomic restore' });
    const taskId = await createTask({ spaceId, folderId, title: 'Retained work' });
    await archiveFolder(folderId, { withTasks: true });
    const audit = vi
      .spyOn(AuditLogModel, 'create')
      .mockRejectedValueOnce(new Error('Audit unavailable'));
    try {
      await expect(restoreFolder(folderId)).rejects.toThrow('Audit unavailable');
    } finally {
      audit.mockRestore();
    }
    expect(await getTask(taskId)).toBeNull();
    expect((await listArchivedFolders(spaceId)).map((folder) => folder.id)).toContain(folderId);
  });
});

it('restores legacy folders conservatively without reviving unproven historical task deletions', async () => {
  const { FolderModel } = await import('@coex/shared/tasks/models/folder.model');
  const { restoreFolder } = await import('@/modules/tasks/services/folder-archive.service');
  await runWithContext(context, async () => {
    const spaceId = await aSpace();
    const folderId = await createFolder({ spaceId, name: 'Old archive' });
    const taskId = await createTask({ spaceId, folderId, title: 'Older archived task' });
    await TaskModel.updateOne(
      { _id: taskId },
      { $set: { deletedAt: new Date(), archivedWithFolder: true } },
    );
    await FolderModel.updateOne({ _id: folderId }, { $set: { status: 'archived' } });
    expect(await restoreFolder(folderId)).toEqual({ tasks: 0 });
    expect(await getTask(taskId)).toBeNull();
  });
});
