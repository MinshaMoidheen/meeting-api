import { Request, Response } from 'express';
import User from '../../../models/user';
import Admin from '../../../models/admin';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '../../../utils/pagination';
import { logger } from '../../../lib/winston';

export const getUsersByAdmin = async (req: Request, res: Response) => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);
    const { adminId } = req.params;

    // Validate adminId
    if (!adminId || !/^[0-9a-fA-F]{24}$/.test(adminId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid admin ID format',
      });
    }

    // Check if admin exists
    const admin = await Admin.findById(adminId).select('name email company');
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: 'Admin not found',
      });
    }

    // Build base query
    const baseQuery = { 
      refAdmin: adminId,
      isDeleted: { $ne: true } 
    };

    // Add search functionality
    const searchQuery = createSearchQuery(search, ['email', 'name', 'designation', 'company']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const totalCount = await User.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get users under this admin
    const users = await User.find(query)
      .select('-password -__v -isDeleted -deletedAt -deletedBy')
      .populate([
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

    logger.info(`Super admin viewed users for admin: ${admin.email}. Total users: ${totalCount}`);

    res.status(200).json({
      success: true,
      message: 'Users retrieved successfully',
      data: {
        admin,
        users,
        pagination,
      },
    });
  } catch (error: any) {
    logger.error('Error getting users by admin:', error);

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
