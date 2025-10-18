import { z } from 'zod';
import { changePasswordSchema } from './user';

// Working days schema
const workingDaysSchema = z.object({
  monday: z.boolean().default(true),
  tuesday: z.boolean().default(true),
  wednesday: z.boolean().default(true),
  thursday: z.boolean().default(true),
  friday: z.boolean().default(true),
  saturday: z.boolean().default(false),
  sunday: z.boolean().default(false),
}).refine(
  (data) => Object.values(data).some(day => day === true),
  {
    message: 'At least one working day must be set to true',
  }
);

// Create admin schema
export const createAdminSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(50, 'Name must be less than 50 characters')
    .regex(/^[a-zA-Z\s]+$/, 'Name can only contain letters and spaces'),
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
    .min(8, 'Password must be at least 8 characters long')
    .max(100, 'Password must be less than 100 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  company: z
    .string()
    .trim()
    .min(1, 'Company is required')
    .max(100, 'Company name must be less than 100 characters')
    .regex(/^[a-zA-Z0-9\s\-&.,]+$/, 'Company name contains invalid characters'),
  workingDays: workingDaysSchema,
});

// Update admin schema
export const updateAdminSchema = z.object({
  name: z
    .string()
    .trim()
    .max(50, 'Name must be less than 50 characters')
    .regex(/^[a-zA-Z\s]+$/, 'Name can only contain letters and spaces')
    .optional(),
  email: z
    .string()
    .trim()
    .email('Invalid email format')
    .max(50, 'Email must be less than 50 characters')
    .toLowerCase()
    .optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(100, 'Password must be less than 100 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character')
    .optional(),
  company: z
    .string()
    .trim()
    .max(100, 'Company name must be less than 100 characters')
    .regex(/^[a-zA-Z0-9\s\-&.,]+$/, 'Company name contains invalid characters')
    .optional(),
  workingDays: workingDaysSchema.optional(),
});

// Get admins query schema
export const getAdminsQuerySchema = z.object({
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
  company: z
    .string()
    .trim()
    .max(100, 'Company filter must be less than 100 characters')
    .optional(),
});

// Admin ID param schema
export const adminIdParamSchema = z.object({
  adminId: z
    .string()
    .min(1, 'Admin ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format'),
});

// Admin login schema
export const adminLoginSchema = z.object({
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


// Admin profile update schema
export const updateAdminProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .max(50, 'Name must be less than 50 characters')
    .regex(/^[a-zA-Z\s]+$/, 'Name can only contain letters and spaces')
    .optional(),
  company: z
    .string()
    .trim()
    .max(100, 'Company name must be less than 100 characters')
    .regex(/^[a-zA-Z0-9\s\-&.,]+$/, 'Company name contains invalid characters')
    .optional(),
  workingDays: workingDaysSchema.optional(),
});

// Bulk admin operations schema
export const bulkAdminOperationSchema = z.object({
  adminIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format'))
    .min(1, 'At least one admin ID is required')
    .max(100, 'Cannot process more than 100 admins at once'),
  operation: z.enum(['delete', 'activate', 'deactivate']),
});

// Admin statistics query schema
export const adminStatsQuerySchema = z.object({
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
  company: z
    .string()
    .trim()
    .max(100, 'Company filter must be less than 100 characters')
    .optional(),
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

// Export types
export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>;
export type GetAdminsQueryInput = z.infer<typeof getAdminsQuerySchema>;
export type AdminIdParamInput = z.infer<typeof adminIdParamSchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type UpdateAdminProfileInput = z.infer<typeof updateAdminProfileSchema>;
export type BulkAdminOperationInput = z.infer<typeof bulkAdminOperationSchema>;
export type AdminStatsQueryInput = z.infer<typeof adminStatsQuerySchema>;

// Re-export changePasswordSchema from user validations
export { changePasswordSchema };
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
