import config from '@/config';
import { logger } from '@/lib/winston';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getUsersByAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    // Get admin ID from JWT token (set by authenticate middleware)
    const adminId = (req as any).userId;
    if (!adminId) {
      res.status(401).json({
        code: 'Unauthorized',
        message: 'Admin ID not found in token',
      });
      return;
    }

    const limit = parseInt(req.query.limit as string) || config.defaultResLimit;
    let offset = parseInt(req.query.offset as string) || config.defaultResOffset;

    // Get total count of users for this admin
    const total = await User.countDocuments({ 
      refAdmin: adminId, 
      isDeleted: { $ne: true } 
    });

    if (offset >= total && total > 0) {
      offset = 0;
    }

    // Get users for this admin
    const users = await User.find({ 
      refAdmin: adminId, 
      isDeleted: { $ne: true } 
    })
      .select('-password -__v -isDeleted -deletedAt -deletedBy')
      .populate('refAdmin', 'name email company')
      .limit(limit)
      .skip(offset)
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    const hasMore = offset + limit < total;
    const currentPage = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      message: 'Users retrieved successfully',
      users,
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

    logger.info('Users retrieved successfully for admin', {
      adminId,
      totalUsersReturned: users.length,
      totalUsers: total,
      limit,
      offset,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting users by admin', {
      error: err,
      adminId: (req as any).userId,
    });
  }
};

export default getUsersByAdmin;
