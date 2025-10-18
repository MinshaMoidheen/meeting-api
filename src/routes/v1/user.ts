import { Router } from 'express';

import authenticate from '@/middlewares/authenticate';
import { validate } from '@/middlewares/zodValidation';
import { validateEmailUniqueness, validateEmailUniquenessUpdate } from '@/middlewares/zodValidation';

import {
  createUserSchema,
  updateUserSchema,
  userIdParamSchema,
  userLoginSchema,
  changePasswordSchema,
  updateUserProfileSchema,
  bulkUserOperationSchema,
  userStatsQuerySchema,
  userSearchSchema,
  userImportSchema,
  userExportSchema,
  userFaceEnrollmentSchema,
  updateUserWorkingHoursSchema,
} from '@/validations/user';

import createUser from '@/controllers/v1/user/create_user';
import getAllUser from '@/controllers/v1/user/get_all_user';
import getUserById from '@/controllers/v1/user/get_user_by_id';
import updateUser from '@/controllers/v1/user/update_user';
import deleteUser from '@/controllers/v1/user/delete_user';

const router = Router();

// User creation - only admins can create users
router.post(
  '/',
  authenticate('admin'),
  validate({ body: createUserSchema }),
  validateEmailUniqueness('user'),
  createUser,
);

// Get all users - admins can view all users, users can view their own data
router.get(
  '/',
  authenticate(['admin', 'superadmin', 'user']),
  // validate({ query: getUsersQuerySchema }),
  getAllUser,
);

// Get user by ID - admins can view any user, users can view their own data
router.get(
  '/:userId',
  authenticate(['admin', 'superadmin', 'user']),
  getUserById,
);

// Update user - admins can update any user, users can update their own data
router.put(
  '/:userId',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ params: userIdParamSchema, body: updateUserSchema }),
  validateEmailUniquenessUpdate('user'),
  updateUser,
);

// Delete user - only admins can delete users
router.delete(
  '/:userId',
  authenticate(['admin', 'superadmin']),
  validate({ params: userIdParamSchema }),
  deleteUser,
);

// Additional user routes with new validation schemas
// User login - public route (no authentication required)
router.post(
  '/login',
  validate({ body: userLoginSchema }),
  // Add login controller here
);

// Change password - only the user themselves can change their password
router.put(
  '/:userId/change-password',
  authenticate('user'),
  validate({ params: userIdParamSchema, body: changePasswordSchema }),
  // Add change password controller here
);

// Update profile - only the user themselves can update their profile
router.put(
  '/:userId/profile',
  authenticate('user'),
  validate({ params: userIdParamSchema, body: updateUserProfileSchema }),
  // Add update profile controller here
);

// Bulk operations - only admins can perform bulk operations
router.post(
  '/bulk',
  authenticate(['admin', 'superadmin']),
  validate({ body: bulkUserOperationSchema }),
  // Add bulk operations controller here
);

// User stats - only admins can view user statistics
router.get(
  '/stats',
  authenticate(['admin', 'superadmin']),
  // Add user stats controller here
);

// User search - only admins can search users
router.get(
  '/search',
  authenticate(['admin', 'superadmin']),
  // Add user search controller here
);

// User import - only admins can import users
router.post(
  '/import',
  authenticate(['admin', 'superadmin']),
  validate({ body: userImportSchema }),
  // Add user import controller here
);

// User export - only admins can export users
router.post(
  '/export',
  authenticate(['admin', 'superadmin']),
  validate({ body: userExportSchema }),
  // Add user export controller here
);

// Face enrollment - users can enroll their own face, admins can enroll any user's face
router.post(
  '/:userId/face-enrollment',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ params: userIdParamSchema, body: userFaceEnrollmentSchema }),
  // Add face enrollment controller here
);

// Update working hours - only admins can update user working hours
router.put(
  '/:userId/working-hours',
  authenticate(['admin', 'superadmin']),
  validate({ params: userIdParamSchema, body: updateUserWorkingHoursSchema }),
  // Add update working hours controller here
);

export default router;
