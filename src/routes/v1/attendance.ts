import { Router } from 'express';

import { validate } from '@/middlewares/zodValidation';
import authenticate from '@/middlewares/authenticate';

import {
  createAttendanceSchema,
  updateAttendanceSchema,
  attendanceIdParamSchema,
  userIdParamSchema,
  punchAttendanceSchema,
  punchinAttendanceSchema,
  punchoutAttendanceSchema,
  bulkAttendanceOperationSchema,
  attendanceStatsQuerySchema,
  attendanceReportSchema,
  manualAttendanceCorrectionSchema,
} from '@/validations/attendance';

import createAttendance from '@/controllers/v1/attendance/create_attendance';
import getAllAttendance from '@/controllers/v1/attendance/get_all_attendance';
import getAttendanceById from '@/controllers/v1/attendance/get_attendance_by_id';
import getTodayAttendanceByUserId from '@/controllers/v1/attendance/get_today_attendance_by_user_id';
import updateAttendance from '@/controllers/v1/attendance/update_attendance';
import deleteAttendance from '@/controllers/v1/attendance/delete_attendance';
import punchAttendance from '@/controllers/v1/attendance/punch_attendance';
import punchinAdminAttendance from '@/controllers/v1/attendance/punchin_admin_attendance';
import punchoutAdminAttendance from '@/controllers/v1/attendance/punchout_admin_attendance';
import getAttendanceStats from '@/controllers/v1/attendance/get_attendance_stats';
import searchAttendance from '@/controllers/v1/attendance/search_attendance';
import generateAttendanceReport from '@/controllers/v1/attendance/generate_attendance_report';

const router = Router();

// Punch attendance route - users can punch their own attendance
router.post(
  '/punch',
  authenticate('user'),
  validate({ body: punchAttendanceSchema }),
  punchAttendance,
);

// Admin punchin route - admins can punch in employee attendance without face/location verification
router.post(
  '/punchin',
  authenticate(['admin', 'superadmin']),
  validate({ body: punchinAttendanceSchema }),
  punchinAdminAttendance,
);

// Admin punchout route - admins can punch out employee attendance without face/location verification
router.post(
  '/punchout',
  authenticate(['admin', 'superadmin']),
  validate({ body: punchoutAttendanceSchema }),
  punchoutAdminAttendance,
);

// Create attendance record - only admins can create attendance records
router.post(
  '/',
  authenticate(['admin', 'superadmin']),
  validate({ body: createAttendanceSchema }),
  createAttendance,
);

// Get attendance statistics - admins can view all stats, users can view their own
router.get(
  '/stats',
  authenticate(['admin', 'superadmin', 'user']),
  getAttendanceStats,
);

// Get all attendance records - admins can view all, users can view their own
router.get(
  '/',
  authenticate(['admin', 'superadmin', 'user']),
  getAllAttendance,
);

// Search attendance records - admins can search all, users can search their own
router.get(
  '/search',
  authenticate(['admin', 'superadmin', 'user']),
  searchAttendance,
);

// Get today's attendance by user ID - admins can view any user's today attendance, users can view their own
router.get(
  '/user/:userId/today',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ params: userIdParamSchema }),
  getTodayAttendanceByUserId,
);

// Attendance report - only admins can generate reports (MUST be before /:attendanceId route)
router.get(
  '/report',
  authenticate(['admin', 'superadmin']),
  validate({ query: attendanceReportSchema }),
  generateAttendanceReport,
);

// Get attendance by ID - admins can view any, users can view their own
router.get(
  '/:attendanceId',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ params: attendanceIdParamSchema }),
  getAttendanceById,
);

// Update attendance record - only admins can update attendance records
router.put(
  '/:attendanceId',
  authenticate(['admin', 'superadmin']),
  validate({ params: attendanceIdParamSchema, body: updateAttendanceSchema }),
  updateAttendance,
);

// Delete attendance record - only admins can delete attendance records
router.delete(
  '/:attendanceId',
  authenticate(['admin', 'superadmin']),
  validate({ params: attendanceIdParamSchema }),
  deleteAttendance,
);

// Additional attendance routes with new validation schemas
// Bulk operations - only admins can perform bulk operations
router.post(
  '/bulk',
  authenticate(['admin', 'superadmin']),
  validate({ body: bulkAttendanceOperationSchema }),
  // Add bulk operations controller here
);

// Manual correction - only admins can correct attendance records
router.post(
  '/:attendanceId/correct',
  authenticate(['admin', 'superadmin']),
  validate({ params: attendanceIdParamSchema, body: manualAttendanceCorrectionSchema }),
  // Add manual correction controller here
);

export default router;
