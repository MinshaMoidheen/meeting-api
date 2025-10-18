import config from '@/config';
import { logger } from '@/lib/winston';
import Admin from '@/models/admin';
import type { Request, Response } from 'express';

const getAllAdmin = async (req: Request, res: Response): Promise<void> => {
  try {
    const limit = parseInt(req.query.limit as string) || config.defaultResLimit;
    let offset =
      parseInt(req.query.offset as string) || config.defaultResOffset;

    const total = await Admin.countDocuments({ isDeleted: { $ne: true } });

    if (offset >= total && total > 0) {
      offset = 0;
    }

    const admins = await Admin.find({ isDeleted: { $ne: true } })
      .select('-password -__v -isDeleted -deletedAt -deletedBy')
      .limit(limit)
      .skip(offset)
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    const hasMore = offset + limit < total;
    const currentPage = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      message: 'Admins retrieved successfully',
      admins,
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

    logger.info('Admins retrieved successfully', {
      totalAdminsReturned: admins.length,
      totalAdmins: total,
      limit,
      offset,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting all admins', {
      error: err,
    });
  }
};

export default getAllAdmin;
