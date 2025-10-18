import { Request, Response } from 'express';
import Admin from '../../../models/admin';
import User from '../../../models/user';
import Task from '../../../models/task';
import Attendance from '../../../models/attendance';
import { logger } from '../../../lib/winston';

export const getDashboardStats = async (req: Request, res: Response) => {
  try {
    // Get counts for all entities
    const [
      totalAdmins,
      totalUsers,
      totalTasks,
      totalAttendance,
      activeAdmins,
      activeUsers,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      todayAttendance,
    ] = await Promise.all([
      // Total counts
      Admin.countDocuments({ isDeleted: { $ne: true } }),
      User.countDocuments({ isDeleted: { $ne: true } }),
      Task.countDocuments({ isDeleted: { $ne: true } }),
      Attendance.countDocuments({ isDeleted: { $ne: true } }),
      
      // Active counts
      Admin.countDocuments({ isDeleted: { $ne: true }, isActive: { $ne: false } }),
      User.countDocuments({ isDeleted: { $ne: true } }),
      
      // Task status counts
      Task.countDocuments({ isDeleted: { $ne: true }, 'tracking.status': 'completed' }),
      Task.countDocuments({ isDeleted: { $ne: true }, 'tracking.status': 'planned' }),
      Task.countDocuments({ isDeleted: { $ne: true }, 'tracking.status': 'inprogress' }),
      
      // Today's attendance
      Attendance.countDocuments({
        isDeleted: { $ne: true },
        createdAt: {
          $gte: new Date(new Date().setHours(0, 0, 0, 0)),
          $lt: new Date(new Date().setHours(23, 59, 59, 999))
        }
      }),
    ]);

    // Get company-wise stats
    const companyStats = await Admin.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: 'refAdmin',
          as: 'users'
        }
      },
      {
        $project: {
          company: 1,
          userCount: { $size: '$users' },
          name: 1,
          email: 1
        }
      },
      { $sort: { userCount: -1 } },
      { $limit: 10 }
    ]);

    // Get recent activity (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentActivity = await Promise.all([
      Admin.countDocuments({
        isDeleted: { $ne: true },
        createdAt: { $gte: sevenDaysAgo }
      }),
      User.countDocuments({
        isDeleted: { $ne: true },
        createdAt: { $gte: sevenDaysAgo }
      }),
      Task.countDocuments({
        isDeleted: { $ne: true },
        createdAt: { $gte: sevenDaysAgo }
      }),
      Attendance.countDocuments({
        isDeleted: { $ne: true },
        createdAt: { $gte: sevenDaysAgo }
      }),
    ]);

    const stats = {
      overview: {
        totalAdmins,
        totalUsers,
        totalTasks,
        totalAttendance,
        activeAdmins,
        activeUsers,
      },
      tasks: {
        completed: completedTasks,
        pending: pendingTasks,
        inProgress: inProgressTasks,
        total: totalTasks,
      },
      attendance: {
        today: todayAttendance,
        total: totalAttendance,
      },
      companyStats,
      recentActivity: {
        newAdmins: recentActivity[0],
        newUsers: recentActivity[1],
        newTasks: recentActivity[2],
        newAttendance: recentActivity[3],
        period: 'Last 7 days'
      }
    };

    logger.info('Super admin viewed dashboard stats');

    res.status(200).json({
      success: true,
      message: 'Dashboard stats retrieved successfully',
      data: stats,
    });
  } catch (error: any) {
    logger.error('Error getting dashboard stats:', error);

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
