import { Schema, Types, model } from 'mongoose';
import { z } from 'zod';

export enum AccessTo {
  ALL = 'all',
  OWN = 'own'
}

export interface IEvent {
  eventTitle: string;
  startDate: Date;
  endDate: Date;
  eventLevel: string;
  accessTo: AccessTo;
  createdBy: Types.ObjectId;
  createdByType: 'User' | 'Admin' | 'SuperAdmin';
  description?: string;
  location?: string;
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
}

const eventSchema = new Schema<IEvent>(
  {
    eventTitle: {
      type: String,
      required: [true, 'Event title is required'],
      maxLength: [100, 'Event title must be less than 100 characters'],
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    eventLevel: {
      type: String,
      required: [true, 'Event level is required'],
      maxLength: [50, 'Event level must be less than 50 characters'],
      trim: true,
    },
    accessTo: {
      type: String,
      enum: [AccessTo.ALL, AccessTo.OWN],
      required: [true, 'Access type is required'],
      default: AccessTo.ALL,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      required: [true, 'Created by is required'],
    },
    createdByType: {
      type: String,
      enum: ['User', 'Admin', 'SuperAdmin'],
      required: [true, 'Created by type is required'],
    },
    description: {
      type: String,
      maxLength: [500, 'Description must be less than 500 characters'],
      trim: true,
    },
    location: {
      type: String,
      maxLength: [100, 'Location must be less than 100 characters'],
      trim: true,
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

// Index for efficient querying
eventSchema.index({ createdBy: 1, startDate: 1 });
eventSchema.index({ createdBy: 1, accessTo: 1 });
eventSchema.index({ startDate: 1, endDate: 1 });
eventSchema.index({ eventLevel: 1 });
eventSchema.index({ accessTo: 1 });

// Query middleware to exclude soft-deleted records
eventSchema.pre(/^find/, function (next: any) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Pre-update middleware to validate date relationships
eventSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], async function (next: any) {
  const update = this.getUpdate() as any;
  
  // Only validate if both startDate and endDate are being updated
  if (update && update.startDate && update.endDate) {
    const startDate = new Date(update.startDate);
    const endDate = new Date(update.endDate);
    
    if (endDate <= startDate) {
      const error = new Error('End date must be after start date');
      (error as any).name = 'ValidationError';
      return next(error);
    }
  }
  
  // If only endDate is being updated, check against existing startDate
  if (update && update.endDate && !update.startDate) {
    const doc = await this.model.findOne(this.getQuery());
    if (doc && new Date(update.endDate) <= doc.startDate) {
      const error = new Error('End date must be after start date');
      (error as any).name = 'ValidationError';
      return next(error);
    }
  }
  
  next();
});

// Zod validation schemas
export const createEventSchema = z.object({
  eventTitle: z
    .string()
    .trim()
    .min(1, 'Event title is required')
    .max(100, 'Event title must be less than 100 characters'),
  startDate: z
    .date()
    .or(z.string().transform((str: string) => new Date(str)))
    .refine((date: Date) => !isNaN(date.getTime()), 'Invalid start date format'),
  endDate: z
    .date()
    .or(z.string().transform((str: string) => new Date(str)))
    .refine((date: Date) => !isNaN(date.getTime()), 'Invalid end date format'),
  eventLevel: z
    .string()
    .trim()
    .min(1, 'Event level is required')
    .max(50, 'Event level must be less than 50 characters'),
  accessTo: z
    .nativeEnum(AccessTo)
    .default(AccessTo.ALL),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be less than 500 characters')
    .optional(),
  location: z
    .string()
    .trim()
    .max(100, 'Location must be less than 100 characters')
    .optional(),
}).refine(
  (data: any) => {
    const startDate = data.startDate instanceof Date ? data.startDate : new Date(data.startDate);
    const endDate = data.endDate instanceof Date ? data.endDate : new Date(data.endDate);
    return endDate > startDate;
  },
  {
    message: 'End date must be after start date',
    path: ['endDate'],
  }
);

export const updateEventSchema = z.object({
  eventTitle: z
    .string()
    .trim()
    .min(1, 'Event title is required')
    .max(100, 'Event title must be less than 100 characters')
    .optional(),
  startDate: z
    .date()
    .or(z.string().transform((str: string) => new Date(str)))
    .refine((date: Date) => !isNaN(date.getTime()), 'Invalid start date format')
    .optional(),
  endDate: z
    .date()
    .or(z.string().transform((str: string) => new Date(str)))
    .refine((date: Date) => !isNaN(date.getTime()), 'Invalid end date format')
    .optional(),
  eventLevel: z
    .string()
    .trim()
    .min(1, 'Event level is required')
    .max(50, 'Event level must be less than 50 characters')
    .optional(),
  accessTo: z
    .nativeEnum(AccessTo)
    .optional(),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be less than 500 characters')
    .optional(),
  location: z
    .string()
    .trim()
    .max(100, 'Location must be less than 100 characters')
    .optional(),
}).refine(
  (data: any) => {
    if (data.startDate && data.endDate) {
      const startDate = data.startDate instanceof Date ? data.startDate : new Date(data.startDate);
      const endDate = data.endDate instanceof Date ? data.endDate : new Date(data.endDate);
      return endDate > startDate;
    }
    return true;
  },
  {
    message: 'End date must be after start date',
    path: ['endDate'],
  }
);

export const getEventsQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val: string | undefined) => val ? parseInt(val, 10) : 1)
    .refine((val: number) => val >= 1, 'Page must be a positive integer'),
  limit: z
    .string()
    .optional()
    .transform((val: string | undefined) => val ? parseInt(val, 10) : 20)
    .refine((val: number) => val >= 1 && val <= 100, 'Limit must be between 1 and 100'),
  search: z
    .string()
    .trim()
    .max(100, 'Search term must be less than 100 characters')
    .optional(),
  eventLevel: z
    .string()
    .trim()
    .max(50, 'Event level must be less than 50 characters')
    .optional(),
  accessTo: z
    .nativeEnum(AccessTo)
    .optional(),
  month: z
    .string()
    .optional()
    .transform((val: string | undefined) => val ? parseInt(val, 10) : undefined)
    .refine((val: number | undefined) => !val || (val >= 1 && val <= 12), 'Month must be between 1 and 12'),
  year: z
    .string()
    .optional()
    .transform((val: string | undefined) => val ? parseInt(val, 10) : undefined),
  startDate: z
    .string()
    .optional()
    .transform((val: string | undefined) => val ? new Date(val) : undefined)
    .refine((val: Date | undefined) => !val || !isNaN(val.getTime()), 'Invalid start date format'),
  endDate: z
    .string()
    .optional()
    .transform((val: string | undefined) => val ? new Date(val) : undefined)
    .refine((val: Date | undefined) => !val || !isNaN(val.getTime()), 'Invalid end date format'),
  sortBy: z
    .string()
    .trim()
    .max(50, 'Sort field must be less than 50 characters')
    .optional(),
  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('desc'),
}).refine(
  (data: any) => {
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

export const eventIdParamSchema = z.object({
  eventId: z
    .string()
    .min(1, 'Event ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid event ID format'),
});

export const getEventsByMonthYearSchema = z.object({
  month: z
    .string()
    .min(1, 'Month is required')
    .transform((val: string) => parseInt(val, 10))
    .refine((val: number) => val >= 1 && val <= 12, 'Month must be between 1 and 12'),
  year: z
    .string()
    .min(1, 'Year is required')
    .transform((val: string) => parseInt(val, 10)),
});

export const getEventsByDateRangeSchema = z.object({
  startDate: z
    .string()
    .min(1, 'Start date is required')
    .transform((val: string) => new Date(val))
    .refine((date: Date) => !isNaN(date.getTime()), 'Invalid start date format'),
  endDate: z
    .string()
    .min(1, 'End date is required')
    .transform((val: string) => new Date(val))
    .refine((date: Date) => !isNaN(date.getTime()), 'Invalid end date format'),
}).refine(
  (data: any) => data.startDate <= data.endDate,
  {
    message: 'Start date must be before or equal to end date',
    path: ['endDate'],
  }
);

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type GetEventsQueryInput = z.infer<typeof getEventsQuerySchema>;
export type EventIdParamInput = z.infer<typeof eventIdParamSchema>;
export type GetEventsByMonthYearInput = z.infer<typeof getEventsByMonthYearSchema>;
export type GetEventsByDateRangeInput = z.infer<typeof getEventsByDateRangeSchema>;

export default model<IEvent>('Event', eventSchema);
