import { Schema, Types, model } from 'mongoose';
import { z } from 'zod';

export interface ITracking {
  status: 'planned' | 'inprogress' | 'completed';
  date: Date;
}

export interface ITask {
  fromUserId: Types.ObjectId;
  toUserId: Types.ObjectId;
  description: string;
  shortDesc: string;
  timeAndDate: Date;
  tracking: ITracking[];
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
}

const trackingSchema = new Schema<ITracking>(
  {
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: ['planned', 'inprogress', 'completed'],
        message: '{VALUE} is not a valid status',
      },
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
    },
  },
  { _id: false },
);

const taskSchema = new Schema<ITask>(
  {
    fromUserId: {
      type: Schema.Types.ObjectId,
      required: [true, 'From user ID is required'],
      // Can reference User, Admin, or SuperAdmin
    },
    toUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'To user ID is required'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      maxLength: [1000, 'Description must be less than 1000 characters'],
      trim: true,
    },
    shortDesc: {
      type: String,
      required: [true, 'Short description is required'],
      maxLength: [200, 'Short description must be less than 200 characters'],
      trim: true,
    },
    timeAndDate: {
      type: Date,
      required: [true, 'Time and date is required'],
    },
    tracking: {
      type: [trackingSchema],
      default: () => [
        {
          status: 'planned',
          date: new Date(),
        },
      ],
      validate: {
        validator: function (tracking: ITracking[]) {
          return tracking.length >= 1;
        },
        message: 'At least one tracking entry is required',
      },
    },

    isDeleted: {
      type: Boolean,
      default: false,
      select: false,
    },
    deletedAt: {
      type: Date,
      default: null,
      select: false,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  },
);

// Query middleware to exclude soft-deleted records
taskSchema.pre(/^find/, function (next) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Zod validation schemas
const trackingZodSchema = z.object({
  status: z.enum(['planned', 'inprogress', 'completed']),
  date: z.date(),
});

export const createTaskSchema = z.object({
  fromUserId: z
    .string()
    .min(1, 'From user ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid from user ID format'),
  toUserId: z
    .string()
    .min(1, 'To user ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid to user ID format'),
  description: z
    .string()
    .trim()
    .min(1, 'Description is required')
    .max(1000, 'Description must be less than 1000 characters'),
  shortDesc: z
    .string()
    .trim()
    .min(1, 'Short description is required')
    .max(200, 'Short description must be less than 200 characters'),
  timeAndDate: z.date().or(z.string().transform((str) => new Date(str))),
  tracking: z
    .array(trackingZodSchema)
    .min(1, 'At least one tracking entry is required')
    .optional(),
});

export const updateTaskSchema = z.object({
  fromUserId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid from user ID format')
    .optional(),
  toUserId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid to user ID format')
    .optional(),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must be less than 1000 characters')
    .optional(),
  shortDesc: z
    .string()
    .trim()
    .max(200, 'Short description must be less than 200 characters')
    .optional(),
  timeAndDate: z
    .date()
    .or(z.string().transform((str) => new Date(str)))
    .optional(),
  tracking: z.array(trackingZodSchema).optional(),
});

export const getTasksQuerySchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 20))
    .refine((val) => val >= 1 && val <= 50, 'Limit must be between 1 and 50'),
  offset: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 0))
    .refine((val) => val >= 0, 'Offset must be a positive integer'),
  fromUserId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid from user ID format')
    .optional(),
  toUserId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid to user ID format')
    .optional(),
});

export const taskIdParamSchema = z.object({
  taskId: z
    .string()
    .min(1, 'Task ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid task ID format'),
});

export const updateTaskStatusSchema = z.object({
  status: z.enum(['planned', 'inprogress', 'completed']),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type GetTasksQueryInput = z.infer<typeof getTasksQuerySchema>;
export type TaskIdParamInput = z.infer<typeof taskIdParamSchema>;
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>;

export default model<ITask>('Task', taskSchema);
