import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getTodayAttendanceByAdmin = async (req: Request, res: Response): Promise<void> => {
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

    // Get today's date range
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get all user IDs for this admin
    const adminUsers = await User.find({ 
      refAdmin: adminId, 
      isDeleted: { $ne: true } 
    }).select('_id email designation').lean();
    
    const userIds = adminUsers.map(user => user._id);

    // Get today's attendance records
    const todayAttendance = await Attendance.find({
      userId: { $in: userIds },
      isDeleted: { $ne: true },
      punched: true, // Only successful punches
      createdAt: {
        $gte: today,
        $lt: tomorrow,
      },
    })
      .populate([
        { 
          path: 'userId', 
          select: 'name email designation refAdmin',
          populate: {
            path: 'refAdmin',
            select: 'name email company'
          }
        },
        { 
          path: 'attendanceCoordinateRef', 
          select: 'desc longitude latitude radius workingHours' 
        },
        { 
          path: 'faceRef', 
          select: 'userId' 
        }
      ])
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    // Get users who haven't punched in today
    const usersWithAttendance = todayAttendance.map(att => att.userId._id.toString());
    const usersWithoutAttendance = adminUsers.filter(
      user => !usersWithAttendance.includes(user._id.toString())
    );

    // Calculate today's statistics
    const totalUsers = adminUsers.length;
    const usersPunchedIn = todayAttendance.filter(att => att.attStatus.punchin && att.attStatus.punchin.dateAndTime).length;
    const usersPunchedOut = todayAttendance.filter(att => att.attStatus.punchout && att.attStatus.punchout.dateAndTime).length;
    const ontimeCount = todayAttendance.filter(att => 
      att.attDesc.includes('ontime')
    ).length;
    const halfdayCount = todayAttendance.filter(att => 
      att.attDesc.includes('halfday')
    ).length;
    const lateCount = todayAttendance.filter(att => 
      att.attDesc.includes('late')
    ).length;

    const todayStats = {
      totalUsers,
      usersPunchedIn,
      usersPunchedOut,
      usersWithoutAttendance: usersWithoutAttendance.length,
      ontimeCount,
      halfdayCount,
      lateCount,
      attendanceRate: totalUsers > 0 ? ((usersPunchedIn / totalUsers) * 100).toFixed(2) : 0,
    };

    res.status(200).json({
      message: 'Today\'s attendance retrieved successfully',
      attendance: todayAttendance,
      usersWithoutAttendance,
      stats: todayStats,
      date: today.toISOString().split('T')[0], // YYYY-MM-DD format
    });

    logger.info('Today\'s attendance retrieved successfully for admin', {
      adminId,
      totalUsers,
      usersPunchedIn,
      usersPunchedOut,
      usersWithoutAttendance: usersWithoutAttendance.length,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting today\'s attendance by admin', {
      error: err,
      adminId: (req as any).userId,
    });
  }
};

export default getTodayAttendanceByAdmin;
