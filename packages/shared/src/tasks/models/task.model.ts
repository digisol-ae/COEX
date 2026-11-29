import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

/**
 * The unit of work that is assigned and tracked.
 *
 * The third of four levels: space, folder, task, subtask.
 *
 * Subtasks are embedded rather than a separate collection: one level of breakdown, always loaded
 * with the task, never queried on their own. A subtask that needs subtasks of its own is really a
 * task, and allowing deeper nesting is how a plan becomes impossible to hold in the head. A
 * subtask carries its own owner, because half of a task is often done by someone else.
 *
 * Document links are pointers into Microsoft 365, never copies, because documents belong where the
 * company already keeps them.
 */

const subtaskSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    done: { type: Boolean, default: false },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
    startAt: { type: Date, default: null },
    endAt: { type: Date, default: null },
  },
  { _id: true },
);

const documentLinkSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    addedById: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    addedAt: { type: Date, default: Date.now },
    /** Set once Graph can confirm the viewer may open it. Null means not checked yet. */
    accessCheckedAt: { type: Date, default: null },
  },
  { _id: true },
);

const taskSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },

    number: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    sourceTeamsMessageUrl: { type: String, default: null },

    spaceId: { type: Schema.Types.ObjectId, ref: 'Space', required: true, index: true },
    /** The folder this task sits in, or nothing when it sits directly in the space. */
    folderId: { type: Schema.Types.ObjectId, ref: 'Folder', default: null, index: true },

    /** Matches one of the space's configured column names. */
    status: { type: String, required: true, index: true },
    priority: {
      type: String,
      enum: ['urgent', 'high', 'normal', 'low'],
      default: 'normal',
      index: true,
    },

    review: {
      reviewerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
      requestedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
      requestedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
      teamId: { type: Schema.Types.ObjectId, ref: 'Team', default: null },
      teamRevision: { type: Number, default: null },
      requestId: { type: String, default: null },
      contentHash: { type: String, default: null },
      route: { type: String, enum: ['primary', 'backup', 'manual'], default: 'manual' },
    },
    assigneeIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [], index: true },
    /**
     * Who put each current assignee on the task, and when (John, 1 Oct 2026: people could not tell
     * who had given them work). One entry per current assignee, kept in step with assigneeIds by
     * the task service; tasks assigned before this existed have none and show only their creator.
     */
    assignments: {
      type: [
        new Schema(
          {
            userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
            assignedById: { type: Schema.Types.ObjectId, ref: 'User', default: null },
            assignedAt: { type: Date, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    mySubtaskDoneByIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    primaryAssigneeId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    watcherIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },

    /**
     * The planned window, with times rather than dates alone, which is what the Gantt view draws
     * and what planned hours are calculated from.
     *
     * endAt is also the deadline: a task is overdue when it is open and endAt has passed. Keeping
     * a separate due date beside a planned end is how two fields end up disagreeing and nobody
     * knows which one the report used.
     */
    startAt: { type: Date, default: null, index: true },
    endAt: { type: Date, default: null, index: true },

    /** When a closed occurrence should create its next open task. */
    recurrence: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly', 'yearly'],
      default: 'none',
    },
    /** Makes completion-driven occurrence creation idempotent. */
    recurrenceNextTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },

    /**
     * Working minutes between startAt and endAt, stored rather than computed on read so a report
     * cannot disagree with a screen. Working minutes, not elapsed: a task planned from Monday
     * morning to Wednesday evening is three working days, not fifty six hours.
     */
    /** Legacy: hours derived from the start and end. No longer written or shown (15 Oct 2026); Estimate is the one field. */
    plannedMinutes: { type: Number, default: null },

    /** The effort someone expects it to take, which is a different question from when it happens. */
    estimateMinutes: { type: Number, default: null },

    /** Position within its board column, so an ordering survives a reload. */
    sortOrder: { type: Number, default: 0 },

    tags: { type: [String], default: [] },
    subtasks: { type: [subtaskSchema], default: [] },
    documentLinks: { type: [documentLinkSchema], default: [] },

    blockedByIds: { type: [Schema.Types.ObjectId], ref: 'Task', default: [] },

    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      default: null,
      index: true,
    },
    /** Set when a support ticket is escalated into a task, keeping the two way link. */
    sourceTicketId: { type: Schema.Types.ObjectId, ref: 'Ticket', default: null, index: true },

    /** Denormalised from the space's column so overdue and open counts stay cheap. */
    isClosed: { type: Boolean, default: false, index: true },
    closedAt: { type: Date, default: null },

    /** Drives the ageing view: anything untouched for more than seven days. */
    lastActivityAt: { type: Date, default: Date.now, index: true },

    createdById: { type: Schema.Types.ObjectId, ref: 'User', default: null, immutable: true },
    deletedAt: { type: Date, default: null, index: true },
    /** Archived because its Space was, so restoring the Space brings back exactly these. */
    archivedWithSpace: { type: Boolean, default: false },
    /** Archived because its Folder was, so a folder restore can bring back exactly these. */
    archivedWithFolder: { type: Boolean, default: false },
  },
  { timestamps: true },
);

taskSchema.index({ tenantId: 1, 'subtasks.assigneeId': 1, isClosed: 1 });
taskSchema.index({ tenantId: 1, number: 1 }, { unique: true });
taskSchema.index({ tenantId: 1, spaceId: 1, status: 1 });
taskSchema.index({ tenantId: 1, isClosed: 1, endAt: 1 });
taskSchema.index({ tenantId: 1, spaceId: 1, status: 1, sortOrder: 1 });
taskSchema.index({ tenantId: 1, folderId: 1, isClosed: 1 });
taskSchema.index({ tenantId: 1, primaryAssigneeId: 1, isClosed: 1 });

export type Task = InferSchemaType<typeof taskSchema>;

// Next dev retains compiled models across reloads; upgrade this newly added path in place.
if (models.Task && !models.Task.schema.path('mySubtaskDoneByIds')) {
  models.Task.schema.add({
    mySubtaskDoneByIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
  });
}

if (models.Task && !models.Task.schema.path('sourceTeamsMessageUrl'))
  models.Task.schema.add({ sourceTeamsMessageUrl: { type: String, default: null } });

if (models.Task && !models.Task.schema.path('recurrence')) {
  models.Task.schema.add({
    recurrence: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly', 'yearly'],
      default: 'none',
    },
  });
}
if (models.Task && !models.Task.schema.path('recurrenceNextTaskId')) {
  models.Task.schema.add({
    recurrenceNextTaskId: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
  });
}

if (models.Task && !models.Task.schema.path('subtasks.startAt')) {
  const embedded = models.Task.schema.path('subtasks') as Schema.Types.DocumentArray;
  embedded.schema.add({
    startAt: { type: Date, default: null },
    endAt: { type: Date, default: null },
  });
}
if (models.Task && process.env.NODE_ENV === 'development') models.Task.recompileSchema();

export const TaskModel: Model<Task> =
  (models.Task as Model<Task>) ?? model<Task>('Task', taskSchema);
