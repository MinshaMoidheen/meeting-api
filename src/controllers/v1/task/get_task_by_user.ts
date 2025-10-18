import config from '@/config';
import { logger } from '@/lib/winston';
import Task from '@/models/task';
import User from '@/models/user';
import Admin from '@/models/admin';
import SuperAdmin from '@/models/superadmin';
import type { Request, Response } from 'express';

const getTaskByUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const limit = parseInt(req.query.limit as string) || config.defaultResLimit;
    let offset =
      parseInt(req.query.offset as string) || config.defaultResOffset;

    const userId = req.userId;
    const userRole = req.query.userRole as string || req.userRole;

    if (!userId) {
      res.status(401).json({
        code: 'AuthenticationError',
        message: 'User ID not found in request',
      });
      return;
    }

    let query: any = { isDeleted: { $ne: true } };
    let total: number;

    // Handle different user roles
    if (userRole === 'superadmin') {
      // Superadmin: return all tasks where isDeleted is false
      total = await Task.countDocuments(query);
    } else if (userRole === 'admin') {
      // Admin: get all users under this admin + tasks where admin is fromUserId or toUserId
      const usersUnderAdmin = await User.find({
        refAdmin: userId,
        isDeleted: { $ne: true },
      })
        .select('_id')
        .lean();

      const userIds = usersUnderAdmin.map((user) => user._id);
      userIds.push(userId); // Include admin's own ID

      query = {
        isDeleted: { $ne: true },
        $or: [{ fromUserId: { $in: userIds } }, { toUserId: { $in: userIds } }],
      };

      total = await Task.countDocuments(query);
    } else if (userRole === 'user') {
      // User: return tasks where fromUserId or toUserId matches the user ID
      query = {
        isDeleted: { $ne: true },
        $or: [{ fromUserId: userId }, { toUserId: userId }],
      };

      total = await Task.countDocuments(query);
    } else {
      res.status(403).json({
        code: 'AuthorizationError',
        message: 'Invalid user role',
      });
      return;
    }

    if (offset >= total && total > 0) {
      offset = 0;
    }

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
        },
      ])
      .limit(limit)
      .skip(offset)
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    // Manually populate fromUserId with appropriate user type
    const populatedTasks = await Promise.all(
      tasks.map(async (task) => {
        let fromUser = null;
        
        // Try to find in User collection first
        fromUser = await User.findOne({ _id: task.fromUserId, isDeleted: { $ne: true } })
          .select('email designation refAdmin')
          .populate({
            path: 'refAdmin',
            select: 'name email company'
          })
          .lean();
        
        // If not found in User, try Admin collection
        if (!fromUser) {
          fromUser = await Admin.findOne({ _id: task.fromUserId, isDeleted: { $ne: true } })
            .select('name email company')
            .lean();
        }
        
        // If still not found, try SuperAdmin collection
        if (!fromUser) {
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

    const hasMore = offset + limit < total;
    const currentPage = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      message: 'Tasks retrieved successfully by user',
      tasks: populatedTasks,
      total,
      limit,
      offset,
      pagination: {
        currentPage,
        totalPages,
        hasMore,
        totalItems: total,
      },
    });

    logger.info('Tasks retrieved successfully by user', {
      userRole,
      totalTasksReturned: populatedTasks.length,
      totalTasks: total,
      limit,
      offset,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting tasks by user', {
      error: err,
    });
  }
};

export default getTaskByUser;
