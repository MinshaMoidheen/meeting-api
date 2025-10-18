// Admin validations
export * from './admin';

// Attendance validations
export * from './attendance';

// Attendance Coordinate validations
export * from './attendance_coordinate';

// Auth validations
export * from './auth';

// Event validations
export * from './event';

// Dashboard validations
export * from './dashboard';

// Face validations - exclude conflicting exports
export {
  createFaceSchema,
  updateFaceSchema,
  getFacesQuerySchema,
  faceIdParamSchema,
  enrollFaceSchema,
  faceVerificationSchema,
  faceRecognitionSchema,
  faceEncodingExtractionSchema,
  bulkFaceOperationSchema,
  faceQualityCheckSchema,
  faceEnrollmentStatusSchema,
  faceStatsSchema,
  faceModelUpdateSchema,
  CreateFaceInput,
  UpdateFaceInput,
  GetFacesQueryInput,
  FaceIdParamInput,
  EnrollFaceInput,
  FaceVerificationInput,
  FaceRecognitionInput,
  BulkFaceOperationInput,
  FaceQualityCheckInput,
  FaceEnrollmentStatusInput,
  FaceStatsInput,
  FaceModelUpdateInput,
} from './face';

// Task validations
export * from './task';

// User validations - exclude conflicting exports
export {
  createUserSchema,
  updateUserSchema,
  getUsersQuerySchema,
  userLoginSchema,
  changePasswordSchema,
  updateUserProfileSchema,
  bulkUserOperationSchema,
  userStatsQuerySchema,
  userSearchSchema,
  userImportSchema,
  userExportSchema,
  userFaceEnrollmentSchema,
  updateUserWorkingHoursSchema,
  CreateUserInput,
  UpdateUserInput,
  GetUsersQueryInput,
  UserLoginInput,
  ChangePasswordInput,
  UpdateUserProfileInput,
  BulkUserOperationInput,
  UserStatsQueryInput,
  UserSearchInput,
  UserImportInput,
  UserExportInput,
  UserFaceEnrollmentInput,
  UpdateUserWorkingHoursInput,
} from './user';

// Common validation utilities
import { z } from 'zod';

// Common ObjectId validation
export const objectIdSchema = z
  .string()
  .min(1, 'ID is required')
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

// Common pagination schema
export const paginationSchema = z.object({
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
});

// Common date range schema
export const dateRangeSchema = z.object({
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

// Common search schema
export const searchSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, 'Search query is required')
    .max(100, 'Search query must be less than 100 characters'),
  limit: z
    .number()
    .min(1, 'Limit must be at least 1')
    .max(50, 'Limit cannot exceed 50')
    .default(20),
});

// Common email schema
export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .email('Invalid email format')
  .max(50, 'Email must be less than 50 characters')
  .toLowerCase();

// Common password schema
export const passwordSchema = z
  .string()
  .min(1, 'Password is required')
  .min(8, 'Password must be at least 8 characters long')
  .max(100, 'Password must be less than 100 characters')
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character');

// Common time schema (HH:MM format)
export const timeSchema = z
  .string()
  .min(1, 'Time is required')
  .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)');

// Common GPS coordinate schema
export const gpsCoordinateSchema = z.object({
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
});

// Common file upload schema
export const fileUploadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'File name is required')
    .max(255, 'File name must be less than 255 characters'),
  type: z
    .string()
    .min(1, 'File type is required'),
  size: z
    .number()
    .min(1, 'File size must be positive')
    .max(10 * 1024 * 1024, 'File size cannot exceed 10MB'), // 10MB limit
  url: z
    .string()
    .url('Invalid file URL')
    .optional(),
});

// Common status schema
export const statusSchema = z.enum(['active', 'inactive', 'pending', 'completed', 'cancelled']);

// Common priority schema
export const prioritySchema = z.enum(['low', 'medium', 'high', 'urgent']);

// Common boolean string schema (for query parameters)
export const booleanStringSchema = z
  .string()
  .optional()
  .transform((val) => val === 'true' ? true : val === 'false' ? false : undefined);

// Common number string schema (for query parameters)
export const numberStringSchema = z
  .string()
  .optional()
  .transform((val) => val ? parseFloat(val) : undefined);

// Common integer string schema (for query parameters)
export const integerStringSchema = z
  .string()
  .optional()
  .transform((val) => val ? parseInt(val, 10) : undefined);

// Export common types
export type ObjectIdInput = z.infer<typeof objectIdSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
export type DateRangeInput = z.infer<typeof dateRangeSchema>;
export type SearchInput = z.infer<typeof searchSchema>;
export type EmailInput = z.infer<typeof emailSchema>;
export type PasswordInput = z.infer<typeof passwordSchema>;
export type TimeInput = z.infer<typeof timeSchema>;
export type GPSCoordinateInput = z.infer<typeof gpsCoordinateSchema>;
export type FileUploadInput = z.infer<typeof fileUploadSchema>;
export type StatusInput = z.infer<typeof statusSchema>;
export type PriorityInput = z.infer<typeof prioritySchema>;
export type BooleanStringInput = z.infer<typeof booleanStringSchema>;
export type NumberStringInput = z.infer<typeof numberStringSchema>;
export type IntegerStringInput = z.infer<typeof integerStringSchema>;
