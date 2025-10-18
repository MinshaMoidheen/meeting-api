import { Request, Response } from 'express';
import User from '../../../models/user';
import Admin from '../../../models/admin';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '../../../utils/pagination';
import { logger } from '../../../lib/winston';

export const getAllUsers = async (req: Request, res: Response) => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);

    // Build base query
    const baseQuery = { isDeleted: { $ne: true } };
    
    // Add search functionality
    const searchQuery = createSearchQuery(search, ['email', 'name', 'designation', 'company']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const totalCount = await User.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get all users with admin details and pagination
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
      .limit(limit);

    // Calculate pagination info
    const pagination = calculatePagination(totalCount, page, limit);

    logger.info(`Super admin viewed all users. Total: ${totalCount}`);

    res.status(200).json({
      success: true,
      message: 'Users retrieved successfully',
      data: {
        users,
        pagination,
      },
    });
  } catch (error: any) {
    logger.error('Error getting all users:', error);

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
