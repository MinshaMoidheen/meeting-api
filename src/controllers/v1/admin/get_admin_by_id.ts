import { logger } from '@/lib/winston';
import Admin from '@/models/admin';
import type { Request, Response } from 'express';

const getAdminById = async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = req.params.adminId;

    const admin = await Admin.findOne({
      _id: adminId,
      isDeleted: { $ne: true },
    })
      .select('-__v')
      .lean()
      .exec();

    if (!admin) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Admin not found',
      });
      return;
    }

    // Remove sensitive fields from response
    const { password, isDeleted, deletedAt, deletedBy, ...adminResponse } = admin;

    res.status(200).json({
      message: 'Admin retrieved successfully',
      admin: adminResponse,
    });

    logger.info('Admin retrieved successfully', {
      adminId: admin._id,
      name: admin.name,
      email: admin.email,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting admin by ID', {
      error: err,
      adminId: req.params.adminId,
    });
  }
};

export default getAdminById;
