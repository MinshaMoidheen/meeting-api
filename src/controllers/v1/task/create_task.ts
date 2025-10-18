import { logger } from '@/lib/winston';
import Task from '@/models/task';
import User from '@/models/user';
import Admin from '@/models/admin';
import SuperAdmin from '@/models/superadmin';
import type { Request, Response } from 'express';
import type { ITask } from '@/models/task';

type CreateTaskRequestBody = Pick<
  ITask,
  'fromUserId' | 'toUserId' | 'description' | 'shortDesc' | 'timeAndDate' | 'tracking'
>;

const createTask = async (req: Request, res: Response): Promise<void> => {
  const { fromUserId, toUserId, description, shortDesc, timeAndDate, tracking } =
    req.body as CreateTaskRequestBody;


    console.log("req.body",req.body)

  try {
    // Verify from user exists (check User, Admin, and SuperAdmin collections)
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

    console.log("fromUser",fromUser)
    // Verify to user exists (toUserId is always a User)
    const toUser = await User.findOne({ _id: toUserId, isDeleted: { $ne: true } });
    if (!toUser) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'To user not found',
      });
      return;
    }

    console.log("toUser" ,toUser)

    // Create new task
    const newTask = await Task.create({
      fromUserId,
      toUserId,
      description,
      shortDesc,
      timeAndDate,
      tracking,
    });

  console.log("newTask",newTask)

    // Populate toUserId (which is always a User)
    await newTask.populate([
      { 
        path: 'toUserId', 
        select: 'email designation refAdmin',
        populate: {
          path: 'refAdmin',
          select: 'name email company'
        }
      }
    ]);

    // Manually populate fromUserId with appropriate user type
    let populatedFromUser = null;
    
    // Try to find in User collection first
    populatedFromUser = await User.findOne({ _id: newTask.fromUserId, isDeleted: { $ne: true } })
      .select('email designation refAdmin')
      .populate({
        path: 'refAdmin',
        select: 'name email company'
      })
      .lean();
    
    // If not found in User, try Admin collection
    if (!populatedFromUser) {
      populatedFromUser = await Admin.findOne({ _id: newTask.fromUserId, isDeleted: { $ne: true } })
        .select('name email company')
        .lean();
    }
    
    // If still not found, try SuperAdmin collection
    if (!populatedFromUser) {
      populatedFromUser = await SuperAdmin.findOne({ _id: newTask.fromUserId, isDeleted: { $ne: true } })
        .select('name email')
        .lean();
    }

    // Return success response
    const taskResponse = {
      ...newTask.toObject(),
      fromUserId: populatedFromUser
    };

    console.log("taskResponse",taskResponse)

    res.status(201).json({
      message: 'Task created successfully',
      task: taskResponse,
    });

    logger.info('New task created successfully', {
      taskId: newTask._id,
      fromUserId: newTask.fromUserId,
      toUserId: newTask.toUserId,
      shortDesc: newTask.shortDesc,
      timeAndDate: newTask.timeAndDate,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during task creation', {
      error: err,
      requestBody: req.body,
    });
  }
};

export default createTask;
