import { logger } from '@/lib/winston';
import Admin from '@/models/admin';
import type { Request, Response } from 'express';
import type { IAdmin } from '@/models/admin';

type CreateAdminRequestBody = Pick<
  IAdmin,
  'name' | 'email' | 'password' | 'company' | 'workingDays'
>;

const createAdmin = async (req: Request, res: Response): Promise<void> => {
  const { name, email, password, company, workingDays } =
    req.body as CreateAdminRequestBody;

  try {
    // Check if admin with email already exists
    const existingAdmin = await Admin.findOne({ email, isDeleted: false });
    if (existingAdmin) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Admin with this email already exists',
      });
      return;
    }

    // Create new admin
    const newAdmin = await Admin.create({
      name,
      email,
      password,
      company,
      workingDays,
    });

    // Return success response (exclude password)
    const { password: _, ...adminResponse } = newAdmin.toObject();

    res.status(201).json({
      message: 'Admin created successfully',
      admin: adminResponse,
    });

    logger.info('New admin created successfully', {
      adminId: newAdmin._id,
      name: newAdmin.name,
      email: newAdmin.email,
      company: newAdmin.company,
      workingDays: newAdmin.workingDays,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during admin creation', {
      error: err,
      requestBody: req.body,
    });
  }
};

export default createAdmin;
