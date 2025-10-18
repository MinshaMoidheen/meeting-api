import { Request, Response } from 'express';
import SuperAdmin from '../../../models/superadmin';
import { createSuperAdminSchema } from '../../../validations/superadmin';
import { logger } from '../../../lib/winston';

export const createSuperAdmin = async (req: Request, res: Response) => {
  try {
    // Validate request body
    const validatedData = createSuperAdminSchema.parse(req.body);

    // Check if super admin with this email already exists
    const existingSuperAdmin = await SuperAdmin.findOne({ 
      email: validatedData.email,
      isDeleted: { $ne: true }
    });

    if (existingSuperAdmin) {
      return res.status(409).json({
        success: false,
        message: 'Super admin with this email already exists',
      });
    }

    // Create new super admin
    const superAdmin = new SuperAdmin(validatedData);
    await superAdmin.save();

    // Remove password from response
    const superAdminResponse = {
      _id: superAdmin._id,
      name: superAdmin.name,
      email: superAdmin.email,
      isActive: superAdmin.isActive,
      createdAt: superAdmin.createdAt,
      updatedAt: superAdmin.updatedAt,
    };

    logger.info(`Super admin created: ${superAdmin.email}`);

    res.status(201).json({
      success: true,
      message: 'Super admin created successfully',
      data: superAdminResponse,
    });
  } catch (error: any) {
    logger.error('Error creating super admin:', error);

    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Super admin with this email already exists',
      });
    }

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
