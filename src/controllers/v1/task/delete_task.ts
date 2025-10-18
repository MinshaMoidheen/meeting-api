import { logger } from '@/lib/winston';
import Task from '@/models/task';
import type { Request, Response } from 'express';

const deleteTask = async (req: Request, res: Response): Promise<void> => {
  const taskId = req.params.taskId;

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

    // Soft delete the task
    const deletedTask = await Task.findByIdAndUpdate(
      taskId,
      {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: taskId, // Self-deletion for now
      },
      { new: true }
    )
      .select('-__v')
      .populate([
        { path: 'fromUserId', select: 'email' },
        { path: 'toUserId', select: 'email' }
      ])
      .lean()
      .exec();

    if (!deletedTask) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Task not found after deletion',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...taskResponse } = deletedTask;

    res.status(200).json({
      message: 'Task deleted successfully',
      task: taskResponse,
    });

    logger.info('Task deleted successfully', {
      taskId: deletedTask._id,
      shortDesc: deletedTask.shortDesc,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while deleting task', {
      error: err,
      taskId: req.params.taskId,
    });
  }
};

export default deleteTask;
