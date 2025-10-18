import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '@/utils/pagination';
import type { Request, Response } from 'express';

const getAttendanceByAdmin = async (req: Request, res: Response): Promise<void> => {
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

    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);
    const userId = req.query.userId as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;

    // Build query for attendance
    const attendanceQuery: any = {
      isDeleted: { $ne: true },
    };

    // If userId is provided, filter by specific user
    if (userId) {
      // Verify the user belongs to this admin
      const user = await User.findOne({ 
        _id: userId, 
        refAdmin: adminId, 
        isDeleted: { $ne: true } 
      });
      
      if (!user) {
        res.status(404).json({
          code: 'NotFound',
          message: 'User not found or does not belong to this admin',
        });
        return;
      }
      
      attendanceQuery.userId = userId;
    } else {
      // Get all user IDs for this admin
      const adminUsers = await User.find({ 
        refAdmin: adminId, 
        isDeleted: { $ne: true } 
      }).select('_id').lean();
      
      const userIds = adminUsers.map(user => user._id);
      attendanceQuery.userId = { $in: userIds };
    }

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

    // Add search functionality
    const searchQuery = createSearchQuery(search, ['attDesc', 'remarks']);
    const finalQuery = { ...attendanceQuery, ...searchQuery };

    // Get total count
    const total = await Attendance.countDocuments(finalQuery);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get attendance records
    const attendanceRecords = await Attendance.find(finalQuery)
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
      .sort(createSortQuery(sortBy, sortOrder))
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();

    // Calculate pagination info
    const pagination = calculatePagination(total, page, limit);

    res.status(200).json({
      message: 'Attendance records retrieved successfully',
      attendance: attendanceRecords,
      pagination,
    });

    logger.info('Attendance records retrieved successfully for admin', {
      adminId,
      totalRecordsReturned: attendanceRecords.length,
      totalRecords: total,
      page,
      limit,
      search: search || 'none',
      userId: userId || 'all',
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting attendance by admin', {
      error: err,
      adminId: (req as any).userId,
    });
  }
};

export default getAttendanceByAdmin;
