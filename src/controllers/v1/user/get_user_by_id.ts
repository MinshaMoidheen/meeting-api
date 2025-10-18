import { logger } from '@/lib/winston';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getUserById = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId;

    const user = await User.findOne({
      _id: userId,
      isDeleted: { $ne: true },
    })
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'refAdmin', 
          select: 'name email company' 
        },
        { 
          path: 'attendanceCoordinateId', 
          select: 'desc longitude latitude radius workingHours adminId',
          populate: {
            path: 'adminId',
            select: 'name email company'
          }
        }
      ])
      .lean()
      .exec();

    if (!user) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found',
      });
      return;
    }

    // Remove sensitive fields from response
    const { password, isDeleted, deletedAt, deletedBy, ...userResponse } = user;

    res.status(200).json({
      message: 'User retrieved successfully',
      user: userResponse,
    });

    logger.info('User retrieved successfully', {
      userId: user._id,
      email: user.email,
      requestedBy: req.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting user by ID', {
      error: err,
      userId: req.params.userId,
    });
  }
};

export default getUserById;
