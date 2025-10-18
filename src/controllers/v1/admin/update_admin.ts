import { logger } from '@/lib/winston';
import Admin from '@/models/admin';
import type { Request, Response } from 'express';
import type { IAdmin } from '@/models/admin';

type UpdateAdminRequestBody = Partial<
  Pick<IAdmin, 'name' | 'email' | 'password' | 'company' | 'workingDays'>
>;

const updateAdmin = async (req: Request, res: Response): Promise<void> => {
  const { adminId } = req.params;
  const { name, email, password, company, workingDays } =
    req.body as UpdateAdminRequestBody;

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

    // Check if email is being updated and if it already exists
    if (email && email !== existingAdmin.email) {
      const emailExists = await Admin.findOne({
        email,
        _id: { $ne: adminId },
        isDeleted: { $ne: true },
      });

      if (emailExists) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'Admin with this email already exists',
        });
        return;
      }
    }

    // Build update object
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) updateData.email = email;
    if (password !== undefined) updateData.password = password;
    if (company !== undefined) updateData.company = company;
    if (workingDays !== undefined) updateData.workingDays = workingDays;

    // Update the admin
    const updatedAdmin = await Admin.findByIdAndUpdate(
      adminId,
      updateData,
      { new: true, runValidators: true }
    )
      .select('-__v')
      .lean()
      .exec();

    if (!updatedAdmin) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Admin not found after update',
      });
      return;
    }

    // Remove sensitive fields from response
    const { password: _, isDeleted, deletedAt, deletedBy, ...adminResponse } = updatedAdmin;

    res.status(200).json({
      message: 'Admin updated successfully',
      admin: adminResponse,
    });

    logger.info('Admin updated successfully', {
      adminId: updatedAdmin._id,
      name: updatedAdmin.name,
      email: updatedAdmin.email,
      updatedFields: Object.keys(updateData),
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while updating admin', {
      error: err,
      adminId: req.params.adminId,
      requestBody: req.body,
    });
  }
};

export default updateAdmin;
