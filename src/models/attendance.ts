import { Schema, Types, model } from 'mongoose';
import { z } from 'zod';

export interface IAttendanceStatus {
  punchin?: {
    dateAndTime: Date;
  };
  punchout?: {
    dateAndTime: Date;
  };
}

export interface IAttendance {
  userId: Types.ObjectId;
  attendanceCoordinateRef: Types.ObjectId;
  faceRef: Types.ObjectId | null; // Can be null for failed attendance
  attStatus: IAttendanceStatus;
  attDesc: ('late' | 'ontime' | 'halfday' | 'early_punchin' | 'late_punchin' | 'early_punchout' | 'late_punchout' | 'face_not_registered' | 'face_mismatch' | 'face_verification_error' | 'location_out_of_range' | 'validation_failed' | 'admin_punchin' | 'admin_punchout')[];
  punched: boolean; // Flag to indicate if attendance was successfully punched (face detection passed)
  attendanceCount: number; // 1 for ontime, 0.5 for halfday, 0 for failed
  day: number; // Day of month (1-31)
  month: number; // Month (1-12)
  year: number; // Year (e.g., 2024)
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const attendanceStatusSchema = new Schema<IAttendanceStatus>({
  punchin: {
    dateAndTime: {
      type: Date,
    },
  },
  punchout: {
    dateAndTime: {
      type: Date,
    },
  },
}, { _id: false });

const attendanceSchema = new Schema<IAttendance>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    attendanceCoordinateRef: {
      type: Schema.Types.ObjectId,
      ref: 'AttendanceCoordinate',
      required: [true, 'Attendance coordinate reference is required'],
    },
    faceRef: {
      type: Schema.Types.ObjectId,
      ref: 'Face',
      required: false, // Can be null for failed attendance
    },
    attStatus: {
      type: attendanceStatusSchema,
      required: [true, 'Attendance status is required'],
      validate: {
        validator: function(status: IAttendanceStatus): boolean {
          return !!(status.punchin || status.punchout);
        },
        message: 'At least punchin or punchout must be provided',
      },
    },
    attDesc: {
      type: [String],
      required: [true, 'Attendance description is required'],
      enum: {
        values: ['late', 'ontime', 'halfday', 'early_punchin', 'late_punchin', 'early_punchout', 'late_punchout', 'face_not_registered', 'face_mismatch', 'face_verification_error', 'location_out_of_range', 'validation_failed', 'admin_punchin', 'admin_punchout'],
        message: '{VALUE} is not a valid attendance description',
      },
    },
    punched: {
      type: Boolean,
      default: false,
      required: [true, 'Punched status is required'],
    },
    attendanceCount: {
      type: Number,
      default: 0,
      required: [true, 'Attendance count is required'],
      min: [0, 'Attendance count cannot be negative'],
      max: [1, 'Attendance count cannot exceed 1'],
    },
    day: {
      type: Number,
      required: [true, 'Day is required'],
      min: [1, 'Day must be between 1 and 31'],
      max: [31, 'Day must be between 1 and 31'],
    },
    month: {
      type: Number,
      required: [true, 'Month is required'],
      min: [1, 'Month must be between 1 and 12'],
      max: [12, 'Month must be between 1 and 12'],
    },
    year: {
      type: Number,
      required: [true, 'Year is required'],
      min: [2020, 'Year must be 2020 or later'],
      max: [2100, 'Year must be 2100 or earlier'],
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

// Compound index to ensure only one punched attendance per day per user per coordinate
attendanceSchema.index(
  { 
    userId: 1, 
    attendanceCoordinateRef: 1, 
    createdAt: 1 
  },
  { 
    unique: true,
    partialFilterExpression: { 
      isDeleted: { $ne: true },
      punched: true 
    }
  }
);

// Index for monthly attendance queries
attendanceSchema.index(
  { 
    userId: 1, 
    attendanceCoordinateRef: 1, 
    month: 1, 
    year: 1 
  }
);

// Index for daily attendance queries
attendanceSchema.index(
  { 
    userId: 1, 
    attendanceCoordinateRef: 1, 
    day: 1,
    month: 1, 
    year: 1 
  }
);

// Query middleware to exclude soft-deleted records
attendanceSchema.pre(/^find/, function (next) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Zod validation schemas
const attendanceStatusZodSchema = z.object({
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
  attStatus: attendanceStatusZodSchema,
  attDesc: z
    .array(z.enum(['late', 'ontime', 'halfday', 'early_punchin', 'late_punchin', 'early_punchout', 'late_punchout', 'face_not_registered', 'face_mismatch', 'face_verification_error', 'location_out_of_range', 'validation_failed', 'admin_punchin', 'admin_punchout']))
    .min(1, 'At least one attendance description is required'),
  punched: z
    .boolean()
    .default(false)
    .describe('Flag to indicate if attendance was successfully punched'),
  attendanceCount: z
    .number()
    .min(0, 'Attendance count cannot be negative')
    .max(1, 'Attendance count cannot exceed 1')
    .default(0)
    .describe('Attendance count: 1 for ontime, 0.5 for halfday, 0 for failed'),
  day: z
    .number()
    .min(1, 'Day must be between 1 and 31')
    .max(31, 'Day must be between 1 and 31')
    .describe('Day of month (1-31)'),
  month: z
    .number()
    .min(1, 'Month must be between 1 and 12')
    .max(12, 'Month must be between 1 and 12')
    .describe('Month (1-12)'),
  year: z
    .number()
    .min(2020, 'Year must be 2020 or later')
    .max(2100, 'Year must be 2100 or earlier')
    .describe('Year (e.g., 2024)'),
});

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
  attStatus: attendanceStatusZodSchema.optional(),
  attDesc: z
    .array(z.enum(['late', 'ontime', 'halfday', 'early_punchin', 'late_punchin', 'early_punchout', 'late_punchout', 'face_not_registered', 'face_mismatch', 'face_verification_error', 'location_out_of_range', 'validation_failed', 'admin_punchin', 'admin_punchout']))
    .optional(),
  punched: z
    .boolean()
    .optional()
    .describe('Flag to indicate if attendance was successfully punched'),
  attendanceCount: z
    .number()
    .min(0, 'Attendance count cannot be negative')
    .max(1, 'Attendance count cannot exceed 1')
    .optional()
    .describe('Attendance count: 1 for ontime, 0.5 for halfday, 0 for failed'),
  day: z
    .number()
    .min(1, 'Day must be between 1 and 31')
    .max(31, 'Day must be between 1 and 31')
    .optional()
    .describe('Day of month (1-31)'),
  month: z
    .number()
    .min(1, 'Month must be between 1 and 12')
    .max(12, 'Month must be between 1 and 12')
    .optional()
    .describe('Month (1-12)'),
  year: z
    .number()
    .min(2020, 'Year must be 2020 or later')
    .max(2100, 'Year must be 2100 or earlier')
    .optional()
    .describe('Year (e.g., 2024)'),
});

export const getAttendanceQuerySchema = z.object({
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
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
});

export const attendanceIdParamSchema = z.object({
  attendanceId: z
    .string()
    .min(1, 'Attendance ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance ID format'),
});

export const punchAttendanceSchema = z.object({
  faceImage: z
    .string()
    .min(1, 'Face image is required')
    .describe('Base64 encoded face image'),
  latitude: z
    .number()
    .min(-90)
    .max(90)
    .describe('GPS latitude'),
  longitude: z
    .number()
    .min(-180)
    .max(180)
    .describe('GPS longitude'),
  attendanceType: z
    .enum(['punchin', 'punchout'])
    .describe('Type of attendance punch'),
});

export type CreateAttendanceInput = z.infer<typeof createAttendanceSchema>;
export type UpdateAttendanceInput = z.infer<typeof updateAttendanceSchema>;
export type GetAttendanceQueryInput = z.infer<typeof getAttendanceQuerySchema>;
export type AttendanceIdParamInput = z.infer<typeof attendanceIdParamSchema>;
export type PunchAttendanceInput = z.infer<typeof punchAttendanceSchema>;

export default model<IAttendance>('Attendance', attendanceSchema);
