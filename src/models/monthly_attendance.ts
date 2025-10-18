import { Schema, Types, model } from 'mongoose';
import { z } from 'zod';

export interface IMonthlyAttendance {
  userId: Types.ObjectId;
  attendanceCoordinateRef: Types.ObjectId;
  month: number; // Month (1-12)
  year: number; // Year (e.g., 2024)
  totalAttendanceDays: number; // Total number of attendance days in the month
  totalAttendanceCount: number; // Sum of attendanceCount values (can be decimal for half days)
  workingDaysInMonth: number; // Total working days in the month (excluding weekends)
  attendancePercentage: number; // (totalAttendanceCount / workingDaysInMonth) * 100
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const monthlyAttendanceSchema = new Schema<IMonthlyAttendance>(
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
    totalAttendanceDays: {
      type: Number,
      default: 0,
      required: [true, 'Total attendance days is required'],
      min: [0, 'Total attendance days cannot be negative'],
    },
    totalAttendanceCount: {
      type: Number,
      default: 0,
      required: [true, 'Total attendance count is required'],
      min: [0, 'Total attendance count cannot be negative'],
    },
    workingDaysInMonth: {
      type: Number,
      required: [true, 'Working days in month is required'],
      min: [1, 'Working days in month must be at least 1'],
      max: [31, 'Working days in month cannot exceed 31'],
    },
    attendancePercentage: {
      type: Number,
      default: 0,
      required: [true, 'Attendance percentage is required'],
      min: [0, 'Attendance percentage cannot be negative'],
      max: [100, 'Attendance percentage cannot exceed 100'],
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

// Compound index to ensure only one monthly attendance record per user per coordinate per month/year
monthlyAttendanceSchema.index(
  { 
    userId: 1, 
    attendanceCoordinateRef: 1, 
    month: 1, 
    year: 1 
  },
  { 
    unique: true,
    partialFilterExpression: { 
      isDeleted: { $ne: true }
    }
  }
);

// Index for querying monthly attendance by user and year
monthlyAttendanceSchema.index(
  { 
    userId: 1, 
    year: 1 
  }
);

// Index for querying monthly attendance by coordinate and year
monthlyAttendanceSchema.index(
  { 
    attendanceCoordinateRef: 1, 
    year: 1 
  }
);

// Query middleware to exclude soft-deleted records
monthlyAttendanceSchema.pre(/^find/, function (next) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Pre-save middleware to calculate attendance percentage
monthlyAttendanceSchema.pre('save', function (next) {
  if (this.workingDaysInMonth > 0) {
    this.attendancePercentage = (this.totalAttendanceCount / this.workingDaysInMonth) * 100;
  } else {
    this.attendancePercentage = 0;
  }
  next();
});

// Helper function to calculate working days in a month
const calculateWorkingDaysInMonth = (month: number, year: number): number => {
  const daysInMonth = new Date(year, month, 0).getDate();
  let workingDays = 0;
  
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month - 1, day);
    const dayOfWeek = date.getDay();
    // Count only weekdays (Monday = 1, Sunday = 0)
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      workingDays++;
    }
  }
  
  return workingDays;
};

// Static method to get or create monthly attendance record
monthlyAttendanceSchema.statics.getOrCreateMonthlyAttendance = async function(
  userId: Types.ObjectId,
  attendanceCoordinateRef: Types.ObjectId,
  month: number,
  year: number
) {
  let monthlyAttendance = await this.findOne({
    userId,
    attendanceCoordinateRef,
    month,
    year,
    isDeleted: { $ne: true }
  });

  if (!monthlyAttendance) {
    const workingDaysInMonth = calculateWorkingDaysInMonth(month, year);
    
    monthlyAttendance = await this.create({
      userId,
      attendanceCoordinateRef,
      month,
      year,
      totalAttendanceDays: 0,
      totalAttendanceCount: 0,
      workingDaysInMonth,
      attendancePercentage: 0
    });
  }

  return monthlyAttendance;
};

// Zod validation schemas
export const createMonthlyAttendanceSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  attendanceCoordinateRef: z
    .string()
    .min(1, 'Attendance coordinate reference is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format'),
  month: z
    .number()
    .min(1, 'Month must be between 1 and 12')
    .max(12, 'Month must be between 1 and 12'),
  year: z
    .number()
    .min(2020, 'Year must be 2020 or later')
    .max(2100, 'Year must be 2100 or earlier'),
  totalAttendanceDays: z
    .number()
    .min(0, 'Total attendance days cannot be negative')
    .default(0),
  totalAttendanceCount: z
    .number()
    .min(0, 'Total attendance count cannot be negative')
    .default(0),
  workingDaysInMonth: z
    .number()
    .min(1, 'Working days in month must be at least 1')
    .max(31, 'Working days in month cannot exceed 31'),
});

export const updateMonthlyAttendanceSchema = z.object({
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
  attendanceCoordinateRef: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format')
    .optional(),
  month: z
    .number()
    .min(1, 'Month must be between 1 and 12')
    .max(12, 'Month must be between 1 and 12')
    .optional(),
  year: z
    .number()
    .min(2020, 'Year must be 2020 or later')
    .max(2100, 'Year must be 2100 or earlier')
    .optional(),
  totalAttendanceDays: z
    .number()
    .min(0, 'Total attendance days cannot be negative')
    .optional(),
  totalAttendanceCount: z
    .number()
    .min(0, 'Total attendance count cannot be negative')
    .optional(),
  workingDaysInMonth: z
    .number()
    .min(1, 'Working days in month must be at least 1')
    .max(31, 'Working days in month cannot exceed 31')
    .optional(),
});

export const getMonthlyAttendanceQuerySchema = z.object({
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
  attendanceCoordinateRef: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid attendance coordinate ID format')
    .optional(),
  month: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : undefined)
    .refine((val) => val === undefined || (val >= 1 && val <= 12), 'Month must be between 1 and 12'),
  year: z
    .string()
    .optional()
    .transform((val) => val ? parseInt(val, 10) : undefined)
    .refine((val) => val === undefined || (val >= 2020 && val <= 2100), 'Year must be between 2020 and 2100'),
});

export type CreateMonthlyAttendanceInput = z.infer<typeof createMonthlyAttendanceSchema>;
export type UpdateMonthlyAttendanceInput = z.infer<typeof updateMonthlyAttendanceSchema>;
export type GetMonthlyAttendanceQueryInput = z.infer<typeof getMonthlyAttendanceQuerySchema>;

export default model<IMonthlyAttendance>('MonthlyAttendance', monthlyAttendanceSchema);
