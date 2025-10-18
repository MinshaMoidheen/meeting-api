import { Schema, Types, model } from 'mongoose';
import bcrypt from 'bcrypt';
import { z } from 'zod';

export interface IWorkingHours {
  punchin: {
    from: string;
    to: string;
  };
  punchout: {
    from: string;
    to: string;
  };
}

export interface IUser {
  email: string;
  password: string;
  refAdmin: Types.ObjectId;
  designation: string;
  workingHours: IWorkingHours;
  attendanceCoordinateId?: Types.ObjectId;
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
}

const workingHoursSchema = new Schema<IWorkingHours>({
  punchin: {
    from: {
      type: String,
      required: [true, 'Punch in from time is required'],
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'],
    },
    to: {
      type: String,
      required: [true, 'Punch in to time is required'],
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'],
    },
  },
  punchout: {
    from: {
      type: String,
      required: [true, 'Punch out from time is required'],
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'],
    },
    to: {
      type: String,
      required: [true, 'Punch out to time is required'],
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'],
    },
  },
}, { _id: false });

const userSchema = new Schema<IUser>(
  {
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
    refAdmin: {
      type: Schema.Types.ObjectId,
      ref: 'Admin',
      required: [true, 'Admin reference is required'],
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      maxLength: [50, 'Designation must be less than 50 characters'],
      uppercase: true,
      trim: true,
    },
    workingHours: {
      type: workingHoursSchema,
      required: [true, 'Working hours are required'],
    },
    attendanceCoordinateId: {
      type: Schema.Types.ObjectId,
      ref: 'AttendanceCoordinate',
      required: false,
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
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    next();
    return;
  }
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Query middleware to exclude soft-deleted records
userSchema.pre(/^find/, function (next) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Zod validation schemas
const workingHoursZodSchema = z.object({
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
  workingHours: workingHoursZodSchema,
  attendanceCoordinateId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format')
    .optional(),
  faceImages: z
    .array(z.string())
    .optional()
    .describe('Base64 encoded face images'),
});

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
  workingHours: workingHoursZodSchema.optional(),
});

export const getUsersQuerySchema = z.object({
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

export const userIdParamSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type GetUsersQueryInput = z.infer<typeof getUsersQuerySchema>;
export type UserIdParamInput = z.infer<typeof userIdParamSchema>;

export default model<IUser>('User', userSchema);