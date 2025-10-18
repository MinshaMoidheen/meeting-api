import { logger } from '@/lib/winston';
import Admin from '@/models/admin';
import type { Request, Response } from 'express';

const deleteAdmin = async (req: Request, res: Response): Promise<void> => {
  const adminId = req.params.adminId;

  try {
    // Check if admin exists
    const existingAdmin = await Admin.findOne({
      _id: adminId,
      isDeleted: { $ne: true },
    });

    if (!existingAdmin) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Admin not found',
      });
      return;
    }

    // Soft delete the admin
    const deletedAdmin = await Admin.findByIdAndUpdate(
      adminId,
      {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: adminId, // Self-deletion for now
      },
      { new: true }
    )
      .select('-__v')
      .lean()
      .exec();

    if (!deletedAdmin) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Admin not found after deletion',
      });
      return;
    }

    // Remove sensitive fields from response
    const { password, isDeleted, deletedAt, deletedBy, ...adminResponse } = deletedAdmin;

    res.status(200).json({
      message: 'Admin deleted successfully',
      admin: adminResponse,
    });

    logger.info('Admin deleted successfully', {
      adminId: deletedAdmin._id,
      name: deletedAdmin.name,
      email: deletedAdmin.email,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while deleting admin', {
      error: err,
      adminId: req.params.adminId,
    });
  }
};

export default deleteAdmin;
