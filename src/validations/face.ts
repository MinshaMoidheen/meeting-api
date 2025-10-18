import { z } from 'zod';

// Create face schema
export const createFaceSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  faceId: z
    .string()
    .min(1, 'Face ID is required')
    .describe('Face ID from face recognition API'),
  faceData: z
    .array(z.number())
    .length(128, 'Face data must be exactly 128 dimensions')
    .describe('Face descriptor array (128-dimensional float array)')
    .optional(),
  quality: z
    .number()
    .min(0, 'Quality must be between 0 and 1')
    .max(1, 'Quality must be between 0 and 1')
    .optional()
    .describe('Face image quality score'),
  metadata: z.object({
    imageFormat: z
      .enum(['jpeg', 'png', 'webp'])
      .optional(),
    imageSize: z
      .number()
      .min(1, 'Image size must be positive')
      .optional(),
    faceCount: z
      .number()
      .min(1, 'Face count must be at least 1')
      .max(1, 'Only one face should be detected')
      .optional(),
    confidence: z
      .number()
      .min(0, 'Confidence must be between 0 and 1')
      .max(1, 'Confidence must be between 0 and 1')
      .optional(),
  }).optional(),
});

// Update face schema
export const updateFaceSchema = z.object({
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
  faceId: z
    .string()
    .min(1, 'Face ID is required')
    .describe('Face ID from face recognition API')
    .optional(),
  faceData: z
    .array(z.number())
    .length(128, 'Face data must be exactly 128 dimensions')
    .describe('Face descriptor array (128-dimensional float array)')
    .optional(),
  quality: z
    .number()
    .min(0, 'Quality must be between 0 and 1')
    .max(1, 'Quality must be between 0 and 1')
    .optional(),
  metadata: z.object({
    imageFormat: z
      .enum(['jpeg', 'png', 'webp'])
      .optional(),
    imageSize: z
      .number()
      .min(1, 'Image size must be positive')
      .optional(),
    faceCount: z
      .number()
      .min(1, 'Face count must be at least 1')
      .max(1, 'Only one face should be detected')
      .optional(),
    confidence: z
      .number()
      .min(0, 'Confidence must be between 0 and 1')
      .max(1, 'Confidence must be between 0 and 1')
      .optional(),
  }).optional(),
});

// Get faces query schema
export const getFacesQuerySchema = z.object({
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
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format')
    .optional(),
  minQuality: z
    .string()
    .optional()
    .transform((val) => val ? parseFloat(val) : undefined)
    .refine((val) => !val || (val >= 0 && val <= 1), 'Minimum quality must be between 0 and 1'),
  hasMetadata: z
    .string()
    .optional()
    .transform((val) => val === 'true' ? true : val === 'false' ? false : undefined),
});

// Face ID param schema
export const faceIdParamSchema = z.object({
  faceId: z
    .string()
    .min(1, 'Face ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid face ID format'),
});

// User ID param schema
export const userIdParamSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
});

// Enroll face schema - now handles file uploads
export const enrollFaceSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  image: z
    .string()
    .min(1, 'Face image is required')
    .describe('Base64 encoded face image for enrollment')
    .optional(),
  options: z.object({
    minQuality: z
      .number()
      .min(0, 'Minimum quality must be between 0 and 1')
      .max(1, 'Minimum quality must be between 0 and 1')
      .default(0.7),
    maxImages: z
      .number()
      .min(1, 'Maximum images must be at least 1')
      .max(10, 'Maximum images cannot exceed 10')
      .default(5),
    requireMultipleAngles: z
      .boolean()
      .default(true),
    validateFaceCount: z
      .boolean()
      .default(true),
  }).optional(),
});

// Face verification schema
export const faceVerificationSchema = z.object({
  faceImage: z
    .string()
    .min(1, 'Face image is required')
    .describe('Base64 encoded face image for verification'),
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  threshold: z
    .number()
    .min(0, 'Threshold must be between 0 and 1')
    .max(1, 'Threshold must be between 0 and 1')
    .default(0.8)
    .optional(),
  returnConfidence: z
    .boolean()
    .default(true)
    .optional(),
});

// Face recognition schema (find user by face)
export const faceRecognitionSchema = z.object({
  faceImage: z
    .string()
    .min(1, 'Face image is required')
    .describe('Base64 encoded face image for recognition'),
  threshold: z
    .number()
    .min(0, 'Threshold must be between 0 and 1')
    .max(1, 'Threshold must be between 0 and 1')
    .default(0.8)
    .optional(),
  maxResults: z
    .number()
    .min(1, 'Maximum results must be at least 1')
    .max(10, 'Maximum results cannot exceed 10')
    .default(5)
    .optional(),
  adminId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid admin ID format')
    .optional(),
});

// Face encoding extraction schema
export const faceEncodingExtractionSchema = z.object({
  faceImage: z
    .string()
    .min(1, 'Face image is required')
    .describe('Base64 encoded face image for encoding extraction'),
});

// Bulk face operations schema
export const bulkFaceOperationSchema = z.object({
  faceIds: z
    .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid face ID format'))
    .min(1, 'At least one face ID is required')
    .max(50, 'Cannot process more than 50 face records at once'),
  operation: z.enum(['delete', 'reprocess', 'quality_check']),
  options: z.object({
    minQuality: z
      .number()
      .min(0, 'Minimum quality must be between 0 and 1')
      .max(1, 'Minimum quality must be between 0 and 1')
      .optional(),
    forceReprocess: z
      .boolean()
      .default(false)
      .optional(),
  }).optional(),
});

// Face quality check schema
export const faceQualityCheckSchema = z.object({
  faceImage: z
    .string()
    .min(1, 'Face image is required')
    .describe('Base64 encoded face image for quality check'),
  checks: z.object({
    blurDetection: z
      .boolean()
      .default(true),
    brightnessCheck: z
      .boolean()
      .default(true),
    faceSizeCheck: z
      .boolean()
      .default(true),
    angleCheck: z
      .boolean()
      .default(true),
    multipleFaceCheck: z
      .boolean()
      .default(true),
  }).optional(),
});

// Face enrollment status schema
export const faceEnrollmentStatusSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  includeDetails: z
    .boolean()
    .default(false)
    .optional(),
});

// Face statistics schema
export const faceStatsSchema = z.object({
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
    .enum(['day', 'week', 'month'])
    .default('day'),
  includeQualityMetrics: z
    .boolean()
    .default(true),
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

// Face model update schema
export const faceModelUpdateSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  newFaceImages: z
    .array(z.string())
    .min(1, 'At least one new face image is required')
    .max(5, 'Cannot add more than 5 new face images at once'),
  replaceExisting: z
    .boolean()
    .default(false),
  minQuality: z
    .number()
    .min(0, 'Minimum quality must be between 0 and 1')
    .max(1, 'Minimum quality must be between 0 and 1')
    .default(0.7)
    .optional(),
});

// Admin remove face schema
export const removeFaceByAdminSchema = z.object({
  userId: z
    .string()
    .min(1, 'User ID is required')
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  reason: z
    .string()
    .trim()
    .max(500, 'Reason must be less than 500 characters')
    .optional(),
});

// Export types
export type CreateFaceInput = z.infer<typeof createFaceSchema>;
export type UpdateFaceInput = z.infer<typeof updateFaceSchema>;
export type GetFacesQueryInput = z.infer<typeof getFacesQuerySchema>;
export type FaceIdParamInput = z.infer<typeof faceIdParamSchema>;
export type UserIdParamInput = z.infer<typeof userIdParamSchema>;
export type EnrollFaceInput = z.infer<typeof enrollFaceSchema>;
export type FaceVerificationInput = z.infer<typeof faceVerificationSchema>;
export type FaceRecognitionInput = z.infer<typeof faceRecognitionSchema>;
export type BulkFaceOperationInput = z.infer<typeof bulkFaceOperationSchema>;
export type FaceQualityCheckInput = z.infer<typeof faceQualityCheckSchema>;
export type FaceEnrollmentStatusInput = z.infer<typeof faceEnrollmentStatusSchema>;
export type FaceStatsInput = z.infer<typeof faceStatsSchema>;
export type FaceModelUpdateInput = z.infer<typeof faceModelUpdateSchema>;
export type RemoveFaceByAdminInput = z.infer<typeof removeFaceByAdminSchema>;