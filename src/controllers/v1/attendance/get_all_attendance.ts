import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '@/utils/pagination';
import type { Request, Response } from 'express';

const getAllAttendance = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);

    // Build base query based on user role and access control
    let baseQuery: any = { isDeleted: { $ne: true }, punched: true };

    // Access control logic
    if (req.userRole === 'admin') {
      // Admin can see all attendance records under their admin account
      // For admin, req.userId contains the admin's ID
      const usersUnderAdmin = await User.find({ refAdmin: req.userId, isDeleted: { $ne: true } }).select('_id');
      const userIds = usersUnderAdmin.map(user => user._id);
      baseQuery.userId = { $in: userIds };
    } else if (req.userRole === 'user') {
      // User can see their own attendance records
      baseQuery.userId = req.userId;
    } else if (req.userRole === 'superadmin') {
      // SuperAdmin can see all attendance records
      // No additional filtering needed
    }
    
    // Add search functionality
    const searchQuery = createSearchQuery(search, ['attDesc', 'remarks']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const total = await Attendance.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get attendances with pagination
    const attendances = await Attendance.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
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
      .sort(createSortQuery(sortBy, sortOrder))
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();

    // Calculate pagination info
    const pagination = calculatePagination(total, page, limit);

    res.status(200).json({
      message: 'Attendances retrieved successfully',
      attendances,
      pagination,
    });

    logger.info('Attendances retrieved successfully', {
      totalAttendancesReturned: attendances.length,
      totalAttendances: total,
      page,
      limit,
      search: search || 'none',
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting all attendances', {
      error: err,
    });
  }
};

export default getAllAttendance;
