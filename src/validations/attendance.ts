import { z } from 'zod';

// Attendance status schema
const attendanceStatusSchema = z.object({
  punchin: z.object({
    dateAndTime: z.date(),
  }).optional(),
  punchout: z.object({
    dateAndTime: z.date(),
  }).optional(),
}).refine(
  (data) => data.punchin || data.punchout,
  {
    message: 'At least punchin or punchout must be provided',
  }
);

// Attendance description enum
const attendanceDescriptionEnum = z.enum([
  'late', 
  'ontime', 
  'halfday', 
  'early_punchin',
  'late_punchin',
  'early_punchout',
  'late_punchout',
  'face_not_registered', 
  'face_mismatch', 
  'face_verification_error', 
  'location_out_of_range', 
  'validation_failed',
  'admin_punchin',
  'admin_punchout'
]);

// Create attendance schema
export const createAttendanceSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  attendanceCoordinateRef: z
    .string()
    .min(1, 'Attendance coordinate reference is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format'),
  faceRef: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid face ID format')
    .optional(),
  attStatus: attendanceStatusSchema,
  attDesc: z
    .array(attendanceDescriptionEnum)
    .min(1, 'At least one attendance description is required')
    .max(5, 'Cannot have more than 5 attendance descriptions'),
  punched: z
    .boolean()
    .default(false)
    .describe('Flag to indicate if attendance was successfully punched'),
  attendanceCount: z
    .number()
    .int()
    .min(0, 'Attendance count cannot be negative')
    .max(1, 'Attendance count cannot exceed 1')
    .default(0)
    .describe('Attendance count: 1 for ontime, 0 for halfday or failed'),
});

// Update attendance schema
export const updateAttendanceSchema = z.object({
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
  attendanceCoordinateRef: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format')
    .optional(),
  faceRef: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid face ID format')
    .optional(),
  attStatus: attendanceStatusSchema.optional(),
  attDesc: z
    .array(attendanceDescriptionEnum)
    .max(5, 'Cannot have more than 5 attendance descriptions')
    .optional(),
  punched: z
    .boolean()
    .optional()
    .describe('Flag to indicate if attendance was successfully punched'),
  attendanceCount: z
    .number()
    .int()
    .min(0, 'Attendance count cannot be negative')
    .max(1, 'Attendance count cannot exceed 1')
    .optional()
    .describe('Attendance count: 1 for ontime, 0 for halfday or failed'),
});

// Get attendance query schema
export const getAttendanceQuerySchema = z.object({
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
  status: z
    .enum(['punchin', 'punchout', 'both'])
    .optional(),
  description: attendanceDescriptionEnum.optional(),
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

// Attendance ID param schema
export const attendanceIdParamSchema = z.object({
  attendanceId: z
    .string()
    .min(1, 'Attendance ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance ID format'),
});

// User ID param schema
export const userIdParamSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
});

// Punch attendance schema
export const punchAttendanceSchema = z.object({
  latitude: z
    .string()
    .min(1, 'Latitude is required')
    .transform((val) => {
      const num = parseFloat(val);
      if (isNaN(num)) {
        throw new Error('Latitude must be a valid number');
      }
      return num;
    })
    .refine((val) => val >= -90 && val <= 90, 'Latitude must be between -90 and 90')
    .describe('GPS latitude'),
  longitude: z
    .string()
    .min(1, 'Longitude is required')
    .transform((val) => {
      const num = parseFloat(val);
      if (isNaN(num)) {
        throw new Error('Longitude must be a valid number');
      }
      return num;
    })
    .refine((val) => val >= -180 && val <= 180, 'Longitude must be between -180 and 180')
    .describe('GPS longitude'),
  attendanceType: z
    .enum(['punchin', 'punchout'])
    .describe('Type of attendance punch'),
  accuracy: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const num = parseFloat(val);
      if (isNaN(num)) {
        throw new Error('Accuracy must be a valid number');
      }
      return num;
    })
    .describe('GPS accuracy in meters'),
  timestamp: z
    .string()
    .optional()
    .transform((val) => val ? new Date(val) : undefined)
    .refine((val) => !val || !isNaN(val.getTime()), 'Invalid timestamp format')
    .describe('Custom timestamp for the punch'),
});

// Bulk attendance operations schema
export const bulkAttendanceOperationSchema = z.object({
  attendanceIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance ID format'))
    .min(1, 'At least one attendance ID is required')
    .max(100, 'Cannot process more than 100 attendance records at once'),
  operation: z.enum(['delete', 'update_status', 'export']),
  updateData: z.object({
    attDesc: z
      .array(attendanceDescriptionEnum)
      .max(5, 'Cannot have more than 5 attendance descriptions')
      .optional(),
  }).optional(),
});

// Attendance statistics query schema
export const attendanceStatsQuerySchema = z.object({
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
    .enum(['day', 'week', 'month'])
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


// Manual attendance correction schema
export const manualAttendanceCorrectionSchema = z.object({
  attendanceId: z
    .string()
    .min(1, 'Attendance ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance ID format'),
  correctionType: z
    .enum(['time_adjustment', 'status_change', 'description_update']),
  newData: z.object({
    punchinTime: z.date().optional(),
    punchoutTime: z.date().optional(),
    newStatus: attendanceStatusSchema.optional(),
    newDescription: z
      .array(attendanceDescriptionEnum)
      .max(5, 'Cannot have more than 5 attendance descriptions')
      .optional(),
  }),
  reason: z
    .string()
    .trim()
    .min(1, 'Reason for correction is required')
    .max(500, 'Reason must be less than 500 characters'),
});

// Export types
export type CreateAttendanceInput = z.infer<typeof createAttendanceSchema>;
export type UpdateAttendanceInput = z.infer<typeof updateAttendanceSchema>;
export type GetAttendanceQueryInput = z.infer<typeof getAttendanceQuerySchema>;
export type AttendanceIdParamInput = z.infer<typeof attendanceIdParamSchema>;
export type UserIdParamInput = z.infer<typeof userIdParamSchema>;
export type PunchAttendanceInput = z.infer<typeof punchAttendanceSchema>;
export type BulkAttendanceOperationInput = z.infer<typeof bulkAttendanceOperationSchema>;
export type AttendanceStatsQueryInput = z.infer<typeof attendanceStatsQuerySchema>;
export type AttendanceReportInput = z.infer<typeof attendanceReportSchema>;
export type ManualAttendanceCorrectionInput = z.infer<typeof manualAttendanceCorrectionSchema>;

// Attendance report schema
export const attendanceReportSchema = z.object({
  reportType: z
    .enum(['excel', 'pdf'])
    .describe('Type of report to generate'),
  startDate: z
    .string()
    .min(1, 'Start date is required')
    .refine((val) => {
      // Check if it's a valid date string in YYYY-MM-DD format
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(val)) {
        return false;
      }
      const date = new Date(val);
      return !isNaN(date.getTime()) && date instanceof Date;
    }, 'Invalid start date format. Please use YYYY-MM-DD format (e.g., 2025-09-16)')
    .transform((val) => {
      // Transform to start of day (00:00:00)
      const date = new Date(val);
      date.setHours(0, 0, 0, 0);
      return date;
    }),
  endDate: z
    .string()
    .min(1, 'End date is required')
    .refine((val) => {
      // Check if it's a valid date string in YYYY-MM-DD format
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(val)) {
        return false;
      }
      const date = new Date(val);
      return !isNaN(date.getTime()) && date instanceof Date;
    }, 'Invalid end date format. Please use YYYY-MM-DD format (e.g., 2025-09-30)')
    .transform((val) => {
      // Transform to end of day (23:59:59.999)
      const date = new Date(val);
      date.setHours(23, 59, 59, 999);
      return date;
    }),
}).refine(
  (data) => {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    return start <= end;
  },
  {
    message: 'Start date must be before or equal to end date',
    path: ['endDate'],
  }
);

// Search attendance schema
export const searchAttendanceSchema = z.object({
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
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
  employeeEmail: z
    .string()
    .email('Invalid email format')
    .optional(),
  designation: z
    .string()
    .trim()
    .max(50, 'Designation must be less than 50 characters')
    .optional(),
  attendanceStatus: z
    .enum(['present', 'absent', 'halfday', 'full_day'])
    .optional(),
  attDesc: z
    .union([
      z.array(attendanceDescriptionEnum),
      z.string().transform((val) => [val])
    ])
    .optional(),
  punched: z
    .string()
    .optional()
    .transform((val: string | undefined) => val === 'true' ? true : val === 'false' ? false : undefined),
  day: z
    .string()
    .optional()
    .transform((val: string | undefined) => val ? parseInt(val, 10) : undefined)
    .refine((val: number | undefined) => !val || (val >= 1 && val <= 31), 'Day must be between 1 and 31'),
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
  startTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)')
    .optional(),
  endTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)')
    .optional(),
  attendanceCount: z
    .string()
    .optional()
    .transform((val: string | undefined) => val ? parseFloat(val) : undefined)
    .refine((val: number | undefined) => !val || (val >= 0 && val <= 1), 'Attendance count must be between 0 and 1'),
  coordinateId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid coordinate ID format')
    .optional(),
  faceRef: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid face reference ID format')
    .optional(),
  company: z
    .string()
    .trim()
    .max(100, 'Company name must be less than 100 characters')
    .optional(),
  department: z
    .string()
    .trim()
    .max(50, 'Department must be less than 50 characters')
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
).refine(
  (data: any) => {
    if (data.startTime && data.endTime) {
      const start = new Date(`1970-01-01T${data.startTime}`);
      const end = new Date(`1970-01-01T${data.endTime}`);
      return start <= end;
    }
    return true;
  },
  {
    message: 'Start time must be before or equal to end time',
    path: ['endTime'],
  }
);

export type SearchAttendanceInput = z.infer<typeof searchAttendanceSchema>;

// Admin punchin attendance schema
export const punchinAttendanceSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  attendanceCoordinateRef: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format')
    .optional(),
  customTime: z
    .string()
    .optional()
    .transform((val) => val ? new Date(val) : undefined)
    .refine((val) => !val || !isNaN(val.getTime()), 'Invalid custom time format'),
  reason: z
    .string()
    .trim()
    .max(500, 'Reason must be less than 500 characters')
    .optional(),
});

// Admin punchout attendance schema
export const punchoutAttendanceSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  attendanceCoordinateRef: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format')
    .optional(),
  customTime: z
    .string()
    .optional()
    .transform((val) => val ? new Date(val) : undefined)
    .refine((val) => !val || !isNaN(val.getTime()), 'Invalid custom time format'),
  reason: z
    .string()
    .trim()
    .max(500, 'Reason must be less than 500 characters')
    .optional(),
});

export type PunchinAttendanceInput = z.infer<typeof punchinAttendanceSchema>;
export type PunchoutAttendanceInput = z.infer<typeof punchoutAttendanceSchema>;
