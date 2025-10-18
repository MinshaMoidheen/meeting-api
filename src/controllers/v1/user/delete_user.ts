import { logger } from '@/lib/winston';
import User from '@/models/user';
import type { Request, Response } from 'express';

const deleteUser = async (req: Request, res: Response): Promise<void> => {
  const userId = req.params.userId;

  try {
    // Check if user exists
    const existingUser = await User.findOne({
      _id: userId,
      isDeleted: { $ne: true },
    });

    if (!existingUser) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found',
      });
      return;
    }

    // Soft delete the user
    const deletedUser = await User.findByIdAndUpdate(
      userId,
      {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: req.userId, // Deleted by authenticated user
      },
      { new: true }
    )
      .select('-__v')
      .populate('refAdmin', 'name email company')
      .lean()
      .exec();

    if (!deletedUser) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found after deletion',
      });
      return;
    }

    // Remove sensitive fields from response
    const { password, isDeleted, deletedAt, deletedBy, ...userResponse } = deletedUser;

    res.status(200).json({
      message: 'User deleted successfully',
      user: userResponse,
    });

    logger.info('User deleted successfully', {
      userId: deletedUser._id,
      email: deletedUser.email,
      deletedBy: req.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while deleting user', {
      error: err,
      userId: req.params.userId,
    });
  }
};

export default deleteUser;
