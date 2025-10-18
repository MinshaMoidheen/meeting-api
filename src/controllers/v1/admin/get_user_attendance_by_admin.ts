import config from '@/config';
import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getUserAttendanceByAdmin = async (req: Request, res: Response): Promise<void> => {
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

    const userId = req.params.userId;
    const limit = parseInt(req.query.limit as string) || config.defaultResLimit;
    let offset = parseInt(req.query.offset as string) || config.defaultResOffset;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;

    // Verify the user belongs to this admin
    const user = await User.findOne({ 
      _id: userId, 
      refAdmin: adminId, 
      isDeleted: { $ne: true } 
    }).populate('refAdmin', 'name email company');
    
    if (!user) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found or does not belong to this admin',
      });
      return;
    }

    // Build attendance query
    const attendanceQuery: any = {
      userId: userId,
      isDeleted: { $ne: true },
    };

    // Add date range filter if provided
    if (startDate || endDate) {
      attendanceQuery.createdAt = {};
      if (startDate) {
        attendanceQuery.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        attendanceQuery.createdAt.$lte = new Date(endDate);
      }
    }

    // Get total count
    const total = await Attendance.countDocuments(attendanceQuery);

    if (offset >= total && total > 0) {
      offset = 0;
    }

    // Get attendance records
    const attendanceRecords = await Attendance.find(attendanceQuery)
      .populate([
        { 
          path: 'userId', 
          select: 'email designation refAdmin',
          populate: {
            path: 'refAdmin',
            select: 'name email company'
          }
        },
        { 
          path: 'attendanceCoordinateRef', 
          select: 'desc longitude latitude radius workingHours adminId',
          populate: {
            path: 'adminId',
            select: 'name email company'
          }
        },
        { 
          path: 'faceRef', 
          select: 'userId',
          populate: {
            path: 'userId',
            select: 'email designation'
          }
        }
      ])
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .limit(limit)
      .skip(offset)
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    // Calculate user statistics
    const userStats = await Attendance.aggregate([
      { $match: attendanceQuery },
      {
        $group: {
          _id: null,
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
          totalAttendanceCount: { $sum: '$attendanceCount' },
          averageAttendanceCount: { $avg: '$attendanceCount' }
        }
      }
    ]);

    const stats = userStats[0] || {
      totalPunches: 0,
      ontimeCount: 0,
      halfdayCount: 0,
      lateCount: 0,
      totalAttendanceCount: 0,
      averageAttendanceCount: 0,
    };

    const hasMore = offset + limit < total;
    const currentPage = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      message: 'User attendance retrieved successfully',
      user: {
        _id: user._id,
        email: user.email,
        designation: user.designation,
        refAdmin: user.refAdmin,
      },
      attendance: attendanceRecords,
      stats: {
        totalPunches: stats.totalPunches,
        ontimeCount: stats.ontimeCount,
        halfdayCount: stats.halfdayCount,
        lateCount: stats.lateCount,
        totalAttendanceCount: stats.totalAttendanceCount,
        averageAttendanceCount: Math.round(stats.averageAttendanceCount * 100) / 100,
        attendanceRate: stats.totalPunches > 0 ? 
          ((stats.ontimeCount / stats.totalPunches) * 100).toFixed(2) : 0,
      },
      total,
      limit,
      offset,
      pagination: {
        currentPage,
        totalPages,
        hasMore,
        totalItems: total,
      },
      dateRange: {
        startDate: startDate || null,
        endDate: endDate || null,
      },
    });

    logger.info('User attendance retrieved successfully for admin', {
      adminId,
      userId,
      totalRecordsReturned: attendanceRecords.length,
      totalRecords: total,
      limit,
      offset,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting user attendance by admin', {
      error: err,
      adminId: (req as any).userId,
      userId: req.params.userId,
    });
  }
};

export default getUserAttendanceByAdmin;
