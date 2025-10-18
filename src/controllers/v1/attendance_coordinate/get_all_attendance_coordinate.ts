import { logger } from '@/lib/winston';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '@/utils/pagination';
import type { Request, Response } from 'express';

const getAllAttendanceCoordinate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);

    // Build base query
    const baseQuery = { isDeleted: { $ne: true } };
    
    // Add search functionality
    const searchQuery = createSearchQuery(search, ['desc', 'workingHours']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const total = await AttendanceCoordinate.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get attendance coordinates with pagination
    const attendanceCoordinates = await AttendanceCoordinate.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'adminId', 
          select: 'name email company' 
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
      message: 'Attendance coordinates retrieved successfully',
      attendanceCoordinates,
      pagination,
    });

    logger.info('Attendance coordinates retrieved successfully', {
      totalCoordinatesReturned: attendanceCoordinates.length,
      totalCoordinates: total,
      page,
      limit,
      search: search || 'none',
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting all attendance coordinates', {
      error: err,
    });
  }
};

export default getAllAttendanceCoordinate;
