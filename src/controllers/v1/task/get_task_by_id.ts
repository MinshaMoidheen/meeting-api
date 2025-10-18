import { logger } from '@/lib/winston';
import Task from '@/models/task';
import User from '@/models/user';
import Admin from '@/models/admin';
import SuperAdmin from '@/models/superadmin';
import type { Request, Response } from 'express';

const getTaskById = async (req: Request, res: Response): Promise<void> => {
  try {
    const taskId = req.params.taskId;

    const task = await Task.findOne({
      _id: taskId,
      isDeleted: { $ne: true },
    })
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
      .lean()
      .exec();

    if (!task) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Task not found',
      });
      return;
    }

    // Manually populate fromUserId with appropriate user type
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

    // Create populated task response
    const taskResponse = {
      ...task,
      fromUserId: fromUser
    };

    res.status(200).json({
      message: 'Task retrieved successfully',
      task: taskResponse,
    });

    logger.info('Task retrieved successfully', {
      taskId: task._id,
      shortDesc: task.shortDesc,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting task by ID', {
      error: err,
      taskId: req.params.taskId,
    });
  }
};

export default getTaskById;
