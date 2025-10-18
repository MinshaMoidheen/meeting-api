import { logger } from '@/lib/winston';
import User from '@/models/user';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '@/utils/pagination';
import type { Request, Response } from 'express';

const getAllUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);

    // Build base query
    const baseQuery = { isDeleted: { $ne: true } };
    
    // Add search functionality
    const searchQuery = createSearchQuery(search, ['email', 'name', 'designation', 'company']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const total = await User.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get users with pagination
    const users = await User.find(query)
      .select('-password -__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'refAdmin', 
          select: 'name email company' 
        },
        { 
          path: 'attendanceCoordinateId', 
          select: 'desc longitude latitude radius workingHours adminId',
          populate: {
            path: 'adminId',
            select: 'name email company'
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
      message: 'Users retrieved successfully',
      users,
      pagination,
    });

    logger.info('Users retrieved successfully', {
      totalUsersReturned: users.length,
      totalUsers: total,
      page,
      limit,
      search: search || 'none',
      requestedBy: req.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting all users', {
      error: err,
    });
  }
};

export default getAllUser;
