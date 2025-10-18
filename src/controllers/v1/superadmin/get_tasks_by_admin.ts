import { Request, Response } from 'express';
import Task from '../../../models/task';
import User from '../../../models/user';
import Admin from '../../../models/admin';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '../../../utils/pagination';
import { logger } from '../../../lib/winston';

export const getTasksByAdmin = async (req: Request, res: Response) => {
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

    // Get all users under this admin
    const adminUsers = await User.find({ 
      refAdmin: adminId,
      isDeleted: { $ne: true } 
    }).select('_id');

    const userIds = adminUsers.map(user => user._id);

    // Build base query
    const baseQuery = {
      $or: [
        { fromUserId: { $in: userIds } },
        { toUserId: { $in: userIds } }
      ],
      isDeleted: { $ne: true }
    };

    // Add search functionality
    const searchQuery = createSearchQuery(search, ['title', 'description', 'status']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const totalCount = await Task.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get tasks where either fromUserId or toUserId is in the admin's users
    const tasks = await Task.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'fromUserId', 
          select: 'email designation refAdmin',
          populate: {
            path: 'refAdmin',
            select: 'name email company'
          }
        },
        { 
          path: 'toUserId', 
          select: 'email designation refAdmin',
          populate: {
            path: 'refAdmin',
            select: 'name email company'
          }
        }
      ])
      .sort(createSortQuery(sortBy, sortOrder))
      .skip(skip)
      .limit(limit);

    // Calculate pagination info
    const pagination = calculatePagination(totalCount, page, limit);

    logger.info(`Super admin viewed tasks for admin: ${admin.email}. Total tasks: ${totalCount}`);

    res.status(200).json({
      success: true,
      message: 'Tasks retrieved successfully',
      data: {
        admin,
        tasks,
        pagination,
      },
    });
  } catch (error: any) {
    logger.error('Error getting tasks by admin:', error);

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
