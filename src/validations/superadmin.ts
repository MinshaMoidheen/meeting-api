import { z } from 'zod';

// SuperAdmin validation schemas
export const createSuperAdminSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(50, 'Name must be less than 50 characters'),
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
});

export const superAdminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Invalid email format'),
  password: z
    .string()
    .min(1, 'Password is required'),
});

export const updateSuperAdminSchema = z.object({
  name: z
    .string()
    .trim()
    .max(50, 'Name must be less than 50 characters')
    .optional(),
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
  isActive: z.boolean().optional(),
});

export const getSuperAdminsQuerySchema = z.object({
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

export const superAdminIdParamSchema = z.object({
  superAdminId: z
    .string()
    .min(1, 'SuperAdmin ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid SuperAdmin ID format'),
});

export type CreateSuperAdminInput = z.infer<typeof createSuperAdminSchema>;
export type UpdateSuperAdminInput = z.infer<typeof updateSuperAdminSchema>;
export type GetSuperAdminsQueryInput = z.infer<typeof getSuperAdminsQuerySchema>;
export type SuperAdminIdParamInput = z.infer<typeof superAdminIdParamSchema>;
