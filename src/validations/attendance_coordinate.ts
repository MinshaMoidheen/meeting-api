import { z } from 'zod';

// Create attendance coordinate schema
export const createAttendanceCoordinateSchema = z.object({
  desc: z
    .string()
    .trim()
    .min(1, 'Description is required')
    .max(200, 'Description must be less than 200 characters')
    .regex(/^[a-zA-Z0-9\s\-.,!?()]+$/, 'Description contains invalid characters'),
  longitude: z
    .number()
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180')
    .describe('Longitude coordinate'),
  latitude: z
    .number()
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90')
    .describe('Latitude coordinate'),
  adminId: z
    .string()
    .min(1, 'Admin ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format'),
  radius: z
    .number()
    .min(1, 'Radius must be at least 1 meter')
    .max(10000, 'Radius cannot exceed 10000 meters')
    .describe('Allowed radius in meters'),
  name: z
    .string()
    .trim()
    .min(1, 'Location name is required')
    .max(100, 'Location name must be less than 100 characters')
    .regex(/^[a-zA-Z0-9\s\-.,()]+$/, 'Location name contains invalid characters')
    .optional(),
  isActive: z
    .boolean()
    .default(true)
    .describe('Whether this coordinate is active for attendance'),
  timeRestrictions: z.object({
    startTime: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid start time format (HH:MM)')
      .optional(),
    endTime: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid end time format (HH:MM)')
      .optional(),
    allowedDays: z
      .array(z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']))
      .min(1, 'At least one day must be allowed')
      .optional(),
  }).optional(),
});

// Update attendance coordinate schema
export const updateAttendanceCoordinateSchema = z.object({
  desc: z
    .string()
    .trim()
    .max(200, 'Description must be less than 200 characters')
    .regex(/^[a-zA-Z0-9\s\-.,!?()]+$/, 'Description contains invalid characters')
    .optional(),
  longitude: z
    .number()
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180')
    .optional(),
  latitude: z
    .number()
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90')
    .optional(),
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
  radius: z
    .number()
    .min(1, 'Radius must be at least 1 meter')
    .max(10000, 'Radius cannot exceed 10000 meters')
    .optional(),
  name: z
    .string()
    .trim()
    .max(100, 'Location name must be less than 100 characters')
    .regex(/^[a-zA-Z0-9\s\-.,()]+$/, 'Location name contains invalid characters')
    .optional(),
  isActive: z
    .boolean()
    .optional(),
  timeRestrictions: z.object({
    startTime: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid start time format (HH:MM)')
      .optional(),
    endTime: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid end time format (HH:MM)')
      .optional(),
    allowedDays: z
      .array(z.enum(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']))
      .min(1, 'At least one day must be allowed')
      .optional(),
  }).optional(),
});

// Get attendance coordinates query schema
export const getAttendanceCoordinatesQuerySchema = z.object({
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
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
  isActive: z
    .string()
    .optional()
    .transform((val) => val === 'true' ? true : val === 'false' ? false : undefined),
  radius: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : undefined)
    .refine((val) => !val || (val >= 1 && val <= 10000), 'Radius must be between 1 and 10000 meters'),
});

// Attendance coordinate ID param schema
export const attendanceCoordinateIdParamSchema = z.object({
  attendanceCoordinateId: z
    .string()
    .min(1, 'Attendance coordinate ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format'),
});

// Location validation schema (for checking if user is within range)
export const locationValidationSchema = z.object({
  latitude: z
    .number()
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  longitude: z
    .number()
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
  accuracy: z
    .number()
    .min(0, 'Accuracy must be a positive number')
    .max(1000, 'Accuracy cannot exceed 1000 meters')
    .optional(),
  timestamp: z
    .date()
    .optional(),
});

// Bulk coordinate operations schema
export const bulkCoordinateOperationSchema = z.object({
  coordinateIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid coordinate ID format'))
    .min(1, 'At least one coordinate ID is required')
    .max(50, 'Cannot process more than 50 coordinates at once'),
  operation: z.enum(['delete', 'activate', 'deactivate', 'update_radius']),
  updateData: z.object({
    radius: z
      .number()
      .min(1, 'Radius must be at least 1 meter')
      .max(10000, 'Radius cannot exceed 10000 meters')
      .optional(),
  }).optional(),
});

// Coordinate proximity search schema
export const coordinateProximitySearchSchema = z.object({
  latitude: z
    .number()
    .min(-90, 'Latitude must be between -90 and 90')
    .max(90, 'Latitude must be between -90 and 90'),
  longitude: z
    .number()
    .min(-180, 'Longitude must be between -180 and 180')
    .max(180, 'Longitude must be between -180 and 180'),
  maxDistance: z
    .number()
    .min(1, 'Maximum distance must be at least 1 meter')
    .max(50000, 'Maximum distance cannot exceed 50000 meters')
    .default(1000),
  limit: z
    .number()
    .min(1, 'Limit must be at least 1')
    .max(20, 'Limit cannot exceed 20')
    .default(10),
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
});

// Coordinate statistics schema
export const coordinateStatsSchema = z.object({
  coordinateId: z
    .string()
    .min(1, 'Coordinate ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid coordinate ID format'),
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
  includeUserDetails: z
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

// Import coordinates schema (for bulk import)
export const importCoordinatesSchema = z.object({
  coordinates: z
    .array(z.object({
      desc: z
        .string()
        .trim()
        .min(1, 'Description is required')
        .max(200, 'Description must be less than 200 characters'),
      longitude: z
        .number()
        .min(-180, 'Longitude must be between -180 and 180')
        .max(180, 'Longitude must be between -180 and 180'),
      latitude: z
        .number()
        .min(-90, 'Latitude must be between -90 and 90')
        .max(90, 'Latitude must be between -90 and 90'),
      radius: z
        .number()
        .min(1, 'Radius must be at least 1 meter')
        .max(10000, 'Radius cannot exceed 10000 meters'),
      name: z
        .string()
        .trim()
        .max(100, 'Location name must be less than 100 characters')
        .optional(),
    }))
    .min(1, 'At least one coordinate is required')
    .max(100, 'Cannot import more than 100 coordinates at once'),
  adminId: z
    .string()
    .min(1, 'Admin ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format'),
  isActive: z
    .boolean()
    .default(true),
});

// Export types
export type CreateAttendanceCoordinateInput = z.infer<typeof createAttendanceCoordinateSchema>;
export type UpdateAttendanceCoordinateInput = z.infer<typeof updateAttendanceCoordinateSchema>;
export type GetAttendanceCoordinatesQueryInput = z.infer<typeof getAttendanceCoordinatesQuerySchema>;
export type AttendanceCoordinateIdParamInput = z.infer<typeof attendanceCoordinateIdParamSchema>;
export type LocationValidationInput = z.infer<typeof locationValidationSchema>;
export type BulkCoordinateOperationInput = z.infer<typeof bulkCoordinateOperationSchema>;
export type CoordinateProximitySearchInput = z.infer<typeof coordinateProximitySearchSchema>;
export type CoordinateStatsInput = z.infer<typeof coordinateStatsSchema>;
export type ImportCoordinatesInput = z.infer<typeof importCoordinatesSchema>;
