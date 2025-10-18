import SuperAdmin from '../models/superadmin';
import config from '../config';
import { logger } from '@/lib/winston';

export const generateSuperAdminAccount = async (): Promise<void> => {
  try {
    const superadmin = await SuperAdmin.findOne({
      email: config.SUPERADMIN_MAIL,
      isDeleted: { $ne: true }
    });

    if (superadmin) {
      logger.info('Super admin account already exists', {
        email: config.SUPERADMIN_MAIL,
      });
      return;
    }

    await SuperAdmin.create({
      name: config.SUPERADMIN_USERNAME,
      email: config.SUPERADMIN_MAIL,
      password: config.SUPERADMIN_PASSWORD,
      isActive: true,
    });

    logger.info('Super admin account created successfully!', {
      name: config.SUPERADMIN_USERNAME,
      email: config.SUPERADMIN_MAIL,
    });
  } catch (error) {
    logger.error('Error creating super admin account:', error);
    throw error;
  }
};