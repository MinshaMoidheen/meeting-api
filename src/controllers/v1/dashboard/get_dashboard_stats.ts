import { Request, Response } from 'express';
import { logger } from '@/lib/winston';
import Admin from '@/models/admin';
import User from '@/models/user';
import Attendance from '@/models/attendance';
import Task from '@/models/task';
import Event from '@/models/event';
import Face from '@/models/face';
import MonthlyAttendance from '@/models/monthly_attendance';
import { dashboardStatsQuerySchema } from '@/validations/dashboard';

interface DashboardStatsRequest extends Request {
  userId?: any;
  userRole?: string;
}

export const getDashboardStats = async (req: DashboardStatsRequest, res: Response): Promise<void> => {
  try {
    const { userId, userRole } = req;
    
    if (!userId || !userRole) {
      res.status(401).json({
        success: false,
        message: 'User authentication required',
      });
      return;
    }

    // Validate query parameters
    const validationResult = dashboardStatsQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid query parameters',
        errors: validationResult.error.issues,
      });
      return;
    }

    const { startDate, endDate, groupBy, limit, offset } = validationResult.data;

    // Calculate date range
    let dateFilter: any = {};
    if (startDate && endDate) {
      dateFilter = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    } else {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      dateFilter = {
        $gte: thirtyDaysAgo,
        $lte: new Date()
      };
    }

    let statsData: any = {};

    switch (userRole) {
      case 'superadmin':
        statsData = await getSuperAdminStats(dateFilter, groupBy, limit, offset);
        break;
      case 'admin':
        statsData = await getAdminStats(userId, dateFilter, groupBy, limit, offset);
        break;
      case 'user':
        statsData = await getUserStats(userId, dateFilter, groupBy, limit, offset);
        break;
      default:
        res.status(403).json({
          success: false,
          message: 'Invalid user role',
        });
        return;
    }

    res.status(200).json({
      success: true,
      message: 'Dashboard statistics retrieved successfully',
      data: {
        ...statsData,
        dateRange: {
          start: dateFilter.$gte,
          end: dateFilter.$lte
        },
        groupBy,
        pagination: {
          limit,
          offset
        }
      }
    });

    logger.info('Dashboard statistics retrieved successfully', {
      userId,
      userRole,
      groupBy,
      dateRange: { start: dateFilter.$gte, end: dateFilter.$lte }
    });

  } catch (error: any) {
    logger.error('Error getting dashboard statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

// SuperAdmin Statistics
async function getSuperAdminStats(dateFilter: any, groupBy: string, limit: number, offset: number) {
  const [
    // System overview
    systemOverview,
    
    // Company performance
    companyPerformance,
    
    // User activity trends
    userActivityTrends,
    
    // Attendance analytics
    attendanceAnalytics,
    
    // Task analytics
    taskAnalytics,
    
    // Event analytics
    eventAnalytics,
    
    // System health metrics
    systemHealthMetrics,
    
    // Top performing companies
    topPerformingCompanies,
    
    // Recent activities
    recentActivities
  ] = await Promise.all([
    getSystemOverview(dateFilter),
    getCompanyPerformance(dateFilter),
    getUserActivityTrends(dateFilter, groupBy),
    getAttendanceAnalytics(dateFilter, groupBy),
    getTaskAnalytics(dateFilter, groupBy),
    getEventAnalytics(dateFilter, groupBy),
    getSystemHealthMetrics(),
    getTopPerformingCompanies(limit, offset),
    getRecentActivities(limit, offset)
  ]);

  return {
    systemOverview,
    companyPerformance,
    userActivityTrends,
    attendanceAnalytics,
    taskAnalytics,
    eventAnalytics,
    systemHealthMetrics,
    topPerformingCompanies,
    recentActivities
  };
}

// Admin Statistics
async function getAdminStats(adminId: string, dateFilter: any, groupBy: string, limit: number, offset: number) {
  // Get all users under this admin
  const adminUsers = await User.find({ 
    refAdmin: adminId, 
    isDeleted: { $ne: true } 
  }).select('_id email designation').lean();
  
  const userIds = adminUsers.map(user => user._id.toString());

  const [
    // Team overview
    teamOverview,
    
    // Attendance analytics
    attendanceAnalytics,
    
    // Task analytics
    taskAnalytics,
    
    // User performance
    userPerformance,
    
    // Daily trends
    dailyTrends,
    
    // Monthly summary
    monthlySummary,
    
    // Recent activities
    recentActivities,
    
    // Team productivity metrics
    teamProductivityMetrics
  ] = await Promise.all([
    getTeamOverview(userIds, dateFilter),
    getTeamAttendanceAnalytics(userIds, dateFilter, groupBy),
    getTeamTaskAnalytics(userIds, dateFilter, groupBy),
    getUserPerformanceMetrics(userIds, dateFilter, limit, offset),
    getDailyTrends(userIds, dateFilter),
    getTeamMonthlySummary(userIds, dateFilter),
    getTeamRecentActivities(userIds, adminId, limit, offset),
    getTeamProductivityMetrics(userIds, dateFilter)
  ]);

  return {
    teamOverview,
    attendanceAnalytics,
    taskAnalytics,
    userPerformance,
    dailyTrends,
    monthlySummary,
    recentActivities,
    teamProductivityMetrics
  };
}

// User Statistics
async function getUserStats(userId: string, dateFilter: any, groupBy: string, limit: number, offset: number) {
  const [
    // Personal overview
    personalOverview,
    
    // Attendance analytics
    attendanceAnalytics,
    
    // Task analytics
    taskAnalytics,
    
    // Performance metrics
    performanceMetrics,
    
    // Monthly trends
    monthlyTrends,
    
    // Recent activities
    recentActivities,
    
    // Goal tracking
    goalTracking
  ] = await Promise.all([
    getPersonalOverview(userId, dateFilter),
    getPersonalAttendanceAnalytics(userId, dateFilter, groupBy),
    getPersonalTaskAnalytics(userId, dateFilter, groupBy),
    getPersonalPerformanceMetrics(userId, dateFilter),
    getPersonalMonthlyTrends(userId, dateFilter),
    getPersonalRecentActivities(userId, limit, offset),
    getPersonalGoalTracking(userId, dateFilter)
  ]);

  return {
    personalOverview,
    attendanceAnalytics,
    taskAnalytics,
    performanceMetrics,
    monthlyTrends,
    recentActivities,
    goalTracking
  };
}

// Helper functions for SuperAdmin stats
async function getSystemOverview(dateFilter: any) {
  const [
    totalAdmins,
    totalUsers,
    totalTasks,
    totalAttendance,
    totalEvents,
    activeUsers,
    completedTasks,
    todayAttendance
  ] = await Promise.all([
    Admin.countDocuments({ isDeleted: { $ne: true } }),
    User.countDocuments({ isDeleted: { $ne: true } }),
    Task.countDocuments({ isDeleted: { $ne: true } }),
    Attendance.countDocuments({ isDeleted: { $ne: true }, createdAt: dateFilter }),
    Event.countDocuments({ isDeleted: { $ne: true } }),
    User.countDocuments({ isDeleted: { $ne: true } }),
    Task.countDocuments({ isDeleted: { $ne: true }, 'tracking.status': 'completed' }),
    Attendance.countDocuments({
      isDeleted: { $ne: true },
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    })
  ]);

  return {
    totalAdmins,
    totalUsers,
    totalTasks,
    totalAttendance,
    totalEvents,
    activeUsers,
    completedTasks,
    todayAttendance,
    completionRate: totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(2) : 0
  };
}

async function getCompanyPerformance(dateFilter: any) {
  return await Admin.aggregate([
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
      $lookup: {
        from: 'attendances',
        localField: 'users._id',
        foreignField: 'userId',
        as: 'attendance'
      }
    },
    {
      $project: {
        company: 1,
        name: 1,
        userCount: { $size: '$users' },
        attendanceCount: { $size: '$attendance' },
        averageAttendance: {
          $cond: [
            { $gt: [{ $size: '$users' }, 0] },
            { $divide: [{ $size: '$attendance' }, { $size: '$users' }] },
            0
          ]
        }
      }
    },
    { $sort: { averageAttendance: -1 } },
    { $limit: 10 }
  ]);
}

async function getUserActivityTrends(dateFilter: any, groupBy: string) {
  let groupQuery: any = {};
  
  if (groupBy === 'day') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' },
        day: { $dayOfMonth: '$createdAt' }
      }
    };
  } else if (groupBy === 'week') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        week: { $week: '$createdAt' }
      }
    };
  } else {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' }
      }
    };
  }

  return await User.aggregate([
    { $match: { isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $group: { ...groupQuery, count: { $sum: 1 } } },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getAttendanceAnalytics(dateFilter: any, groupBy: string) {
  let groupQuery: any = {};
  
  if (groupBy === 'day') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' },
        day: { $dayOfMonth: '$createdAt' }
      }
    };
  } else if (groupBy === 'week') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        week: { $week: '$createdAt' }
      }
    };
  } else {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' }
      }
    };
  }

  return await Attendance.aggregate([
    { $match: { isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $unwind: '$attDesc' },
    {
      $group: {
        ...groupQuery,
        totalPunches: { $sum: 1 },
        ontimePunches: {
          $sum: { $cond: [{ $eq: ['$attDesc', 'ontime'] }, 1, 0] }
        },
        latePunches: {
          $sum: { $cond: [{ $eq: ['$attDesc', 'late'] }, 1, 0] }
        },
        halfdayPunches: {
          $sum: { $cond: [{ $eq: ['$attDesc', 'halfday'] }, 1, 0] }
        }
      }
    },
    {
      $addFields: {
        ontimeRate: {
          $cond: [
            { $gt: ['$totalPunches', 0] },
            { $multiply: [{ $divide: ['$ontimePunches', '$totalPunches'] }, 100] },
            0
          ]
        }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getTaskAnalytics(dateFilter: any, groupBy: string) {
  let groupQuery: any = {};
  
  if (groupBy === 'day') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' },
        day: { $dayOfMonth: '$createdAt' }
      }
    };
  } else if (groupBy === 'week') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        week: { $week: '$createdAt' }
      }
    };
  } else {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' }
      }
    };
  }

  return await Task.aggregate([
    { $match: { isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        ...groupQuery,
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$tracking.status', 'completed'] }, 1, 0] }
        },
        pendingTasks: {
          $sum: { $cond: [{ $eq: ['$tracking.status', 'planned'] }, 1, 0] }
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ['$tracking.status', 'inprogress'] }, 1, 0] }
        }
      }
    },
    {
      $addFields: {
        completionRate: {
          $cond: [
            { $gt: ['$totalTasks', 0] },
            { $multiply: [{ $divide: ['$completedTasks', '$totalTasks'] }, 100] },
            0
          ]
        }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getEventAnalytics(dateFilter: any, groupBy: string) {
  let groupQuery: any = {};
  
  if (groupBy === 'day') {
    groupQuery = {
      _id: {
        year: { $year: '$startDate' },
        month: { $month: '$startDate' },
        day: { $dayOfMonth: '$startDate' }
      }
    };
  } else if (groupBy === 'week') {
    groupQuery = {
      _id: {
        year: { $year: '$startDate' },
        week: { $week: '$startDate' }
      }
    };
  } else {
    groupQuery = {
      _id: {
        year: { $year: '$startDate' },
        month: { $month: '$startDate' }
      }
    };
  }

  return await Event.aggregate([
    { $match: { isDeleted: { $ne: true }, startDate: dateFilter } },
    {
      $group: {
        ...groupQuery,
        totalEvents: { $sum: 1 },
        upcomingEvents: {
          $sum: { $cond: [{ $gte: ['$startDate', new Date()] }, 1, 0] }
        },
        pastEvents: {
          $sum: { $cond: [{ $lt: ['$endDate', new Date()] }, 1, 0] }
        }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getSystemHealthMetrics() {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    recentActivity,
    dailyActivity,
    activeUsers,
    systemLoad
  ] = await Promise.all([
    Attendance.countDocuments({
      isDeleted: { $ne: true },
      createdAt: { $gte: oneHourAgo }
    }),
    Attendance.countDocuments({
      isDeleted: { $ne: true },
      createdAt: { $gte: oneDayAgo }
    }),
    User.countDocuments({ isDeleted: { $ne: true } }),
    getSystemLoad()
  ]);

  return {
    recentActivity,
    dailyActivity,
    activeUsers,
    systemLoad,
    healthStatus: recentActivity > 0 ? 'healthy' : 'low_activity',
    lastChecked: now
  };
}

async function getSystemLoad() {
  // This would typically involve checking server metrics
  // For now, we'll return a mock value
  return {
    cpu: Math.random() * 100,
    memory: Math.random() * 100,
    disk: Math.random() * 100
  };
}

async function getTopPerformingCompanies(limit: number, offset: number) {
  return await Admin.aggregate([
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
      $lookup: {
        from: 'attendances',
        localField: 'users._id',
        foreignField: 'userId',
        as: 'attendance'
      }
    },
    {
      $project: {
        company: 1,
        name: 1,
        userCount: { $size: '$users' },
        attendanceCount: { $size: '$attendance' },
        performanceScore: {
          $cond: [
            { $gt: [{ $size: '$users' }, 0] },
            { $multiply: [{ $divide: [{ $size: '$attendance' }, { $size: '$users' }] }, 100] },
            0
          ]
        }
      }
    },
    { $sort: { performanceScore: -1 } },
    { $skip: offset },
    { $limit: limit }
  ]);
}

async function getRecentActivities(limit: number, offset: number) {
  const [
    recentUsers,
    recentAdmins,
    recentTasks,
    recentAttendance
  ] = await Promise.all([
    User.find({ isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('email designation createdAt')
      .populate('refAdmin', 'name company'),
    Admin.find({ isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('name email company createdAt'),
    Task.find({ isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('title description tracking.status createdAt')
      .populate('userId', 'email'),
    Attendance.find({ isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('attDesc punched createdAt')
      .populate('userId', 'email')
  ]);

  return {
    recentUsers,
    recentAdmins,
    recentTasks,
    recentAttendance
  };
}

// Helper functions for Admin stats
async function getTeamOverview(userIds: string[], dateFilter: any) {
  const [
    totalUsers,
    totalTasks,
    totalAttendance,
    completedTasks,
    todayAttendance
  ] = await Promise.all([
    userIds.length,
    Task.countDocuments({ userId: { $in: userIds }, isDeleted: { $ne: true } }),
    Attendance.countDocuments({ userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter }),
    Task.countDocuments({ userId: { $in: userIds }, isDeleted: { $ne: true }, 'tracking.status': 'completed' }),
    Attendance.countDocuments({
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    })
  ]);

  return {
    totalUsers,
    totalTasks,
    totalAttendance,
    completedTasks,
    todayAttendance,
    taskCompletionRate: totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(2) : 0,
    attendanceRate: totalUsers > 0 ? ((todayAttendance / totalUsers) * 100).toFixed(2) : 0
  };
}

async function getTeamAttendanceAnalytics(userIds: string[], dateFilter: any, groupBy: string) {
  let groupQuery: any = {};
  
  if (groupBy === 'day') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' },
        day: { $dayOfMonth: '$createdAt' }
      }
    };
  } else if (groupBy === 'week') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        week: { $week: '$createdAt' }
      }
    };
  } else {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' }
      }
    };
  }

  return await Attendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $unwind: '$attDesc' },
    {
      $group: {
        ...groupQuery,
        totalPunches: { $sum: 1 },
        ontimePunches: {
          $sum: { $cond: [{ $eq: ['$attDesc', 'ontime'] }, 1, 0] }
        },
        latePunches: {
          $sum: { $cond: [{ $eq: ['$attDesc', 'late'] }, 1, 0] }
        }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getTeamTaskAnalytics(userIds: string[], dateFilter: any, groupBy: string) {
  let groupQuery: any = {};
  
  if (groupBy === 'day') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' },
        day: { $dayOfMonth: '$createdAt' }
      }
    };
  } else if (groupBy === 'week') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        week: { $week: '$createdAt' }
      }
    };
  } else {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' }
      }
    };
  }

  return await Task.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        ...groupQuery,
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$tracking.status', 'completed'] }, 1, 0] }
        }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getUserPerformanceMetrics(userIds: string[], dateFilter: any, limit: number, offset: number) {
  return await Attendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: '$userId',
        totalPunches: { $sum: 1 },
        ontimePunches: {
          $sum: { $cond: [{ $in: ['ontime', '$attDesc'] }, 1, 0] }
        },
        averageAttendance: { $avg: '$attendanceCount' }
      }
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user'
      }
    },
    { $unwind: '$user' },
    {
      $project: {
        userId: '$_id',
        userEmail: '$user.email',
        userDesignation: '$user.designation',
        totalPunches: 1,
        ontimePunches: 1,
        averageAttendance: { $round: ['$averageAttendance', 2] },
        ontimeRate: {
          $cond: [
            { $gt: ['$totalPunches', 0] },
            { $multiply: [{ $divide: ['$ontimePunches', '$totalPunches'] }, 100] },
            0
          ]
        }
      }
    },
    { $sort: { ontimeRate: -1 } },
    { $skip: offset },
    { $limit: limit }
  ]);
}

async function getDailyTrends(userIds: string[], dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        },
        totalPunches: { $sum: 1 },
        ontimePunches: {
          $sum: { $cond: [{ $in: ['ontime', '$attDesc'] }, 1, 0] }
        }
      }
    },
    {
      $project: {
        date: {
          $dateFromParts: {
            year: '$_id.year',
            month: '$_id.month',
            day: '$_id.day'
          }
        },
        totalPunches: 1,
        ontimePunches: 1
      }
    },
    { $sort: { date: -1 } },
    { $limit: 30 }
  ]);
}

async function getTeamMonthlySummary(userIds: string[], dateFilter: any) {
  return await MonthlyAttendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true } } },
    {
      $group: {
        _id: null,
        totalDays: { $sum: '$totalDays' },
        presentDays: { $sum: '$presentDays' },
        absentDays: { $sum: '$absentDays' },
        averageAttendance: { $avg: '$attendancePercentage' }
      }
    }
  ]);
}

async function getTeamRecentActivities(userIds: string[], adminId: string, limit: number, offset: number) {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  const [recentUsers, recentTasks, recentAttendance] = await Promise.all([
    User.find({
      refAdmin: adminId,
      isDeleted: { $ne: true },
      createdAt: { $gte: sevenDaysAgo }
    })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('email designation createdAt'),
    Task.find({
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      createdAt: { $gte: sevenDaysAgo }
    })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('title description tracking.status createdAt')
    .populate('userId', 'email'),
    Attendance.find({
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      createdAt: { $gte: sevenDaysAgo }
    })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('attDesc punched createdAt')
    .populate('userId', 'email')
  ]);

  return {
    recentUsers,
    recentTasks,
    recentAttendance
  };
}

async function getTeamProductivityMetrics(userIds: string[], dateFilter: any) {
  return await Task.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: null,
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$tracking.status', 'completed'] }, 1, 0] }
        },
        averageCompletionTime: {
          $avg: {
            $cond: [
              { $eq: ['$tracking.status', 'completed'] },
              { $subtract: ['$updatedAt', '$createdAt'] },
              null
            ]
          }
        }
      }
    }
  ]);
}

// Helper functions for User stats
async function getPersonalOverview(userId: string, dateFilter: any) {
  const [
    totalTasks,
    totalAttendance,
    completedTasks,
    todayAttendance,
    faceEnrolled
  ] = await Promise.all([
    Task.countDocuments({ userId, isDeleted: { $ne: true } }),
    Attendance.countDocuments({ userId, isDeleted: { $ne: true }, createdAt: dateFilter }),
    Task.countDocuments({ userId, isDeleted: { $ne: true }, 'tracking.status': 'completed' }),
    Attendance.countDocuments({
      userId,
      isDeleted: { $ne: true },
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    }),
    Face.countDocuments({ userId, isDeleted: { $ne: true } })
  ]);

  return {
    totalTasks,
    totalAttendance,
    completedTasks,
    todayAttendance,
    faceEnrolled: faceEnrolled > 0,
    taskCompletionRate: totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(2) : 0
  };
}

async function getPersonalAttendanceAnalytics(userId: string, dateFilter: any, groupBy: string) {
  let groupQuery: any = {};
  
  if (groupBy === 'day') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' },
        day: { $dayOfMonth: '$createdAt' }
      }
    };
  } else if (groupBy === 'week') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        week: { $week: '$createdAt' }
      }
    };
  } else {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' }
      }
    };
  }

  return await Attendance.aggregate([
    { $match: { userId, isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $unwind: '$attDesc' },
    {
      $group: {
        ...groupQuery,
        totalPunches: { $sum: 1 },
        ontimePunches: {
          $sum: { $cond: [{ $eq: ['$attDesc', 'ontime'] }, 1, 0] }
        },
        latePunches: {
          $sum: { $cond: [{ $eq: ['$attDesc', 'late'] }, 1, 0] }
        }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getPersonalTaskAnalytics(userId: string, dateFilter: any, groupBy: string) {
  let groupQuery: any = {};
  
  if (groupBy === 'day') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' },
        day: { $dayOfMonth: '$createdAt' }
      }
    };
  } else if (groupBy === 'week') {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        week: { $week: '$createdAt' }
      }
    };
  } else {
    groupQuery = {
      _id: {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' }
      }
    };
  }

  return await Task.aggregate([
    { $match: { userId, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        ...groupQuery,
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$tracking.status', 'completed'] }, 1, 0] }
        }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getPersonalPerformanceMetrics(userId: string, dateFilter: any) {
  const stats = await Attendance.aggregate([
    { $match: { userId, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: null,
        totalPunches: { $sum: 1 },
        ontimePunches: {
          $sum: { $cond: [{ $in: ['ontime', '$attDesc'] }, 1, 0] }
        },
        averageAttendance: { $avg: '$attendanceCount' }
      }
    }
  ]);

  const result = stats[0] || { totalPunches: 0, ontimePunches: 0, averageAttendance: 0 };
  return {
    ...result,
    ontimeRate: result.totalPunches > 0 ? (result.ontimePunches / result.totalPunches * 100).toFixed(2) : 0
  };
}

async function getPersonalMonthlyTrends(userId: string, dateFilter: any) {
  return await MonthlyAttendance.find({
    userId,
    isDeleted: { $ne: true }
  })
  .sort({ year: -1, month: -1 })
  .limit(12)
  .select('month year totalDays presentDays absentDays attendancePercentage');
}

async function getPersonalRecentActivities(userId: string, limit: number, offset: number) {
  const [recentTasks, recentAttendance] = await Promise.all([
    Task.find({ userId, isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .select('title description tracking.status createdAt'),
    Attendance.find({ userId, isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .select('attDesc punched createdAt')
      .populate('attendanceCoordinateRef', 'desc')
  ]);

  return {
    recentTasks,
    recentAttendance
  };
}

async function getPersonalGoalTracking(userId: string, dateFilter: any) {
  // This would typically involve user-defined goals
  // For now, we'll return basic metrics
  const stats = await Attendance.aggregate([
    { $match: { userId, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: null,
        totalDays: { $sum: 1 },
        ontimeDays: {
          $sum: { $cond: [{ $in: ['ontime', '$attDesc'] }, 1, 0] }
        }
      }
    }
  ]);

  const result = stats[0] || { totalDays: 0, ontimeDays: 0 };
  return {
    attendanceGoal: 20, // Example goal
    currentAttendance: result.totalDays,
    ontimeGoal: 18, // Example goal
    currentOntime: result.ontimeDays,
    progress: result.totalDays > 0 ? ((result.totalDays / 20) * 100).toFixed(2) : 0
  };
}
