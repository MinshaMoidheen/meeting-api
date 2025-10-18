import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getAttendanceStatsByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    // Get admin ID from JWT token (set by authenticate middleware)
    const adminId = (req as any).userId;
    if (!adminId) {
      res.status(401).json({
        code: 'Unauthorized',
        message: 'Admin ID not found in token',
      });
      return;
    }

    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;

    // Get all user IDs for this admin
    const adminUsers = await User.find({ 
      refAdmin: adminId, 
      isDeleted: { $ne: true } 
    }).select('_id email').lean();
    
    const userIds = adminUsers.map(user => user._id);

    // Build date filter
    const dateFilter: any = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) {
        dateFilter.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        dateFilter.createdAt.$lte = new Date(endDate);
      }
    }

    // Get attendance statistics
    const attendanceQuery = {
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      punched: true, // Only count successful punches
      ...dateFilter,
    };

    // Get total attendance records
    const totalAttendance = await Attendance.countDocuments(attendanceQuery);

    // Get attendance by status
    const attendanceByStatus = await Attendance.aggregate([
      { $match: attendanceQuery },
      { $unwind: '$attDesc' },
      {
        $group: {
          _id: '$attDesc',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get attendance by user
    const attendanceByUser = await Attendance.aggregate([
      { $match: attendanceQuery },
      {
        $group: {
          _id: '$userId',
          totalPunches: { $sum: 1 },
          ontimeCount: {
            $sum: {
              $cond: [
                { $in: ['ontime', '$attDesc'] },
                1,
                0
              ]
            }
          },
          halfdayCount: {
            $sum: {
              $cond: [
                { $in: ['halfday', '$attDesc'] },
                1,
                0
              ]
            }
          },
          lateCount: {
            $sum: {
              $cond: [
                { $in: ['late', '$attDesc'] },
                1,
                0
              ]
            }
          },
          averageAttendanceCount: { $avg: '$attendanceCount' }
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
      {
        $unwind: '$user'
      },
      {
        $project: {
          userId: '$_id',
          userEmail: '$user.email',
          totalPunches: 1,
          ontimeCount: 1,
          halfdayCount: 1,
          lateCount: 1,
          averageAttendanceCount: { $round: ['$averageAttendanceCount', 2] }
        }
      },
      { $sort: { totalPunches: -1 } }
    ]);

    // Get daily attendance trends
    const dailyTrends = await Attendance.aggregate([
      { $match: attendanceQuery },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          totalPunches: { $sum: 1 },
          ontimePunches: {
            $sum: {
              $cond: [
                { $in: ['ontime', '$attDesc'] },
                1,
                0
              ]
            }
          },
          halfdayPunches: {
            $sum: {
              $cond: [
                { $in: ['halfday', '$attDesc'] },
                1,
                0
              ]
            }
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
          ontimePunches: 1,
          halfdayPunches: 1
        }
      },
      { $sort: { date: -1 } },
      { $limit: 30 } // Last 30 days
    ]);

    // Calculate overall statistics
    const totalUsers = adminUsers.length;
    const totalAttendanceCount = await Attendance.aggregate([
      { $match: attendanceQuery },
      {
        $group: {
          _id: null,
          totalCount: { $sum: '$attendanceCount' }
        }
      }
    ]);

    const overallStats = {
      totalUsers,
      totalAttendanceRecords: totalAttendance,
      totalAttendanceCount: totalAttendanceCount[0]?.totalCount || 0,
      averageAttendancePerUser: totalUsers > 0 ? (totalAttendance / totalUsers) : 0,
    };

    res.status(200).json({
      message: 'Attendance statistics retrieved successfully',
      stats: {
        overall: overallStats,
        byStatus: attendanceByStatus,
        byUser: attendanceByUser,
        dailyTrends,
      },
      dateRange: {
        startDate: startDate || null,
        endDate: endDate || null,
      },
    });

    logger.info('Attendance statistics retrieved successfully for admin', {
      adminId,
      totalUsers,
      totalAttendanceRecords: totalAttendance,
      dateRange: { startDate, endDate },
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting attendance statistics by admin', {
      error: err,
      adminId: (req as any).userId,
    });
  }
};

export default getAttendanceStatsByAdmin;
