import { Request, Response } from 'express';
import Admin from '../../../models/admin';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '../../../utils/pagination';
import { logger } from '../../../lib/winston';

export const getAllAdmins = async (req: Request, res: Response) => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);

    // Build base query
    const baseQuery = { isDeleted: { $ne: true } };
    
    // Add search functionality
    const searchQuery = createSearchQuery(search, ['name', 'email', 'company']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const totalCount = await Admin.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get all admins with pagination
    const admins = await Admin.find(query)
      .select('-password')
      .sort(createSortQuery(sortBy, sortOrder))
      .skip(skip)
      .limit(limit);

    // Calculate pagination info
    const pagination = calculatePagination(totalCount, page, limit);

    logger.info(`Super admin viewed all admins. Total: ${totalCount}`);

    res.status(200).json({
      success: true,
      message: 'Admins retrieved successfully',
      data: {
        admins,
        pagination,
      },
    });
  } catch (error: any) {
    logger.error('Error getting all admins:', error);

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
