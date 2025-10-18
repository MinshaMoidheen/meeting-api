import { Request, Response } from 'express';
import { logger } from '@/lib/winston';
import Admin from '@/models/admin';
import User from '@/models/user';
import SuperAdmin from '@/models/superadmin';
import Attendance from '@/models/attendance';
import Task from '@/models/task';
import Event from '@/models/event';
import Face from '@/models/face';
import MonthlyAttendance from '@/models/monthly_attendance';

interface DashboardRequest extends Request {
  userId?: any;
  userRole?: string;
}

export const getDashboard = async (req: DashboardRequest, res: Response): Promise<void> => {
  try {
    const { userId, userRole } = req;
    const { period = '30d', startDate, endDate } = req.query;

    if (!userId || !userRole) {
      res.status(401).json({
        success: false,
        message: 'User authentication required',
      });
      return;
    }

    // Calculate date range based on period
    const now = new Date();
    let dateFilter: any = {};
    
    if (startDate && endDate) {
      dateFilter = {
        $gte: new Date(startDate as string),
        $lte: new Date(endDate as string)
      };
    } else {
      const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : 30;
      const start = new Date(now);
      start.setDate(start.getDate() - days);
      dateFilter = {
        $gte: start,
        $lte: now
      };
    }

    let dashboardData: any = {};

    switch (userRole) {
      case 'superadmin':
        dashboardData = await getSuperAdminDashboard(dateFilter);
        break;
      case 'admin':
        dashboardData = await getAdminDashboard(userId, dateFilter);
        break;
      case 'user':
        dashboardData = await getUserDashboard(userId, dateFilter);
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
      message: 'Dashboard data retrieved successfully',
      data: {
        ...dashboardData,
        period: period as string,
        dateRange: {
          start: dateFilter.$gte,
          end: dateFilter.$lte
        }
      }
    });

    logger.info('Dashboard data retrieved successfully', {
      userId,
      userRole,
      period
    });

  } catch (error: any) {
    logger.error('Error getting dashboard data:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

// SuperAdmin Dashboard - System-wide statistics
async function getSuperAdminDashboard(dateFilter: any) {
  const [
    // Basic counts
    totalAdmins,
    totalUsers,
    totalTasks,
    totalAttendance,
    totalEvents,
    totalFaces,
    
    // Active counts
    activeAdmins,
    activeUsers,
    
    // Task statistics
    completedTasks,
    pendingTasks,
    inProgressTasks,
    
    // Today's statistics
    todayAttendance,
    todayNewUsers,
    todayNewAdmins,
    
    // Recent activity
    recentAdmins,
    recentUsers,
    recentTasks,
    recentAttendance,
    
    // Company statistics
    companyStats,
    
    // Monthly trends
    monthlyAttendanceTrend,
    monthlyUserGrowth,
    
    // System health
    systemHealth
  ] = await Promise.all([
    // Basic counts
    Admin.countDocuments({ isDeleted: { $ne: true } }),
    User.countDocuments({ isDeleted: { $ne: true } }),
    Task.countDocuments({ isDeleted: { $ne: true } }),
    Attendance.countDocuments({ isDeleted: { $ne: true } }),
    Event.countDocuments({ isDeleted: { $ne: true } }),
    Face.countDocuments({ isDeleted: { $ne: true } }),
    
    // Active counts
    Admin.countDocuments({ isDeleted: { $ne: true } }),
    User.countDocuments({ isDeleted: { $ne: true } }),
    
    // Task statistics
    Task.countDocuments({ isDeleted: { $ne: true }, 'tracking.status': 'completed' }),
    Task.countDocuments({ isDeleted: { $ne: true }, 'tracking.status': 'planned' }),
    Task.countDocuments({ isDeleted: { $ne: true }, 'tracking.status': 'inprogress' }),
    
    // Today's statistics
    Attendance.countDocuments({
      isDeleted: { $ne: true },
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    }),
    User.countDocuments({
      isDeleted: { $ne: true },
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    }),
    Admin.countDocuments({
      isDeleted: { $ne: true },
      createdAt: {
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    }),
    
    // Recent activity (last 7 days)
    Admin.countDocuments({
      isDeleted: { $ne: true },
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    }),
    User.countDocuments({
      isDeleted: { $ne: true },
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    }),
    Task.countDocuments({
      isDeleted: { $ne: true },
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    }),
    Attendance.countDocuments({
      isDeleted: { $ne: true },
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    }),
    
    // Company statistics
    getCompanyStats(),
    
    // Monthly trends
    getMonthlyAttendanceTrend(dateFilter),
    getMonthlyUserGrowth(dateFilter),
    
    // System health
    getSystemHealth()
  ]);

  return {
    overview: {
      totalAdmins,
      totalUsers,
      totalTasks,
      totalAttendance,
      totalEvents,
      totalFaces,
      activeAdmins,
      activeUsers
    },
    tasks: {
      completed: completedTasks,
      pending: pendingTasks,
      inProgress: inProgressTasks,
      total: totalTasks
    },
    today: {
      attendance: todayAttendance,
      newUsers: todayNewUsers,
      newAdmins: todayNewAdmins
    },
    recentActivity: {
      newAdmins: recentAdmins,
      newUsers: recentUsers,
      newTasks: recentTasks,
      newAttendance: recentAttendance,
      period: 'Last 7 days'
    },
    companyStats,
    trends: {
      monthlyAttendance: monthlyAttendanceTrend,
      monthlyUserGrowth: monthlyUserGrowth
    },
    systemHealth
  };
}

// Admin Dashboard - Team and company-specific statistics
async function getAdminDashboard(adminId: string, dateFilter: any) {
  // Get all users under this admin
  const adminUsers = await User.find({ 
    refAdmin: adminId, 
    isDeleted: { $ne: true } 
  }).select('_id email designation').lean();
  
  const userIds = adminUsers.map(user => user._id.toString());

  const [
    // Basic counts
    totalUsers,
    totalTasks,
    totalAttendance,
    totalEvents,
    totalFaces,
    
    // Today's statistics
    todayAttendance,
    todayPunchStats,
    todayAttendanceBreakdown,
    
    // Task statistics
    completedTasks,
    pendingTasks,
    inProgressTasks,
    
    // Attendance statistics
    attendanceByStatus,
    attendanceByUser,
    dailyTrends,
    
    // Recent activity
    recentActivity,
    
    // Team performance
    teamPerformance,
    
    // Monthly summary
    monthlySummary
  ] = await Promise.all([
    // Basic counts
    adminUsers.length,
    Task.countDocuments({ 
      userId: { $in: userIds }, 
      isDeleted: { $ne: true } 
    }),
    Attendance.countDocuments({ 
      userId: { $in: userIds }, 
      isDeleted: { $ne: true } 
    }),
    Event.countDocuments({ 
      createdBy: adminId, 
      isDeleted: { $ne: true } 
    }),
    Face.countDocuments({ 
      userId: { $in: userIds }, 
      isDeleted: { $ne: true } 
    }),
    
    // Today's statistics
    getTodayAttendanceStats(userIds),
    getTodayPunchStats(userIds),
    getTodayAttendanceBreakdown(userIds),
    
    // Task statistics
    Task.countDocuments({ 
      userId: { $in: userIds }, 
      isDeleted: { $ne: true }, 
      'tracking.status': 'completed' 
    }),
    Task.countDocuments({ 
      userId: { $in: userIds }, 
      isDeleted: { $ne: true }, 
      'tracking.status': 'planned' 
    }),
    Task.countDocuments({ 
      userId: { $in: userIds }, 
      isDeleted: { $ne: true }, 
      'tracking.status': 'inprogress' 
    }),
    
    // Attendance statistics
    getAttendanceByStatus(userIds, dateFilter),
    getAttendanceByUser(userIds, dateFilter),
    getDailyAttendanceTrends(userIds, dateFilter),
    
    // Recent activity
    getRecentActivity(userIds, adminId),
    
    // Team performance
    getTeamPerformance(userIds, dateFilter),
    
    // Monthly summary
    getMonthlySummary(userIds, dateFilter)
  ]);

  return {
    overview: {
      totalUsers,
      totalTasks,
      totalAttendance,
      totalEvents,
      totalFaces
    },
    today: {
      attendance: todayAttendance,
      punchedIn: todayPunchStats.punchedIn,
      punchedOut: todayPunchStats.punchedOut,
      late: todayAttendanceBreakdown.late,
      onTime: todayAttendanceBreakdown.ontime,
      halfDay: todayAttendanceBreakdown.halfday,
      attendanceRate: totalUsers > 0 ? ((todayPunchStats.punchedIn / totalUsers) * 100).toFixed(2) : 0
    },
    tasks: {
      completed: completedTasks,
      pending: pendingTasks,
      inProgress: inProgressTasks,
      total: totalTasks
    },
    attendance: {
      byStatus: attendanceByStatus,
      byUser: attendanceByUser,
      dailyTrends
    },
    recentActivity: recentActivity,
    teamPerformance,
    monthlySummary
  };
}

// User Dashboard - Personal statistics
async function getUserDashboard(userId: string, dateFilter: any) {
  const [
    // Basic info
    userInfo,
    
    // Attendance statistics
    totalAttendance,
    todayAttendance,
    attendanceHistory,
    attendanceStats,
    
    // Face enrollment
    faceEnrollment,
    
    // Tasks
    taskData,
    
    // Events
    eventData,
    
    // Monthly summary
    monthlySummary,
    
    // Performance metrics
    performanceMetrics
  ] = await Promise.all([
    // Basic info
    User.findById(userId).select('email designation workingHours refAdmin').populate('refAdmin', 'name company'),
    
    // Attendance statistics
    getPersonalAttendanceStats(userId, dateFilter),
    getTodayPersonalAttendance(userId),
    getPersonalAttendanceHistory(userId, dateFilter),
    getPersonalAttendanceBreakdown(userId, dateFilter),
    
    // Face enrollment
    getFaceEnrollmentStatus(userId),
    
    // Tasks
    getPersonalTasks(userId),
    
    // Events
    getPersonalEvents(userId),
    
    // Monthly summary
    getPersonalMonthlySummary(userId, dateFilter),
    
    // Performance metrics
    getPersonalPerformanceMetrics(userId, dateFilter)
  ]);

  return {
    userInfo,
    attendance: {
      total: totalAttendance,
      today: todayAttendance,
      history: attendanceHistory,
      stats: attendanceStats
    },
    faceEnrollment,
    tasks: {
      total: taskData.total,
      completed: taskData.completed,
      pending: taskData.pending,
      inProgress: taskData.inProgress,
      recent: taskData.recent
    },
    events: {
      total: eventData.total,
      upcoming: eventData.upcoming,
      recent: eventData.recent
    },
    monthlySummary,
    performance: performanceMetrics
  };
}

// Helper functions for SuperAdmin dashboard
async function getCompanyStats() {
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
}

async function getMonthlyAttendanceTrend(dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getMonthlyUserGrowth(dateFilter: any) {
  return await User.aggregate([
    { $match: { isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } }
  ]);
}

async function getSystemHealth() {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  
  const recentActivity = await Attendance.countDocuments({
    isDeleted: { $ne: true },
    createdAt: { $gte: oneHourAgo }
  });

  return {
    recentActivity,
    status: recentActivity > 0 ? 'healthy' : 'low_activity',
    lastChecked: now
  };
}

// Helper functions for Admin dashboard
async function getTodayAttendanceStats(userIds: string[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  return await Attendance.countDocuments({
    userId: { $in: userIds },
    isDeleted: { $ne: true },
    createdAt: { $gte: today, $lt: tomorrow }
  });
}

async function getTodayPunchStats(userIds: string[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [punchedIn, punchedOut] = await Promise.all([
    Attendance.countDocuments({
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      'attStatus.punchin.dateAndTime': { $exists: true },
      createdAt: { $gte: today, $lt: tomorrow }
    }),
    Attendance.countDocuments({
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      'attStatus.punchout.dateAndTime': { $exists: true },
      createdAt: { $gte: today, $lt: tomorrow }
    })
  ]);

  return { punchedIn, punchedOut };
}

async function getTodayAttendanceBreakdown(userIds: string[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const breakdown = await Attendance.aggregate([
    {
      $match: {
        userId: { $in: userIds },
        isDeleted: { $ne: true },
        createdAt: { $gte: today, $lt: tomorrow }
      }
    },
    { $unwind: '$attDesc' },
    {
      $group: {
        _id: '$attDesc',
        count: { $sum: 1 }
      }
    }
  ]);

  const result = { late: 0, ontime: 0, halfday: 0 };
  breakdown.forEach(item => {
    if (item._id === 'late') result.late = item.count;
    if (item._id === 'ontime') result.ontime = item.count;
    if (item._id === 'halfday') result.halfday = item.count;
  });

  return result;
}

async function getAttendanceByStatus(userIds: string[], dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $unwind: '$attDesc' },
    {
      $group: {
        _id: '$attDesc',
        count: { $sum: 1 }
      }
    }
  ]);
}

async function getAttendanceByUser(userIds: string[], dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: '$userId',
        totalPunches: { $sum: 1 },
        ontimeCount: {
          $sum: { $cond: [{ $in: ['ontime', '$attDesc'] }, 1, 0] }
        },
        lateCount: {
          $sum: { $cond: [{ $in: ['late', '$attDesc'] }, 1, 0] }
        }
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
        totalPunches: 1,
        ontimeCount: 1,
        lateCount: 1
      }
    },
    { $sort: { totalPunches: -1 } }
  ]);
}

async function getDailyAttendanceTrends(userIds: string[], dateFilter: any) {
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

async function getRecentActivity(userIds: string[], adminId: string) {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  const [recentUsers, recentTasks, recentAttendance, recentEvents] = await Promise.all([
    User.countDocuments({
      refAdmin: adminId,
      isDeleted: { $ne: true },
      createdAt: { $gte: sevenDaysAgo }
    }),
    Task.countDocuments({
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      createdAt: { $gte: sevenDaysAgo }
    }),
    Attendance.countDocuments({
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      createdAt: { $gte: sevenDaysAgo }
    }),
    Event.countDocuments({
      createdBy: adminId,
      isDeleted: { $ne: true },
      createdAt: { $gte: sevenDaysAgo }
    })
  ]);

  return {
    newUsers: recentUsers,
    newTasks: recentTasks,
    newAttendance: recentAttendance,
    newEvents: recentEvents
  };
}

async function getTeamPerformance(userIds: string[], dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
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
}

async function getMonthlySummary(userIds: string[], dateFilter: any) {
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

// Helper functions for User dashboard
async function getPersonalAttendanceStats(userId: string, dateFilter: any) {
  return await Attendance.countDocuments({
    userId,
    isDeleted: { $ne: true },
    createdAt: dateFilter
  });
}

async function getTodayPersonalAttendance(userId: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  return await Attendance.findOne({
    userId,
    isDeleted: { $ne: true },
    createdAt: { $gte: today, $lt: tomorrow }
  }).populate('attendanceCoordinateRef', 'desc');
}

async function getPersonalAttendanceHistory(userId: string, dateFilter: any) {
  return await Attendance.find({
    userId,
    isDeleted: { $ne: true },
    createdAt: dateFilter
  })
  .populate('attendanceCoordinateRef', 'desc')
  .sort({ createdAt: -1 })
  .limit(30);
}

async function getPersonalAttendanceBreakdown(userId: string, dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId, isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $unwind: '$attDesc' },
    {
      $group: {
        _id: '$attDesc',
        count: { $sum: 1 }
      }
    }
  ]);
}

async function getFaceEnrollmentStatus(userId: string) {
  const faceCount = await Face.countDocuments({
    userId,
    isDeleted: { $ne: true }
  });

  return {
    enrolled: faceCount > 0,
    faceCount,
    status: faceCount > 0 ? 'enrolled' : 'not_enrolled'
  };
}

async function getPersonalTasks(userId: string) {
  const [total, completed, pending, inProgress, recent] = await Promise.all([
    Task.countDocuments({ userId, isDeleted: { $ne: true } }),
    Task.countDocuments({ userId, isDeleted: { $ne: true }, 'tracking.status': 'completed' }),
    Task.countDocuments({ userId, isDeleted: { $ne: true }, 'tracking.status': 'planned' }),
    Task.countDocuments({ userId, isDeleted: { $ne: true }, 'tracking.status': 'inprogress' }),
    Task.find({ userId, isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('title description tracking.status createdAt')
  ]);

  return { total, completed, pending, inProgress, recent };
}

async function getPersonalEvents(userId: string) {
  const user = await User.findById(userId).select('refAdmin');
  if (!user) return { total: 0, upcoming: [], recent: [] };

  const [total, upcoming, recent] = await Promise.all([
    Event.countDocuments({
      $or: [
        { createdBy: userId },
        { createdBy: user.refAdmin, accessTo: 'all' }
      ],
      isDeleted: { $ne: true }
    }),
    Event.find({
      $or: [
        { createdBy: userId },
        { createdBy: user.refAdmin, accessTo: 'all' }
      ],
      isDeleted: { $ne: true },
      startDate: { $gte: new Date() }
    })
    .sort({ startDate: 1 })
    .limit(5)
    .select('title description startDate endDate eventLevel'),
    Event.find({
      $or: [
        { createdBy: userId },
        { createdBy: user.refAdmin, accessTo: 'all' }
      ],
      isDeleted: { $ne: true }
    })
    .sort({ createdAt: -1 })
    .limit(5)
    .select('title description startDate endDate eventLevel')
  ]);

  return { total, upcoming, recent };
}

async function getPersonalMonthlySummary(userId: string, dateFilter: any) {
  return await MonthlyAttendance.findOne({
    userId,
    isDeleted: { $ne: true }
  }).select('totalDays presentDays absentDays attendancePercentage month year');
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
