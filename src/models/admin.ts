import { Schema, Types, model } from 'mongoose';
import bcrypt from 'bcrypt';
import { z } from 'zod';

export interface IWorkingDays {
  monday: boolean;
  tuesday: boolean;
  wednesday: boolean;
  thursday: boolean;
  friday: boolean;
  saturday: boolean;
  sunday: boolean;
}

export interface IAdmin {
  name: string;
  email: string;
  password: string;
  company: string;
  workingDays: IWorkingDays;
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
}

const adminSchema = new Schema<IAdmin>(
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
    company: {
      type: String,
      required: [true, 'Company is required'],
      maxLength: [100, 'Company name must be less than 100 characters'],
      trim: true,
    },
    workingDays: {
      monday: {
        type: Boolean,
        default: true,
      },
      tuesday: {
        type: Boolean,
        default: true,
      },
      wednesday: {
        type: Boolean,
        default: true,
      },
      thursday: {
        type: Boolean,
        default: true,
      },
      friday: {
        type: Boolean,
        default: true,
      },
      saturday: {
        type: Boolean,
        default: false,
      },
      sunday: {
        type: Boolean,
        default: false,
      },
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

// Hash password before saving
adminSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    next();
    return;
  }
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Query middleware to exclude soft-deleted records
adminSchema.pre(/^find/, function (next) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Zod validation schemas
const workingDaysZodSchema = z.object({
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

export const createAdminSchema = z.object({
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
  company: z
    .string()
    .trim()
    .min(1, 'Company is required')
    .max(100, 'Company name must be less than 100 characters'),
  workingDays: workingDaysZodSchema,
});

export const updateAdminSchema = z.object({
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
  company: z
    .string()
    .trim()
    .max(100, 'Company name must be less than 100 characters')
    .optional(),
  workingDays: workingDaysZodSchema.optional(),
});

export const getAdminsQuerySchema = z.object({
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

export const adminIdParamSchema = z.object({
  adminId: z
    .string()
    .min(1, 'Admin ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format'),
});

export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>;
export type GetAdminsQueryInput = z.infer<typeof getAdminsQuerySchema>;
export type AdminIdParamInput = z.infer<typeof adminIdParamSchema>;

export default model<IAdmin>('Admin', adminSchema);
