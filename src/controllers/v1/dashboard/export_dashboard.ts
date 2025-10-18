import { Request, Response } from 'express';
import { logger } from '@/lib/winston';
import Admin from '@/models/admin';
import User from '@/models/user';
import Attendance from '@/models/attendance';
import Task from '@/models/task';
import Event from '@/models/event';
import Face from '@/models/face';
import { dashboardExportQuerySchema } from '@/validations/dashboard';
import { generatePDFReport } from '@/services/pdfService';
import { generateExcelReport } from '@/services/excelService';

interface DashboardExportRequest extends Request {
  userId?: any;
  userRole?: string;
}

export const exportDashboard = async (req: DashboardExportRequest, res: Response): Promise<void> => {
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
    const validationResult = dashboardExportQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      res.status(400).json({
        success: false,
        message: 'Invalid query parameters',
        errors: validationResult.error.issues,
      });
      return;
    }

    const { format, startDate, endDate, includeCharts, includeDetails } = validationResult.data;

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

    let exportData: any = {};
    let fileName = '';

    switch (userRole) {
      case 'superadmin':
        exportData = await getSuperAdminExportData(dateFilter, includeDetails);
        fileName = `superadmin_dashboard_${new Date().toISOString().split('T')[0]}`;
        break;
      case 'admin':
        exportData = await getAdminExportData(userId, dateFilter, includeDetails);
        fileName = `admin_dashboard_${new Date().toISOString().split('T')[0]}`;
        break;
      case 'user':
        exportData = await getUserExportData(userId, dateFilter, includeDetails);
        fileName = `user_dashboard_${new Date().toISOString().split('T')[0]}`;
        break;
      default:
        res.status(403).json({
          success: false,
          message: 'Invalid user role',
        });
        return;
    }

    // Add metadata
    exportData.metadata = {
      generatedAt: new Date(),
      generatedBy: userId,
      userRole,
      dateRange: {
        start: dateFilter.$gte,
        end: dateFilter.$lte
      },
      includeCharts,
      includeDetails
    };

    let buffer: Buffer;
    let contentType: string;

    switch (format) {
      case 'pdf':
        buffer = await generatePDFReport(exportData);
        contentType = 'application/pdf';
        fileName += '.pdf';
        break;
      case 'excel':
        buffer = await generateExcelReport(exportData);
        contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        fileName += '.xlsx';
        break;
      case 'csv':
        buffer = await generateCSVReport(exportData);
        contentType = 'text/csv';
        fileName += '.csv';
        break;
      default:
        res.status(400).json({
          success: false,
          message: 'Unsupported export format',
        });
        return;
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);

    logger.info('Dashboard exported successfully', {
      userId,
      userRole,
      format,
      fileName,
      dateRange: { start: dateFilter.$gte, end: dateFilter.$lte }
    });

  } catch (error: any) {
    logger.error('Error exporting dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

// SuperAdmin Export Data
async function getSuperAdminExportData(dateFilter: any, includeDetails: boolean) {
  const [
    // System overview
    systemOverview,
    
    // Company performance
    companyPerformance,
    
    // User statistics
    userStatistics,
    
    // Attendance analytics
    attendanceAnalytics,
    
    // Task analytics
    taskAnalytics,
    
    // Event analytics
    eventAnalytics,
    
    // System health
    systemHealth,
    
    // Detailed data (if requested)
    detailedData
  ] = await Promise.all([
    getSystemOverviewData(dateFilter),
    getCompanyPerformanceData(),
    getUserStatisticsData(dateFilter),
    getAttendanceAnalyticsData(dateFilter),
    getTaskAnalyticsData(dateFilter),
    getEventAnalyticsData(dateFilter),
    getSystemHealthData(),
    includeDetails ? getDetailedSystemData(dateFilter) : null
  ]);

  return {
    systemOverview,
    companyPerformance,
    userStatistics,
    attendanceAnalytics,
    taskAnalytics,
    eventAnalytics,
    systemHealth,
    detailedData
  };
}

// Admin Export Data
async function getAdminExportData(adminId: string, dateFilter: any, includeDetails: boolean) {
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
    
    // Monthly summary
    monthlySummary,
    
    // Detailed data (if requested)
    detailedData
  ] = await Promise.all([
    getTeamOverviewData(userIds, dateFilter),
    getTeamAttendanceAnalyticsData(userIds, dateFilter),
    getTeamTaskAnalyticsData(userIds, dateFilter),
    getUserPerformanceData(userIds, dateFilter),
    getTeamMonthlySummaryData(userIds, dateFilter),
    includeDetails ? getDetailedTeamData(userIds, adminId, dateFilter) : null
  ]);

  return {
    teamOverview,
    attendanceAnalytics,
    taskAnalytics,
    userPerformance,
    monthlySummary,
    detailedData
  };
}

// User Export Data
async function getUserExportData(userId: string, dateFilter: any, includeDetails: boolean) {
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
    
    // Detailed data (if requested)
    detailedData
  ] = await Promise.all([
    getPersonalOverviewData(userId, dateFilter),
    getPersonalAttendanceAnalyticsData(userId, dateFilter),
    getPersonalTaskAnalyticsData(userId, dateFilter),
    getPersonalPerformanceData(userId, dateFilter),
    getPersonalMonthlyTrendsData(userId, dateFilter),
    includeDetails ? getDetailedPersonalData(userId, dateFilter) : null
  ]);

  return {
    personalOverview,
    attendanceAnalytics,
    taskAnalytics,
    performanceMetrics,
    monthlyTrends,
    detailedData
  };
}

// Helper functions for SuperAdmin export data
async function getSystemOverviewData(dateFilter: any) {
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

async function getCompanyPerformanceData() {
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
    { $sort: { performanceScore: -1 } }
  ]);
}

async function getUserStatisticsData(dateFilter: any) {
  return await User.aggregate([
    { $match: { isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $lookup: {
        from: 'admins',
        localField: 'refAdmin',
        foreignField: '_id',
        as: 'admin'
      }
    },
    { $unwind: '$admin' },
    {
      $group: {
        _id: '$admin.company',
        userCount: { $sum: 1 },
        avgDesignation: { $avg: 1 }
      }
    },
    { $sort: { userCount: -1 } }
  ]);
}

async function getAttendanceAnalyticsData(dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $unwind: '$attDesc' },
    {
      $group: {
        _id: '$attDesc',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]);
}

async function getTaskAnalyticsData(dateFilter: any) {
  return await Task.aggregate([
    { $match: { isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: '$tracking.status',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]);
}

async function getEventAnalyticsData(dateFilter: any) {
  return await Event.aggregate([
    { $match: { isDeleted: { $ne: true }, startDate: dateFilter } },
    {
      $group: {
        _id: '$eventLevel',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]);
}

async function getSystemHealthData() {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    recentActivity,
    dailyActivity,
    activeUsers
  ] = await Promise.all([
    Attendance.countDocuments({
      isDeleted: { $ne: true },
      createdAt: { $gte: oneHourAgo }
    }),
    Attendance.countDocuments({
      isDeleted: { $ne: true },
      createdAt: { $gte: oneDayAgo }
    }),
    User.countDocuments({ isDeleted: { $ne: true } })
  ]);

  return {
    recentActivity,
    dailyActivity,
    activeUsers,
    healthStatus: recentActivity > 0 ? 'healthy' : 'low_activity',
    lastChecked: now
  };
}

async function getDetailedSystemData(dateFilter: any) {
  const [
    allAdmins,
    allUsers,
    allTasks,
    allAttendance,
    allEvents
  ] = await Promise.all([
    Admin.find({ isDeleted: { $ne: true } })
      .select('name email company createdAt')
      .sort({ createdAt: -1 }),
    User.find({ isDeleted: { $ne: true } })
      .select('email designation createdAt')
      .populate('refAdmin', 'name company')
      .sort({ createdAt: -1 }),
    Task.find({ isDeleted: { $ne: true } })
      .select('title description tracking.status createdAt')
      .populate('userId', 'email')
      .sort({ createdAt: -1 }),
    Attendance.find({ isDeleted: { $ne: true }, createdAt: dateFilter })
      .select('attDesc punched createdAt')
      .populate('userId', 'email')
      .sort({ createdAt: -1 }),
    Event.find({ isDeleted: { $ne: true } })
      .select('title description startDate endDate eventLevel')
      .sort({ createdAt: -1 })
  ]);

  return {
    admins: allAdmins,
    users: allUsers,
    tasks: allTasks,
    attendance: allAttendance,
    events: allEvents
  };
}

// Helper functions for Admin export data
async function getTeamOverviewData(userIds: string[], dateFilter: any) {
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

async function getTeamAttendanceAnalyticsData(userIds: string[], dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $unwind: '$attDesc' },
    {
      $group: {
        _id: '$attDesc',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]);
}

async function getTeamTaskAnalyticsData(userIds: string[], dateFilter: any) {
  return await Task.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: '$tracking.status',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]);
}

async function getUserPerformanceData(userIds: string[], dateFilter: any) {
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
    { $sort: { ontimeRate: -1 } }
  ]);
}

async function getTeamMonthlySummaryData(userIds: string[], dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        totalPunches: { $sum: 1 },
        ontimePunches: {
          $sum: { $cond: [{ $in: ['ontime', '$attDesc'] }, 1, 0] }
        }
      }
    },
    {
      $project: {
        month: '$_id.month',
        year: '$_id.year',
        totalPunches: 1,
        ontimePunches: 1,
        ontimeRate: {
          $cond: [
            { $gt: ['$totalPunches', 0] },
            { $multiply: [{ $divide: ['$ontimePunches', '$totalPunches'] }, 100] },
            0
          ]
        }
      }
    },
    { $sort: { year: -1, month: -1 } }
  ]);
}

async function getDetailedTeamData(userIds: string[], adminId: string, dateFilter: any) {
  const [
    teamUsers,
    teamTasks,
    teamAttendance
  ] = await Promise.all([
    User.find({ refAdmin: adminId, isDeleted: { $ne: true } })
      .select('email designation createdAt')
      .sort({ createdAt: -1 }),
    Task.find({ userId: { $in: userIds }, isDeleted: { $ne: true } })
      .select('title description tracking.status createdAt')
      .populate('userId', 'email')
      .sort({ createdAt: -1 }),
    Attendance.find({ userId: { $in: userIds }, isDeleted: { $ne: true }, createdAt: dateFilter })
      .select('attDesc punched createdAt')
      .populate('userId', 'email')
      .sort({ createdAt: -1 })
  ]);

  return {
    users: teamUsers,
    tasks: teamTasks,
    attendance: teamAttendance
  };
}

// Helper functions for User export data
async function getPersonalOverviewData(userId: string, dateFilter: any) {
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

async function getPersonalAttendanceAnalyticsData(userId: string, dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId, isDeleted: { $ne: true }, createdAt: dateFilter } },
    { $unwind: '$attDesc' },
    {
      $group: {
        _id: '$attDesc',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]);
}

async function getPersonalTaskAnalyticsData(userId: string, dateFilter: any) {
  return await Task.aggregate([
    { $match: { userId, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: '$tracking.status',
        count: { $sum: 1 }
      }
    },
    { $sort: { count: -1 } }
  ]);
}

async function getPersonalPerformanceData(userId: string, dateFilter: any) {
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

async function getPersonalMonthlyTrendsData(userId: string, dateFilter: any) {
  return await Attendance.aggregate([
    { $match: { userId, isDeleted: { $ne: true }, createdAt: dateFilter } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        totalPunches: { $sum: 1 },
        ontimePunches: {
          $sum: { $cond: [{ $in: ['ontime', '$attDesc'] }, 1, 0] }
        }
      }
    },
    {
      $project: {
        month: '$_id.month',
        year: '$_id.year',
        totalPunches: 1,
        ontimePunches: 1,
        ontimeRate: {
          $cond: [
            { $gt: ['$totalPunches', 0] },
            { $multiply: [{ $divide: ['$ontimePunches', '$totalPunches'] }, 100] },
            0
          ]
        }
      }
    },
    { $sort: { year: -1, month: -1 } }
  ]);
}

async function getDetailedPersonalData(userId: string, dateFilter: any) {
  const [
    personalTasks,
    personalAttendance
  ] = await Promise.all([
    Task.find({ userId, isDeleted: { $ne: true } })
      .select('title description tracking.status createdAt')
      .sort({ createdAt: -1 }),
    Attendance.find({ userId, isDeleted: { $ne: true }, createdAt: dateFilter })
      .select('attDesc punched createdAt')
      .populate('attendanceCoordinateRef', 'desc')
      .sort({ createdAt: -1 })
  ]);

  return {
    tasks: personalTasks,
    attendance: personalAttendance
  };
}

// CSV Export function
async function generateCSVReport(data: any): Promise<Buffer> {
  // This is a simplified CSV generation
  // In a real implementation, you would use a proper CSV library
  const csvContent = JSON.stringify(data, null, 2);
  return Buffer.from(csvContent, 'utf-8');
}
