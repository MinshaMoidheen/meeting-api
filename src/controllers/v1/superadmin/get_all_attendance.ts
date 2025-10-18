import { Request, Response } from 'express';
import Attendance from '../../../models/attendance';
import User from '../../../models/user';
import AttendanceCoordinate from '../../../models/attendance_coordinate';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '../../../utils/pagination';
import { logger } from '../../../lib/winston';

export const getAllAttendance = async (req: Request, res: Response) => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);
    const userId = req.query.userId as string;

    // Build query (only punched attendances)
    const baseQuery: any = { isDeleted: { $ne: true }, punched: true };
    if (userId) baseQuery.userId = userId;

    // Add search functionality
    const searchQuery = createSearchQuery(search, ['attDesc', 'remarks']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const totalCount = await Attendance.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get all attendance records with user and coordinate details
    const attendance = await Attendance.find(query)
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
      .limit(limit);

    // Calculate pagination info
    const pagination = calculatePagination(totalCount, page, limit);

    logger.info(`Super admin viewed all attendance. Total: ${totalCount}`);

    res.status(200).json({
      success: true,
      message: 'Attendance records retrieved successfully',
      data: {
        attendance,
        pagination,
      },
    });
  } catch (error: any) {
    logger.error('Error getting all attendance:', error);

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
