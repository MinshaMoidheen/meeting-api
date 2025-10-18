import { Schema, Types, model } from 'mongoose';
import { z } from 'zod';

export interface IFace {
  userId: Types.ObjectId;
  faceData?: number[]; // Optional: Face descriptor array (128-dimensional float array) for local processing
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
}

const faceSchema = new Schema<IFace>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    faceData: {
      type: [Number],
      required: false, // Optional: for local processing
      validate: {
        validator: function(v: number[]) {
          if (!v) return true; // Optional field
          return Array.isArray(v) && v.length === 128 && v.every(n => typeof n === 'number' && !isNaN(n));
        },
        message: 'Face data must be a 128-dimensional array of numbers'
      }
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

// Compound unique index: userId + isDeleted (only when isDeleted is false)
faceSchema.index(
  { userId: 1, isDeleted: 1 },
  { 
    unique: true, 
    partialFilterExpression: { isDeleted: { $ne: true } },
    name: 'userId_isDeleted_unique'
  }
);

// Query middleware to exclude soft-deleted records
faceSchema.pre(/^find/, function (next) {
  const query = this as any;
  if (!query.getQuery().includeDeleted) {
    query.where({ isDeleted: { $ne: true } });
  }
  next();
});

// Zod validation schemas
export const createFaceSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  faceData: z
    .array(z.number())
    .length(128, 'Face data must be exactly 128 dimensions')
    .describe('Face descriptor array (128-dimensional float array)')
    .optional(),
});

export const updateFaceSchema = z.object({
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
  faceData: z
    .array(z.number())
    .length(128, 'Face data must be exactly 128 dimensions')
    .describe('Face descriptor array (128-dimensional float array)')
    .optional(),
});

export const getFacesQuerySchema = z.object({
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

export const faceIdParamSchema = z.object({
  faceId: z
    .string()
    .min(1, 'Face ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid face ID format'),
});

export const enrollFaceSchema = z.object({
  faceImages: z
    .array(z.string())
    .min(1, 'At least one face image is required')
    .describe('Array of base64 encoded face images'),
});

export type CreateFaceInput = z.infer<typeof createFaceSchema>;
export type UpdateFaceInput = z.infer<typeof updateFaceSchema>;
export type GetFacesQueryInput = z.infer<typeof getFacesQuerySchema>;
export type FaceIdParamInput = z.infer<typeof faceIdParamSchema>;
export type EnrollFaceInput = z.infer<typeof enrollFaceSchema>;

export default model<IFace>('Face', faceSchema);
