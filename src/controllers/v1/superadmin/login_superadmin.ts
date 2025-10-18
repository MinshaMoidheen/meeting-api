import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import SuperAdmin from '../../../models/superadmin';
import { superAdminLoginSchema } from '../../../validations/superadmin';
import { logger } from '../../../lib/winston';
import config from '../../../config';

export const loginSuperAdmin = async (req: Request, res: Response) => {
  try {
    // Validate request body
    const validatedData = superAdminLoginSchema.parse(req.body);

    // Find super admin by email and include password
    const superAdmin = await SuperAdmin.findOne({ 
      email: validatedData.email,
      isActive: true,
      isDeleted: { $ne: true }
    }).select('+password');

    if (!superAdmin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(validatedData.password, superAdmin.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Generate tokens using the same structure as regular login
    const tokenPayload = {
      id: superAdmin._id.toString(),
      email: superAdmin.email,
      type: 'superadmin',
    };

    const accessToken = jwt.sign(
      tokenPayload,
      config.JWT_ACCESS_SECRET,
      { expiresIn: config.ACCESS_TOKEN_EXPIRY }
    );

    const refreshToken = jwt.sign(
      tokenPayload,
      config.JWT_REFRESH_SECRET,
      { expiresIn: config.REFRESH_TOKEN_EXPIRY }
    );

    const tokens = { accessToken, refreshToken };

    // Remove password from response
    const superAdminResponse = {
      _id: superAdmin._id,
      name: superAdmin.name,
      email: superAdmin.email,
      isActive: superAdmin.isActive,
    };

    logger.info(`Super admin logged in: ${superAdmin.email}`);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        superAdmin: superAdminResponse,
        tokens,
      },
    });
  } catch (error: any) {
    logger.error('Error logging in super admin:', error);

    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }

    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
