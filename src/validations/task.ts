import { z } from 'zod';

// Tracking schema
const trackingSchema = z.object({
  status: z.enum(['planned', 'inprogress', 'completed']),
  date: z.date().or(z.string().transform((str) => new Date(str))),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be less than 500 characters')
    .optional(),
  updatedBy: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
});

// Create task schema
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
    .max(1000, 'Description must be less than 1000 characters')
    .regex(/^[a-zA-Z0-9\s\-.,!?()@#$%&*+=:;'"<>/\\[\]{}|`~]+$/, 'Description contains invalid characters'),
  shortDesc: z
    .string()
    .trim()
    .min(1, 'Short description is required')
    .max(200, 'Short description must be less than 200 characters')
    .regex(/^[a-zA-Z0-9\s\-.,!?()@#$%&*+=:;'"<>/\\[\]{}|`~]+$/, 'Short description contains invalid characters'),
  timeAndDate: z
    .date()
    .or(z.string().transform((str) => new Date(str)))
    .refine((date) => !isNaN(date.getTime()), 'Invalid date format'),
  priority: z
    .enum(['low', 'medium', 'high', 'urgent'])
    .default('medium')
    .optional(),
  category: z
    .string()
    .trim()
    .max(50, 'Category must be less than 50 characters')
    .optional(),
  tags: z
    .array(z.string().trim().max(30, 'Tag must be less than 30 characters'))
    .max(10, 'Cannot have more than 10 tags')
    .optional(),
  estimatedHours: z
    .number()
    .min(0.1, 'Estimated hours must be at least 0.1')
    .max(1000, 'Estimated hours cannot exceed 1000')
    .optional(),
  tracking: z
    .array(trackingSchema)
    .min(1, 'At least one tracking entry is required')
    .optional(),
  attachments: z
    .array(z.object({
      name: z.string().trim().max(100, 'Attachment name must be less than 100 characters'),
      url: z.string().url('Invalid attachment URL'),
      type: z.enum(['image', 'document', 'video', 'audio', 'other']),
      size: z.number().min(1, 'Attachment size must be positive').optional(),
    }))
    .max(5, 'Cannot have more than 5 attachments')
    .optional(),
  isRecurring: z
    .boolean()
    .default(false)
    .optional(),
  recurringPattern: z.object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    interval: z.number().min(1, 'Interval must be at least 1').max(365, 'Interval cannot exceed 365'),
    endDate: z.date().optional(),
    daysOfWeek: z.array(z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'])).optional(),
  }).optional(),
}).refine(
  (data) => {
    if (data.isRecurring && !data.recurringPattern) {
      return false;
    }
    return true;
  },
  {
    message: 'Recurring pattern is required when task is recurring',
    path: ['recurringPattern'],
  }
);

// Update task schema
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
    .regex(/^[a-zA-Z0-9\s\-.,!?()@#$%&*+=:;'"<>/\\[\]{}|`~]+$/, 'Description contains invalid characters')
    .optional(),
  shortDesc: z
    .string()
    .trim()
    .max(200, 'Short description must be less than 200 characters')
    .regex(/^[a-zA-Z0-9\s\-.,!?()@#$%&*+=:;'"<>/\\[\]{}|`~]+$/, 'Short description contains invalid characters')
    .optional(),
  timeAndDate: z
    .date()
    .or(z.string().transform((str) => new Date(str)))
    .refine((date) => !isNaN(date.getTime()), 'Invalid date format')
    .optional(),
  priority: z
    .enum(['low', 'medium', 'high', 'urgent'])
    .optional(),
  category: z
    .string()
    .trim()
    .max(50, 'Category must be less than 50 characters')
    .optional(),
  tags: z
    .array(z.string().trim().max(30, 'Tag must be less than 30 characters'))
    .max(10, 'Cannot have more than 10 tags')
    .optional(),
  estimatedHours: z
    .number()
    .min(0.1, 'Estimated hours must be at least 0.1')
    .max(1000, 'Estimated hours cannot exceed 1000')
    .optional(),
  tracking: z
    .array(trackingSchema)
    .optional(),
  attachments: z
    .array(z.object({
      name: z.string().trim().max(100, 'Attachment name must be less than 100 characters'),
      url: z.string().url('Invalid attachment URL'),
      type: z.enum(['image', 'document', 'video', 'audio', 'other']),
      size: z.number().min(1, 'Attachment size must be positive').optional(),
    }))
    .max(5, 'Cannot have more than 5 attachments')
    .optional(),
  isRecurring: z
    .boolean()
    .optional(),
  recurringPattern: z.object({
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    interval: z.number().min(1, 'Interval must be at least 1').max(365, 'Interval cannot exceed 365'),
    endDate: z.date().optional(),
    daysOfWeek: z.array(z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'])).optional(),
  }).optional(),
});

// Get tasks query schema
export const getTasksQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : 1)
    .refine((val) => val >= 1, 'Page must be a positive integer'),
  limit: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : 20)
    .refine((val) => val >= 1 && val <= 100, 'Limit must be between 1 and 100'),
  search: z
    .string()
    .trim()
    .max(100, 'Search term must be less than 100 characters')
    .optional(),
  sortBy: z
    .string()
    .trim()
    .max(50, 'Sort field must be less than 50 characters')
    .optional(),
  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('desc'),
  fromUserId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid from user ID format')
    .optional(),
  toUserId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid to user ID format')
    .optional(),
  status: z
    .enum(['planned', 'inprogress', 'completed'])
    .optional(),
  priority: z
    .enum(['low', 'medium', 'high', 'urgent'])
    .optional(),
  category: z
    .string()
    .trim()
    .max(50, 'Category filter must be less than 50 characters')
    .optional(),
  startDate: z
    .string()
    .optional()
    .transform((val) => val ? new Date(val) : undefined)
    .refine((val) => !val || !isNaN(val.getTime()), 'Invalid start date format'),
  endDate: z
    .string()
    .optional()
    .transform((val) => val ? new Date(val) : undefined)
    .refine((val) => !val || !isNaN(val.getTime()), 'Invalid end date format'),
  isRecurring: z
    .string()
    .optional()
    .transform((val) => val === 'true' ? true : val === 'false' ? false : undefined),
}).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return data.startDate <= data.endDate;
    }
    return true;
  },
  {
    message: 'Start date must be before or equal to end date',
    path: ['endDate'],
  }
);

// Task ID param schema
export const taskIdParamSchema = z.object({
  taskId: z
    .string()
    .min(1, 'Task ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid task ID format'),
});

// Update task status schema
export const updateTaskStatusSchema = z.object({
  status: z.enum(['planned', 'inprogress', 'completed']),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be less than 500 characters')
    .optional(),
  actualHours: z
    .number()
    .min(0, 'Actual hours must be non-negative')
    .max(1000, 'Actual hours cannot exceed 1000')
    .optional(),
  completionPercentage: z
    .number()
    .min(0, 'Completion percentage must be between 0 and 100')
    .max(100, 'Completion percentage must be between 0 and 100')
    .optional(),
});

// Add task tracking schema
export const addTaskTrackingSchema = z.object({
  status: z.enum(['planned', 'inprogress', 'completed']),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be less than 500 characters')
    .optional(),
  date: z
    .date()
    .or(z.string().transform((str) => new Date(str)))
    .refine((date) => !isNaN(date.getTime()), 'Invalid date format')
    .optional(),
});

// Bulk task operations schema
export const bulkTaskOperationSchema = z.object({
  taskIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid task ID format'))
    .min(1, 'At least one task ID is required')
    .max(50, 'Cannot process more than 50 tasks at once'),
  operation: z.enum(['delete', 'update_status', 'assign', 'update_priority']),
  updateData: z.object({
    status: z.enum(['planned', 'inprogress', 'completed']).optional(),
    toUserId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format').optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  }).optional(),
});

// Task assignment schema
export const taskAssignmentSchema = z.object({
  taskId: z
    .string()
    .min(1, 'Task ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid task ID format'),
  toUserId: z
    .string()
    .min(1, 'To user ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid to user ID format'),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be less than 500 characters')
    .optional(),
  notifyUser: z
    .boolean()
    .default(true)
    .optional(),
});

// Task comment schema
export const taskCommentSchema = z.object({
  taskId: z
    .string()
    .min(1, 'Task ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid task ID format'),
  comment: z
    .string()
    .trim()
    .min(1, 'Comment is required')
    .max(1000, 'Comment must be less than 1000 characters'),
  isPrivate: z
    .boolean()
    .default(false)
    .optional(),
});

// Task statistics schema
export const taskStatsSchema = z.object({
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
  startDate: z
    .string()
    .optional()
    .transform((val) => val ? new Date(val) : undefined)
    .refine((val) => !val || !isNaN(val.getTime()), 'Invalid start date format'),
  endDate: z
    .string()
    .optional()
    .transform((val) => val ? new Date(val) : undefined)
    .refine((val) => !val || !isNaN(val.getTime()), 'Invalid end date format'),
  groupBy: z
    .enum(['day', 'week', 'month', 'category', 'priority'])
    .default('day'),
  includeDetails: z
    .boolean()
    .default(false),
}).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return data.startDate <= data.endDate;
    }
    return true;
  },
  {
    message: 'Start date must be before or equal to end date',
    path: ['endDate'],
  }
);

// Task template schema
export const taskTemplateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Template name is required')
    .max(100, 'Template name must be less than 100 characters'),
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
  priority: z
    .enum(['low', 'medium', 'high', 'urgent'])
    .default('medium'),
  category: z
    .string()
    .trim()
    .max(50, 'Category must be less than 50 characters')
    .optional(),
  estimatedHours: z
    .number()
    .min(0.1, 'Estimated hours must be at least 0.1')
    .max(1000, 'Estimated hours cannot exceed 1000')
    .optional(),
  tags: z
    .array(z.string().trim().max(30, 'Tag must be less than 30 characters'))
    .max(10, 'Cannot have more than 10 tags')
    .optional(),
  isPublic: z
    .boolean()
    .default(false)
    .optional(),
});

// Export types
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type GetTasksQueryInput = z.infer<typeof getTasksQuerySchema>;
export type TaskIdParamInput = z.infer<typeof taskIdParamSchema>;
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>;
export type AddTaskTrackingInput = z.infer<typeof addTaskTrackingSchema>;
export type BulkTaskOperationInput = z.infer<typeof bulkTaskOperationSchema>;
export type TaskAssignmentInput = z.infer<typeof taskAssignmentSchema>;
export type TaskCommentInput = z.infer<typeof taskCommentSchema>;
export type TaskStatsInput = z.infer<typeof taskStatsSchema>;
export type TaskTemplateInput = z.infer<typeof taskTemplateSchema>;
