import { Request, Response } from 'express';
import Task from '../../../models/task';
import User from '../../../models/user';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '../../../utils/pagination';
import { logger } from '../../../lib/winston';

export const getAllTasks = async (req: Request, res: Response) => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);
    const { fromUserId, toUserId, status, priority, category, startDate, endDate, isRecurring } = req.query;

    // Build base query
    const baseQuery: any = { isDeleted: { $ne: true } };
    if (fromUserId) baseQuery.fromUserId = fromUserId;
    if (toUserId) baseQuery.toUserId = toUserId;
    if (status) baseQuery.status = status;
    if (priority) baseQuery.priority = priority;
    if (category) baseQuery.category = category;
    if (isRecurring !== undefined) baseQuery.isRecurring = isRecurring === 'true';

    // Add date range filter
    if (startDate || endDate) {
      baseQuery.createdAt = {};
      if (startDate) baseQuery.createdAt.$gte = new Date(startDate as string);
      if (endDate) baseQuery.createdAt.$lte = new Date(endDate as string);
    }

    // Add search functionality
    const searchQuery = createSearchQuery(search, ['title', 'description', 'status']);
    const query = { ...baseQuery, ...searchQuery };

    // Get total count
    const totalCount = await Task.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get all tasks with user details and pagination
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

    logger.info(`Super admin viewed all tasks. Total: ${totalCount}`);

    res.status(200).json({
      success: true,
      message: 'Tasks retrieved successfully',
      data: {
        tasks,
        pagination,
      },
    });
  } catch (error: any) {
    logger.error('Error getting all tasks:', error);

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
