import { logger } from '@/lib/winston';
import Task from '@/models/task';
import User from '@/models/user';
import Admin from '@/models/admin';
import SuperAdmin from '@/models/superadmin';
import type { Request, Response } from 'express';
import type { ITask } from '@/models/task';

type UpdateTaskRequestBody = Partial<
  Pick<ITask, 'fromUserId' | 'toUserId' | 'description' | 'shortDesc' | 'timeAndDate' | 'tracking'>
>;

const updateTask = async (req: Request, res: Response): Promise<void> => {
  const { taskId } = req.params;
  const { fromUserId, toUserId, description, shortDesc, timeAndDate, tracking } =
    req.body as UpdateTaskRequestBody;

  try {
    // Check if task exists
    const existingTask = await Task.findOne({
      _id: taskId,
      isDeleted: { $ne: true },
    });

    if (!existingTask) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Task not found',
      });
      return;
    }

    // Verify from user exists if being updated (check User, Admin, and SuperAdmin collections)
    if (fromUserId) {
      let fromUser = await User.findOne({ _id: fromUserId, isDeleted: { $ne: true } });
      if (!fromUser) {
        fromUser = await Admin.findOne({ _id: fromUserId, isDeleted: { $ne: true } });
      }
      if (!fromUser) {
        fromUser = await SuperAdmin.findOne({ _id: fromUserId, isDeleted: { $ne: true } });
      }
      if (!fromUser) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'From user not found',
        });
        return;
      }
    }

    // Verify to user exists if being updated (toUserId is always a User)
    if (toUserId) {
      const toUser = await User.findOne({ _id: toUserId, isDeleted: { $ne: true } });
      if (!toUser) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'To user not found',
        });
        return;
      }
    }

    // Build update object
    const updateData: any = {};
    if (fromUserId !== undefined) updateData.fromUserId = fromUserId;
    if (toUserId !== undefined) updateData.toUserId = toUserId;
    if (description !== undefined) updateData.description = description;
    if (shortDesc !== undefined) updateData.shortDesc = shortDesc;
    if (timeAndDate !== undefined) updateData.timeAndDate = timeAndDate;
    if (tracking !== undefined) updateData.tracking = tracking;

    // Update the task
    const updatedTask = await Task.findByIdAndUpdate(
      taskId,
      updateData,
      { new: true, runValidators: true }
    )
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

    if (!updatedTask) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Task not found after update',
      });
      return;
    }

    // Manually populate fromUserId with appropriate user type
    let fromUser = null;
    
    // Try to find in User collection first
    fromUser = await User.findOne({ _id: updatedTask.fromUserId, isDeleted: { $ne: true } })
      .select('email designation refAdmin')
      .populate({
        path: 'refAdmin',
        select: 'name email company'
      })
      .lean();
    
    // If not found in User, try Admin collection
    if (!fromUser) {
      fromUser = await Admin.findOne({ _id: updatedTask.fromUserId, isDeleted: { $ne: true } })
        .select('name email company')
        .lean();
    }
    
    // If still not found, try SuperAdmin collection
    if (!fromUser) {
      fromUser = await SuperAdmin.findOne({ _id: updatedTask.fromUserId, isDeleted: { $ne: true } })
        .select('name email')
        .lean();
    }

    // Create populated task response
    const taskResponse = {
      ...updatedTask,
      fromUserId: fromUser
    };

    res.status(200).json({
      message: 'Task updated successfully',
      task: taskResponse,
    });

    logger.info('Task updated successfully', {
      taskId: updatedTask._id,
      shortDesc: updatedTask.shortDesc,
      updatedFields: Object.keys(updateData),
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while updating task', {
      error: err,
      taskId: req.params.taskId,
      requestBody: req.body,
    });
  }
};

export default updateTask;
