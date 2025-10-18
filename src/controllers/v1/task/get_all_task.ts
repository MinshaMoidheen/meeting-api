import { logger } from '@/lib/winston';
import Task from '@/models/task';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '@/utils/pagination';
import type { Request, Response } from 'express';

const getAllTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);

    // Build base query
    const baseQuery = { isDeleted: { $ne: true } };
    
    // Add search functionality
    const searchQuery = createSearchQuery(search, ['title', 'description', 'status']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const total = await Task.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get tasks with pagination
    const tasks = await Task.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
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
      .limit(limit)
      .lean()
      .exec();

    // Manually populate fromUserId with appropriate user type
    const populatedTasks = await Promise.all(
      tasks.map(async (task) => {
        let fromUser = null;
        
        // Try to find in User collection first
        const User = (await import('@/models/user')).default;
        fromUser = await User.findOne({ _id: task.fromUserId, isDeleted: { $ne: true } })
          .select('email designation refAdmin')
          .populate({
            path: 'refAdmin',
            select: 'name email company'
          })
          .lean();
        
        // If not found in User, try Admin collection
        if (!fromUser) {
          const Admin = (await import('@/models/admin')).default;
          fromUser = await Admin.findOne({ _id: task.fromUserId, isDeleted: { $ne: true } })
            .select('name email company')
            .lean();
        }
        
        // If still not found, try SuperAdmin collection
        if (!fromUser) {
          const SuperAdmin = (await import('@/models/superadmin')).default;
          fromUser = await SuperAdmin.findOne({ _id: task.fromUserId, isDeleted: { $ne: true } })
            .select('name email')
            .lean();
        }
        
        return {
          ...task,
          fromUserId: fromUser
        };
      })
    );

    // Calculate pagination info
    const pagination = calculatePagination(total, page, limit);

    res.status(200).json({
      message: 'Tasks retrieved successfully',
      tasks: populatedTasks,
      pagination,
    });

    logger.info('Tasks retrieved successfully', {
      totalTasksReturned: populatedTasks.length,
      totalTasks: total,
      page,
      limit,
      search: search || 'none',
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting all tasks', {
      error: err,
    });
  }
};

export default getAllTask;
