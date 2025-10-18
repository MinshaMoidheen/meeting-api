import { Router } from 'express';
import authenticate from '@/middlewares/authenticate';
import authorize from '@/middlewares/authorize';
import { validate } from '@/middlewares/zodValidation';
import { dashboardQuerySchema, dashboardStatsQuerySchema, dashboardExportQuerySchema } from '@/validations/dashboard';
import { getDashboard } from '@/controllers/v1/dashboard/get_dashboard';
import { getDashboardStats } from '@/controllers/v1/dashboard/get_dashboard_stats';
import { exportDashboard } from '@/controllers/v1/dashboard/export_dashboard';

const router = Router();

// Apply authentication to all dashboard routes
router.use(authenticate);

/**
 * @route GET /api/v1/dashboard
 * @desc Get dashboard data based on user role
 * @access Private (All authenticated users)
 * @query period: 7d | 30d | 90d | custom
 * @query startDate: YYYY-MM-DD (required if period is custom)
 * @query endDate: YYYY-MM-DD (required if period is custom)
 */
router.get(
  '/',
  validate({ query: dashboardQuerySchema }),
  getDashboard
);

/**
 * @route GET /api/v1/dashboard/stats
 * @desc Get detailed dashboard statistics
 * @access Private (All authenticated users)
 * @query startDate: YYYY-MM-DD
 * @query endDate: YYYY-MM-DD
 * @query groupBy: day | week | month
 * @query limit: number (1-100)
 * @query offset: number (>=0)
 */
router.get(
  '/stats',
  validate({ query: dashboardStatsQuerySchema }),
  getDashboardStats
);

/**
 * @route GET /api/v1/dashboard/export
 * @desc Export dashboard data in various formats
 * @access Private (All authenticated users)
 * @query format: pdf | excel | csv
 * @query startDate: YYYY-MM-DD
 * @query endDate: YYYY-MM-DD
 * @query includeCharts: boolean
 * @query includeDetails: boolean
 */
router.get(
  '/export',
  validate({ query: dashboardExportQuerySchema }),
  exportDashboard
);

/**
 * @route GET /api/v1/dashboard/superadmin
 * @desc Get superadmin-specific dashboard data
 * @access Private (SuperAdmin only)
 */
router.get(
  '/superadmin',
  authorize(['superadmin']),
  validate({ query: dashboardQuerySchema }),
  getDashboard
);

/**
 * @route GET /api/v1/dashboard/admin
 * @desc Get admin-specific dashboard data
 * @access Private (Admin only)
 */
router.get(
  '/admin',
  authorize(['admin']),
  validate({ query: dashboardQuerySchema }),
  getDashboard
);

/**
 * @route GET /api/v1/dashboard/user
 * @desc Get user-specific dashboard data
 * @access Private (User only)
 */
router.get(
  '/user',
  authorize(['user']),
  validate({ query: dashboardQuerySchema }),
  getDashboard
);

export default router;
