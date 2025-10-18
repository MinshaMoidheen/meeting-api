import { Router } from 'express';

import authenticate from '@/middlewares/authenticate';
import { validate } from '@/middlewares/zodValidation';
import { validateEmailUniqueness, validateEmailUniquenessUpdate } from '@/middlewares/zodValidation';

import {
  createAdminSchema,
  updateAdminSchema,
  adminIdParamSchema,
  adminLoginSchema,
  changePasswordSchema,
  updateAdminProfileSchema,
  bulkAdminOperationSchema,
  adminStatsQuerySchema,
} from '@/validations/admin';

import createAdmin from '@/controllers/v1/admin/create_admin';
import getAllAdmin from '@/controllers/v1/admin/get_all_admin';
import getAdminById from '@/controllers/v1/admin/get_admin_by_id';
import updateAdmin from '@/controllers/v1/admin/update_admin';
import deleteAdmin from '@/controllers/v1/admin/delete_admin';
import getUsersByAdmin from '@/controllers/v1/admin/get_users_by_admin';
import getAttendanceByAdmin from '@/controllers/v1/admin/get_attendance_by_admin';
import getAttendanceStatsByAdmin from '@/controllers/v1/admin/get_attendance_stats_by_admin';
import getTodayAttendanceByAdmin from '@/controllers/v1/admin/get_today_attendance_by_admin';
import getUserAttendanceByAdmin from '@/controllers/v1/admin/get_user_attendance_by_admin';

const router = Router();

// Admin creation - only superadmin can create admins
router.post(
  '/',
  validate({ body: createAdminSchema }),
  validateEmailUniqueness('admin'),
  createAdmin,
);

// Get all admins - only superadmin can view all admins
router.get(
  '/',
  authenticate('superadmin'),
  getAllAdmin,
);

// Get admin by ID - only superadmin can view admin details
router.get(
  '/:adminId',
  authenticate('superadmin'),
  getAdminById,
);

// Update admin - only superadmin can update admins
router.put(
  '/:adminId',
  authenticate('superadmin'),
  validate({ params: adminIdParamSchema, body: updateAdminSchema }),
  validateEmailUniquenessUpdate('admin'),
  updateAdmin,
);

// Delete admin - only superadmin can delete admins
router.delete(
  '/:adminId',
  authenticate('superadmin'),
  validate({ params: adminIdParamSchema }),
  deleteAdmin,
);

// Additional admin routes with new validation schemas
// Admin login - public route (no authentication required)
router.post(
  '/login',
  validate({ body: adminLoginSchema }),
  // Add admin login controller here
);

// Change password - only the admin themselves can change their password
router.put(
  '/:adminId/change-password',
  authenticate('admin'),
  validate({ params: adminIdParamSchema, body: changePasswordSchema }),
  // Add change password controller here
);

// Update profile - only the admin themselves can update their profile
router.put(
  '/:adminId/profile',
  authenticate('admin'),
  validate({ params: adminIdParamSchema, body: updateAdminProfileSchema }),
  // Add update profile controller here
);

// Bulk operations - only superadmin can perform bulk operations
router.post(
  '/bulk',
  authenticate('superadmin'),
  validate({ body: bulkAdminOperationSchema }),
  // Add bulk operations controller here
);

// Admin stats - only superadmin can view admin statistics
router.get(
  '/stats',
  authenticate('superadmin'),
  // Add admin stats controller here
);

// Admin-specific routes - only admin can access their own data
// Get users for this admin
router.get(
  '/my/users',
  authenticate('admin'),
  getUsersByAdmin,
);

// Get attendance for this admin's users
router.get(
  '/my/attendance',
  authenticate('admin'),
  getAttendanceByAdmin,
);

// Get attendance statistics for this admin's users
router.get(
  '/my/attendance/stats',
  authenticate('admin'),
  getAttendanceStatsByAdmin,
);

// Get today's attendance for this admin's users
router.get(
  '/my/attendance/today',
  authenticate('admin'),
  getTodayAttendanceByAdmin,
);

// Get specific user's attendance for this admin
router.get(
  '/my/users/:userId/attendance',
  authenticate('admin'),
  getUserAttendanceByAdmin,
);

export default router;
