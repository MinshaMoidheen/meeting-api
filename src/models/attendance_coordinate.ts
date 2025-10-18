import { Schema, Types, model } from 'mongoose';
import { z } from 'zod';

export interface IAttendanceCoordinate {
  desc: string;
  longitude: number; // longitude
  latitude: number;
  adminId: Types.ObjectId;
  radius: number; // in meters
  workingHours?: {
    punchInStart: string; // Format: "HH:MM" (e.g., "09:00")
    punchInEnd: string;   // Format: "HH:MM" (e.g., "10:00")
    punchOutStart: string; // Format: "HH:MM" (e.g., "17:00")
    punchOutEnd: string;   // Format: "HH:MM" (e.g., "18:00")
  };
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
}

const attendanceCoordinateSchema = new Schema<IAttendanceCoordinate>(
  {
    desc: {
      type: String,
      required: [true, 'Description is required'],
      maxLength: [200, 'Description must be less than 200 characters'],
      trim: true,
    },
    longitude: {
      type: Number,
      required: [true, 'Longitude is required'],
      min: [-180, 'Longitude must be between -180 and 180'],
      max: [180, 'Longitude must be between -180 and 180'],
    },
    latitude: {
      type: Number,
      required: [true, 'Latitude is required'],
      min: [-90, 'Latitude must be between -90 and 90'],
      max: [90, 'Latitude must be between -90 and 90'],
    },
    adminId: {
      type: Schema.Types.ObjectId,
      ref: 'Admin',
      required: [true, 'Admin ID is required'],
    },
    radius: {
      type: Number,
      required: [true, 'Radius is required'],
      min: [1, 'Radius must be at least 1 meter'],
      max: [10000, 'Radius cannot exceed 10000 meters'],
    },
    workingHours: {
      punchInStart: {
        type: String,
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM'],
        default: '09:00',
      },
      punchInEnd: {
        type: String,
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM'],
        default: '10:00',
      },
      punchOutStart: {
        type: String,
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM'],
        default: '17:00',
      },
      punchOutEnd: {
        type: String,
        match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM'],
        default: '18:00',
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

// Query middleware to exclude soft-deleted records
attendanceCoordinateSchema.pre(/^find/, function (next) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Zod validation schemas
export const createAttendanceCoordinateSchema = z.object({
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
  adminId: z
    .string()
    .min(1, 'Admin ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format'),
  radius: z
    .number()
    .min(1, 'Radius must be at least 1 meter')
    .max(10000, 'Radius cannot exceed 10000 meters'),
  workingHours: z.object({
    punchInStart: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM')
      .optional(),
    punchInEnd: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM')
      .optional(),
    punchOutStart: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM')
      .optional(),
    punchOutEnd: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM')
      .optional(),
  }).optional(),
});

export const updateAttendanceCoordinateSchema = z.object({
  desc: z
    .string()
    .trim()
    .max(200, 'Description must be less than 200 characters')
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
  workingHours: z.object({
    punchInStart: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM')
      .optional(),
    punchInEnd: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM')
      .optional(),
    punchOutStart: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM')
      .optional(),
    punchOutEnd: z
      .string()
      .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format. Use HH:MM')
      .optional(),
  }).optional(),
});

export const getAttendanceCoordinatesQuerySchema = z.object({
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
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
});

export const attendanceCoordinateIdParamSchema = z.object({
  attendanceCoordinateId: z
    .string()
    .min(1, 'Attendance coordinate ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format'),
});

export type CreateAttendanceCoordinateInput = z.infer<typeof createAttendanceCoordinateSchema>;
export type UpdateAttendanceCoordinateInput = z.infer<typeof updateAttendanceCoordinateSchema>;
export type GetAttendanceCoordinatesQueryInput = z.infer<typeof getAttendanceCoordinatesQuerySchema>;
export type AttendanceCoordinateIdParamInput = z.infer<typeof attendanceCoordinateIdParamSchema>;

export default model<IAttendanceCoordinate>('AttendanceCoordinate', attendanceCoordinateSchema);
