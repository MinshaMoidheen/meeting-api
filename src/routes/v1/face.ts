import { Router } from 'express';

import { validate } from '@/middlewares/zodValidation';
import authenticate from '@/middlewares/authenticate';

import {
  createFaceSchema,
  updateFaceSchema,
  faceIdParamSchema,
  userIdParamSchema,
  enrollFaceSchema,
  faceVerificationSchema,
  faceRecognitionSchema,
  bulkFaceOperationSchema,
  faceQualityCheckSchema,
  faceEnrollmentStatusSchema,
  faceStatsSchema,
  faceModelUpdateSchema,
  removeFaceByAdminSchema,
} from '@/validations/face';

import createFace from '@/controllers/v1/face/create_face';
import getAllFace from '@/controllers/v1/face/get_all_face';
import getFaceById from '@/controllers/v1/face/get_face_by_id';
import getFaceByUserId from '@/controllers/v1/face/get_face_by_user_id';
import updateFace from '@/controllers/v1/face/update_face';
import deleteFace from '@/controllers/v1/face/delete_face';
import removeFaceByUser from '@/controllers/v1/face/remove_face_by_user';
import removeFaceByAdmin from '@/controllers/v1/face/remove_face_by_admin';
import enrollFace from '@/controllers/v1/face/enroll_face';
import recognizeFace from '@/controllers/v1/face/recognize_face';
import extractEncodings from '@/controllers/v1/face/extract_encodings';
import verifyFace from '@/controllers/v1/face/verify_face';

const router = Router();

// Enroll face - users can enroll their own face, admins can enroll any user's face
router.post(
  '/enroll',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ body: enrollFaceSchema }),
  enrollFace,
);

// Create face record - only admins can create face records
router.post(
  '/',
  authenticate(['admin', 'superadmin']),
  validate({ body: createFaceSchema }),
  createFace,
);

// Get all face records - only admins can view all face records
router.get(
  '/',
  authenticate(['admin', 'superadmin']),
  getAllFace,
);

// Get face by ID - admins can view any face record, users can view their own
router.get(
  '/:faceId',
  authenticate(['admin', 'superadmin', 'user']),
  getFaceById,
);

// Get face by user ID - admins can view any user's face record, users can view their own
router.get(
  '/user/:userId',
  authenticate(['admin', 'superadmin', 'user']),
  getFaceByUserId,
);

// Update face record - only admins can update face records
router.put(
  '/:faceId',
  authenticate(['admin', 'superadmin']),
  validate({ params: faceIdParamSchema, body: updateFaceSchema }),
  updateFace,
);

// Delete face record - only admins can delete face records
router.delete(
  '/:faceId',
  authenticate(['admin', 'superadmin']),
  validate({ params: faceIdParamSchema }),
  deleteFace,
);

// Remove face by user - users can remove their own face
router.delete(
  '/user/remove',
  authenticate('user'),
  removeFaceByUser,
);

// Remove face by admin - admins can remove any user's face
router.delete(
  '/admin/remove',
  authenticate(['admin', 'superadmin']),
  validate({ body: removeFaceByAdminSchema }),
  removeFaceByAdmin,
);

// Additional face routes with new validation schemas
// Face verification - users can verify their own face, admins can verify any face
router.post(
  '/verify',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ body: faceVerificationSchema }),
  verifyFace,
);

// Face recognition - users can recognize their own face, admins can recognize any face
router.post(
  '/recognize',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ body: faceRecognitionSchema }),
  recognizeFace,
);

// Bulk operations - only admins can perform bulk operations
router.post(
  '/bulk',
  authenticate(['admin', 'superadmin']),
  validate({ body: bulkFaceOperationSchema }),
  // Add bulk operations controller here
);

// Face quality check - users can check their own face quality, admins can check any face
router.post(
  '/quality-check',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ body: faceQualityCheckSchema }),
  // Add face quality check controller here
);

// Enrollment status - admins can check any user's enrollment status, users can check their own
router.get(
  '/enrollment-status/:userId',
  authenticate(['admin', 'superadmin', 'user']),
  // Add enrollment status controller here
);

// Face stats - only admins can view face statistics
router.get(
  '/stats',
  authenticate(['admin', 'superadmin']),
  // Add face stats controller here
);

// Face model update - only superadmin can update face models
router.put(
  '/:faceId/model-update',
  authenticate('superadmin'),
  validate({ params: faceIdParamSchema, body: faceModelUpdateSchema }),
  // Add face model update controller here
);

export default router;
