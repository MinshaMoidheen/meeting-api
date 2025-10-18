import { z } from 'zod';
import { AccessTo } from '../models/event';

// Create event schema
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

// Update event schema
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

// Get events query schema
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
    .transform((val: string | undefined) => val ? parseInt(val, 10) : undefined)
    .refine((val: number | undefined) => !val || (val >= 2020 && val <= 2030), 'Year must be between 2020 and 2030'),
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

// Event ID param schema
export const eventIdParamSchema = z.object({
  eventId: z
    .string()
    .min(1, 'Event ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid event ID format'),
});

// Get events by month and year schema
export const getEventsByMonthYearSchema = z.object({
  month: z
    .string()
    .min(1, 'Month is required')
    .transform((val: string) => parseInt(val, 10))
    .refine((val: number) => val >= 1 && val <= 12, 'Month must be between 1 and 12'),
  year: z
    .string()
    .min(1, 'Year is required')
    .transform((val: string) => parseInt(val, 10))
    .refine((val: number) => val >= 2020 && val <= 2030, 'Year must be between 2020 and 2030'),
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
});

// Get events by date range schema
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
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
}).refine(
  (data) => data.startDate <= data.endDate,
  {
    message: 'Start date must be before or equal to end date',
    path: ['endDate'],
  }
);

// Event search schema
export const eventSearchSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, 'Search query is required')
    .max(100, 'Search query must be less than 100 characters'),
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
  eventLevel: z
    .string()
    .trim()
    .max(50, 'Event level must be less than 50 characters')
    .optional(),
  accessTo: z
    .nativeEnum(AccessTo)
    .optional(),
  limit: z
    .number()
    .min(1, 'Limit must be at least 1')
    .max(50, 'Limit cannot exceed 50')
    .default(20),
  includeDeleted: z
    .boolean()
    .default(false),
});

// Event statistics schema
export const eventStatsSchema = z.object({
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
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
    .enum(['day', 'week', 'month', 'eventLevel', 'accessTo'])
    .default('month'),
  includeDeleted: z
    .boolean()
    .default(false),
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

// Export types
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type GetEventsQueryInput = z.infer<typeof getEventsQuerySchema>;
export type EventIdParamInput = z.infer<typeof eventIdParamSchema>;
export type GetEventsByMonthYearInput = z.infer<typeof getEventsByMonthYearSchema>;
export type GetEventsByDateRangeInput = z.infer<typeof getEventsByDateRangeSchema>;
export type EventSearchInput = z.infer<typeof eventSearchSchema>;
export type EventStatsInput = z.infer<typeof eventStatsSchema>;
