import { Router } from 'express';

import authRoutes from '@/routes/v1/auth';
import userRoutes from '@/routes/v1/user';
import adminRoutes from '@/routes/v1/admin';
import taskRoutes from '@/routes/v1/task';
import faceRoutes from '@/routes/v1/face';
import attendanceCoordinateRoutes from '@/routes/v1/attendance_coordinate';
import attendanceRoutes from '@/routes/v1/attendance';
import superAdminRoutes from '@/routes/v1/superadmin';
import eventRoutes from '@/routes/v1/event';
import dashboardRoutes from '@/routes/v1/dashboard';

const router = Router();

router.get('/', (req, res) => {
  res.status(200).json({
    message: 'API is live',
    status: 'ok',
    version: '1.0.0',
    docs: 'https://example.com',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/admins', adminRoutes);
router.use('/tasks', taskRoutes);
router.use('/faces', faceRoutes);
router.use('/attendance-coordinates', attendanceCoordinateRoutes);
router.use('/attendances', attendanceRoutes);
router.use('/superadmin', superAdminRoutes);
router.use('/events', eventRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
