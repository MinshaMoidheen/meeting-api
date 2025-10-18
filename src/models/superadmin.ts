import { Schema, Types, model } from 'mongoose';
import bcrypt from 'bcrypt';
import { z } from 'zod';

export interface ISuperAdmin {
  name: string;
  email: string;
  password: string;
  isActive: boolean;
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const superAdminSchema = new Schema<ISuperAdmin>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      maxLength: [50, 'Name must be less than 50 characters'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      maxLength: [50, 'Email must be less than 50 characters'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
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
      ref: 'SuperAdmin',
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  },
);

// Hash password before saving
superAdminSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    next();
    return;
  }
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Query middleware to exclude soft-deleted records
superAdminSchema.pre(/^find/, function (next) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Zod validation schemas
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
  limit: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : 20)
    .refine((val) => val >= 1 && val <= 50, 'Limit must be between 1 and 50'),
  offset: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : 0)
    .refine((val) => val >= 0, 'Offset must be a positive integer'),
});

export const superAdminIdParamSchema = z.object({
  superAdminId: z
    .string()
    .min(1, 'SuperAdmin ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid SuperAdmin ID format'),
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

export type CreateSuperAdminInput = z.infer<typeof createSuperAdminSchema>;
export type UpdateSuperAdminInput = z.infer<typeof updateSuperAdminSchema>;
export type GetSuperAdminsQueryInput = z.infer<typeof getSuperAdminsQuerySchema>;
export type SuperAdminIdParamInput = z.infer<typeof superAdminIdParamSchema>;
export type SuperAdminLoginInput = z.infer<typeof superAdminLoginSchema>;

export default model<ISuperAdmin>('SuperAdmin', superAdminSchema);