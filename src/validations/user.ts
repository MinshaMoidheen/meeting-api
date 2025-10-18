import { z } from 'zod';

// Working hours schema
const workingHoursSchema = z.object({
  punchin: z.object({
    from: z
      .string()
      .min(1, 'Punch in from time is required')
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
    to: z
      .string()
      .min(1, 'Punch in to time is required')
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  }),
  punchout: z.object({
    from: z
      .string()
      .min(1, 'Punch out from time is required')
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
    to: z
      .string()
      .min(1, 'Punch out to time is required')
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  }),
});

// Create user schema
export const createUserSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Invalid email format')
    .max(50, 'Email must be less than 50 characters'),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters long'),
  refAdmin: z
    .string()
    .min(1, 'Admin reference is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format'),
  designation: z
    .string()
    .trim()
    .min(1, 'Designation is required')
    .max(50, 'Designation must be less than 50 characters'),
  workingHours: workingHoursSchema,
  attendanceCoordinateId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format')
    .optional(),
});

// Update user schema
export const updateUserSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Invalid email format')
    .max(50, 'Email must be less than 50 characters')
    .optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .optional(),
  refAdmin: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
  designation: z
    .string()
    .trim()
    .max(50, 'Designation must be less than 50 characters')
    .optional(),
  workingHours: workingHoursSchema.optional(),
});

// Get users query schema
export const getUsersQuerySchema = z.object({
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

// User ID param schema
export const userIdParamSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
});

// User login schema
export const userLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Invalid email format')
    .max(50, 'Email must be less than 50 characters')
    .toLowerCase(),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters long'),
});

// Change password schema
export const changePasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long')
    .max(100, 'New password must be less than 100 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      'New password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  confirmPassword: z
    .string()
    .min(1, 'Confirm password is required'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'New password and confirm password do not match',
  path: ['confirmPassword'],
});

// User profile update schema
export const updateUserProfileSchema = z.object({
  designation: z
    .string()
    .trim()
    .max(50, 'Designation must be less than 50 characters')
    .regex(/^[a-zA-Z0-9\s\-.,()]+$/, 'Designation contains invalid characters')
    .optional(),
  workingHours: workingHoursSchema.optional(),
  profileImage: z
    .string()
    .url('Invalid profile image URL')
    .optional(),
  phoneNumber: z
    .string()
    .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format')
    .optional(),
  department: z
    .string()
    .trim()
    .max(50, 'Department must be less than 50 characters')
    .optional(),
});

// Bulk user operations schema
export const bulkUserOperationSchema = z.object({
  userIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'))
    .min(1, 'At least one user ID is required')
    .max(100, 'Cannot process more than 100 users at once'),
  operation: z.enum(['delete', 'activate', 'deactivate', 'update_designation']),
  updateData: z.object({
    designation: z
      .string()
      .trim()
      .max(50, 'Designation must be less than 50 characters')
      .optional(),
  }).optional(),
});

// User statistics query schema
export const userStatsQuerySchema = z.object({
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
    .enum(['day', 'week', 'month', 'designation'])
    .default('day'),
  includeAttendance: z
    .boolean()
    .default(true),
  includeTasks: z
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

// User search schema
export const userSearchSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, 'Search query is required')
    .max(100, 'Search query must be less than 100 characters'),
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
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

// User import schema
export const userImportSchema = z.object({
  users: z
    .array(z.object({
      email: z
        .string()
        .trim()
        .email('Invalid email format')
        .max(50, 'Email must be less than 50 characters')
        .toLowerCase(),
      password: z
        .string()
        .min(8, 'Password must be at least 8 characters long')
        .max(100, 'Password must be less than 100 characters'),
      designation: z
        .string()
        .trim()
        .min(1, 'Designation is required')
        .max(50, 'Designation must be less than 50 characters'),
      workingHours: workingHoursSchema,
      phoneNumber: z
        .string()
        .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format')
        .optional(),
      department: z
        .string()
        .trim()
        .max(50, 'Department must be less than 50 characters')
        .optional(),
    }))
    .min(1, 'At least one user is required')
    .max(100, 'Cannot import more than 100 users at once'),
  adminId: z
    .string()
    .min(1, 'Admin ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format'),
  sendWelcomeEmail: z
    .boolean()
    .default(true),
});

// User export schema
export const userExportSchema = z.object({
  userIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'))
    .min(1, 'At least one user ID is required')
    .max(100, 'Cannot export more than 100 users at once')
    .optional(),
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
  format: z
    .enum(['csv', 'excel', 'pdf'])
    .default('csv'),
  includeAttendance: z
    .boolean()
    .default(false),
  includeTasks: z
    .boolean()
    .default(false),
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
});

// User face enrollment schema
export const userFaceEnrollmentSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  faceImages: z
    .array(z.string())
    .min(1, 'At least one face image is required')
    .max(10, 'Cannot enroll more than 10 face images at once')
    .describe('Array of base64 encoded face images'),
  forceUpdate: z
    .boolean()
    .default(false)
    .optional(),
});

// User working hours update schema
export const updateUserWorkingHoursSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  workingHours: workingHoursSchema,
  effectiveDate: z
    .date()
    .or(z.string().transform((str) => new Date(str)))
    .refine((date) => !isNaN(date.getTime()), 'Invalid effective date format')
    .optional(),
});

// Export types
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type GetUsersQueryInput = z.infer<typeof getUsersQuerySchema>;
export type UserIdParamInput = z.infer<typeof userIdParamSchema>;
export type UserLoginInput = z.infer<typeof userLoginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateUserProfileInput = z.infer<typeof updateUserProfileSchema>;
export type BulkUserOperationInput = z.infer<typeof bulkUserOperationSchema>;
export type UserStatsQueryInput = z.infer<typeof userStatsQuerySchema>;
export type UserSearchInput = z.infer<typeof userSearchSchema>;
export type UserImportInput = z.infer<typeof userImportSchema>;
export type UserExportInput = z.infer<typeof userExportSchema>;
export type UserFaceEnrollmentInput = z.infer<typeof userFaceEnrollmentSchema>;
export type UpdateUserWorkingHoursInput = z.infer<typeof updateUserWorkingHoursSchema>;
