import { Router } from 'express';
import { createSuperAdmin } from '../../controllers/v1/superadmin/create_superadmin';
import { loginSuperAdmin } from '../../controllers/v1/superadmin/login_superadmin';
import { getAllAdmins } from '../../controllers/v1/superadmin/get_all_admins';
import { getAllUsers } from '../../controllers/v1/superadmin/get_all_users';
import { getAllTasks } from '../../controllers/v1/superadmin/get_all_tasks';
import { getAllAttendance } from '../../controllers/v1/superadmin/get_all_attendance';
import { getDashboardStats } from '../../controllers/v1/superadmin/get_dashboard_stats';
import { getUsersByAdmin } from '../../controllers/v1/superadmin/get_users_by_admin';
import { getTasksByAdmin } from '../../controllers/v1/superadmin/get_tasks_by_admin';
import authenticate from '../../middlewares/authenticate';
import { validate } from '../../middlewares/zodValidation';
import { createSuperAdminSchema, superAdminLoginSchema } from '../../validations/superadmin';
import { adminIdParamSchema } from '../../validations/admin';

const router = Router();

// Public routes (no authentication required)
router.post('/create', validate({ body: createSuperAdminSchema }), createSuperAdmin);
router.post('/login', validate({ body: superAdminLoginSchema }), loginSuperAdmin);

// Protected routes (require super admin authentication)
// Dashboard and overview routes
router.get('/dashboard/stats', authenticate('superadmin'), getDashboardStats);

// Get all data routes - only superadmin can access
router.get('/admins', authenticate('superadmin'), getAllAdmins);
router.get('/users', authenticate('superadmin'), getAllUsers);
router.get('/tasks', authenticate('superadmin'), getAllTasks);
router.get('/attendance', authenticate('superadmin'), getAllAttendance);

// Get data by admin routes - only superadmin can access
router.get('/admins/:adminId/users', authenticate('superadmin'), validate({ params: adminIdParamSchema }), getUsersByAdmin);
router.get('/admins/:adminId/tasks', authenticate('superadmin'), validate({ params: adminIdParamSchema }), getTasksByAdmin);

export default router;
