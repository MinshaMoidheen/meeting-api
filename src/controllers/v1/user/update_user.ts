import { logger } from '@/lib/winston';
import User from '@/models/user';
import Admin from '@/models/admin';
import type { Request, Response } from 'express';
import type { IUser } from '@/models/user';

type UpdateUserRequestBody = Partial<
  Pick<IUser, 'email' | 'password' | 'refAdmin' | 'workingHours'>
>;

const updateUser = async (req: Request, res: Response): Promise<void> => {
  const { userId } = req.params;
  const { email, password, refAdmin, workingHours } =
    req.body as UpdateUserRequestBody;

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

    // Check if email is being updated and if it already exists
    if (email && email !== existingUser.email) {
      const emailExists = await User.findOne({
        email,
        _id: { $ne: userId },
        isDeleted: { $ne: true },
      });

      if (emailExists) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'User with this email already exists',
        });
        return;
      }
    }

    // Verify admin exists if refAdmin is being updated
    if (refAdmin) {
      const adminExists = await Admin.findOne({ _id: refAdmin, isDeleted: false });
      if (!adminExists) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'Referenced admin not found',
        });
        return;
      }
    }

    // Build update object
    const updateData: any = {};
    if (email !== undefined) updateData.email = email;
    if (password !== undefined) updateData.password = password;
    if (refAdmin !== undefined) updateData.refAdmin = refAdmin;
    if (workingHours !== undefined) updateData.workingHours = workingHours;

    // Update the user
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      updateData,
      { new: true, runValidators: true }
    )
      .select('-__v')
      .populate('refAdmin', 'name email company')
      .lean()
      .exec();

    if (!updatedUser) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found after update',
      });
      return;
    }

    // Remove sensitive fields from response
    const { password: _, isDeleted, deletedAt, deletedBy, ...userResponse } = updatedUser;

    res.status(200).json({
      message: 'User updated successfully',
      user: userResponse,
    });

    logger.info('User updated successfully', {
      userId: updatedUser._id,
      email: updatedUser.email,
      updatedFields: Object.keys(updateData),
      updatedBy: req.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while updating user', {
      error: err,
      userId: req.params.userId,
      requestBody: req.body,
    });
  }
};

export default updateUser;
