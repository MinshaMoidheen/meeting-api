import { Router } from 'express';

import { validate } from '@/middlewares/zodValidation';
import authenticate from '@/middlewares/authenticate';

import {
  createAttendanceCoordinateSchema,
  updateAttendanceCoordinateSchema,
  attendanceCoordinateIdParamSchema,
} from '@/models/attendance_coordinate';

import {
  locationValidationSchema,
  bulkCoordinateOperationSchema,
  coordinateProximitySearchSchema,
  coordinateStatsSchema,
  importCoordinatesSchema,
} from '@/validations/attendance_coordinate';

import createAttendanceCoordinate from '@/controllers/v1/attendance_coordinate/create_attendance_coordinate';
import getAllAttendanceCoordinate from '@/controllers/v1/attendance_coordinate/get_all_attendance_coordinate';
import getAttendanceCoordinateById from '@/controllers/v1/attendance_coordinate/get_attendance_coordinate_by_id';
import updateAttendanceCoordinate from '@/controllers/v1/attendance_coordinate/update_attendance_coordinate';
import deleteAttendanceCoordinate from '@/controllers/v1/attendance_coordinate/delete_attendance_coordinate';

const router = Router();

// Create attendance coordinate - only admins can create coordinates
router.post(
  '/',
  authenticate(['admin', 'superadmin']),
validate({ body: createAttendanceCoordinateSchema }),
  createAttendanceCoordinate,
);

// Get all attendance coordinates - only admins can view all coordinates
router.get(
  '/',
  authenticate(['admin', 'superadmin']),
  // validate({ query: getAttendanceCoordinatesQuerySchema }),
  getAllAttendanceCoordinate,
);

// Get attendance coordinate by ID - only admins can view coordinate details
router.get(
  '/:attendanceCoordinateId',
  authenticate(['admin', 'superadmin']),
  getAttendanceCoordinateById,
);

// Update attendance coordinate - only admins can update coordinates
router.put(
  '/:attendanceCoordinateId',
  authenticate(['admin', 'superadmin']),
  validate({ params: attendanceCoordinateIdParamSchema, body: updateAttendanceCoordinateSchema }),
  updateAttendanceCoordinate,
);

// Delete attendance coordinate - only admins can delete coordinates
router.delete(
  '/:attendanceCoordinateId',
  authenticate(['admin', 'superadmin']),
  validate({ params: attendanceCoordinateIdParamSchema }),
  deleteAttendanceCoordinate,
);

// Additional attendance coordinate routes with new validation schemas
// Location validation - users can validate their location, admins can validate any location
router.post(
  '/validate-location',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ body: locationValidationSchema }),
  // Add location validation controller here
);

// Bulk operations - only admins can perform bulk operations
router.post(
  '/bulk',
  authenticate(['admin', 'superadmin']),
  validate({ body: bulkCoordinateOperationSchema }),
  // Add bulk operations controller here
);

// Proximity search - users can search near their location, admins can search anywhere
router.get(
  '/search/proximity',
  authenticate(['admin', 'superadmin', 'user']),
  // Add proximity search controller here
);

// Coordinate stats - only admins can view coordinate statistics
router.get(
  '/:attendanceCoordinateId/stats',
  authenticate(['admin', 'superadmin']),
  // Add coordinate stats controller here
);

// Import coordinates - only admins can import coordinates
router.post(
  '/import',
  authenticate(['admin', 'superadmin']),
  validate({ body: importCoordinatesSchema }),
  // Add import coordinates controller here
);

export default router;
