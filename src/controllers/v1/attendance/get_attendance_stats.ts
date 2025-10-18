import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import type { Request, Response } from 'express';

const getAttendanceStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId, adminId, startDate, endDate, coordinateId } = req.query;

    // Build query filter (only punched attendances)
    let queryFilter: any = { isDeleted: false, punched: true };

    if (userId) {
      queryFilter.userId = userId;
    }

    if (coordinateId) {
      queryFilter.attendanceCoordinateRef = coordinateId;
    }

    if (startDate || endDate) {
      queryFilter.createdAt = {};
      if (startDate) {
        queryFilter.createdAt.$gte = new Date(startDate as string);
      }
      if (endDate) {
        queryFilter.createdAt.$lte = new Date(endDate as string);
      }
    }

    // If adminId is provided, get all coordinates for that admin
    if (adminId) {
      const adminCoordinates = await AttendanceCoordinate.find({
        adminId: adminId,
        isDeleted: false,
      }).select('_id');
      
      const coordinateIds = adminCoordinates.map(coord => coord._id);
      queryFilter.attendanceCoordinateRef = { $in: coordinateIds };
    }

    // Get attendance records
    const attendances = await Attendance.find(queryFilter)
      .populate('userId', 'email designation')
      .populate('attendanceCoordinateRef', 'desc longitude latitude radius adminId')
      .populate('faceRef', 'userId')
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    // Calculate statistics
    const totalAttempts = attendances.length;
    const successfulAttempts = attendances.filter(att => 
      att.attDesc.includes('ontime') || att.attDesc.includes('late') || att.attDesc.includes('halfday')
    ).length;
    const failedAttempts = totalAttempts - successfulAttempts;

    // Group by failure reasons
    const failureReasons: { [key: string]: number } = {};
    const successReasons: { [key: string]: number } = {};

    attendances.forEach(att => {
      att.attDesc.forEach(desc => {
        if (['face_not_registered', 'face_mismatch', 'face_verification_error', 'location_out_of_range', 'validation_failed'].includes(desc)) {
          failureReasons[desc] = (failureReasons[desc] || 0) + 1;
        } else if (['ontime', 'late', 'halfday'].includes(desc)) {
          successReasons[desc] = (successReasons[desc] || 0) + 1;
        }
      });
    });

    // Group by date
    const dailyStats: { [key: string]: { total: number; successful: number; failed: number } } = {};
    attendances.forEach(att => {
      const date = att.createdAt?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0];
      if (!dailyStats[date]) {
        dailyStats[date] = { total: 0, successful: 0, failed: 0 };
      }
      dailyStats[date].total++;
      
      const isSuccessful = att.attDesc.some(desc => 
        ['ontime', 'late', 'halfday'].includes(desc)
      );
      
      if (isSuccessful) {
        dailyStats[date].successful++;
      } else {
        dailyStats[date].failed++;
      }
    });

    // Group by user
    const userStats: { [key: string]: { total: number; successful: number; failed: number; user: any } } = {};
    attendances.forEach(att => {
      const userId = att.userId._id.toString();
      if (!userStats[userId]) {
        userStats[userId] = { 
          total: 0, 
          successful: 0, 
          failed: 0, 
          user: att.userId 
        };
      }
      userStats[userId].total++;
      
      const isSuccessful = att.attDesc.some(desc => 
        ['ontime', 'late', 'halfday'].includes(desc)
      );
      
      if (isSuccessful) {
        userStats[userId].successful++;
      } else {
        userStats[userId].failed++;
      }
    });

    // Group by coordinate
    const coordinateStats: { [key: string]: { total: number; successful: number; failed: number; coordinate: any } } = {};
    attendances.forEach(att => {
      const coordId = att.attendanceCoordinateRef._id.toString();
      if (!coordinateStats[coordId]) {
        coordinateStats[coordId] = { 
          total: 0, 
          successful: 0, 
          failed: 0, 
          coordinate: att.attendanceCoordinateRef 
        };
      }
      coordinateStats[coordId].total++;
      
      const isSuccessful = att.attDesc.some(desc => 
        ['ontime', 'late', 'halfday'].includes(desc)
      );
      
      if (isSuccessful) {
        coordinateStats[coordId].successful++;
      } else {
        coordinateStats[coordId].failed++;
      }
    });

    res.status(200).json({
      message: 'Attendance statistics retrieved successfully',
      summary: {
        totalAttempts,
        successfulAttempts,
        failedAttempts,
        successRate: totalAttempts > 0 ? ((successfulAttempts / totalAttempts) * 100).toFixed(2) + '%' : '0%',
        failureRate: totalAttempts > 0 ? ((failedAttempts / totalAttempts) * 100).toFixed(2) + '%' : '0%',
      },
      failureReasons,
      successReasons,
      dailyStats,
      userStats: Object.values(userStats),
      coordinateStats: Object.values(coordinateStats),
      recentAttempts: attendances.slice(0, 10), // Last 10 attempts
    });

    logger.info('Attendance statistics retrieved', {
      totalAttempts,
      successfulAttempts,
      failedAttempts,
      queryFilter,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting attendance statistics', {
      error: err,
      query: req.query,
    });
  }
};

export default getAttendanceStats;
