import { logger } from '@/lib/winston';

import User from '@/models/user';
import Admin from '@/models/admin';
import SuperAdmin from '@/models/superadmin';

import type { Request, Response, NextFunction } from 'express';

export type AuthRole = 'admin' | 'user' | 'superadmin';

const authorize = (roles: AuthRole[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const userId = req.userId;
    const userRole = req.userRole;

    try {
      // Check if user has required role from token
      if (!userRole || !roles.includes(userRole as AuthRole)) {
        res.status(403).json({
          code: 'AuthorizationError',
          message: 'Access denied, insufficient permissions',
        });
        return;
      }

      // For superadmin, verify they exist and are active
      if (userRole === 'superadmin') {
        const superAdmin = await SuperAdmin.findById(userId).select('isActive isDeleted').exec();
        if (!superAdmin || !superAdmin.isActive || superAdmin.isDeleted) {
          res.status(403).json({
            code: 'AuthorizationError',
            message: 'Super admin account is inactive or not found',
          });
          return;
        }
      }

      // For admin, verify they exist and are active
      if (userRole === 'admin') {
        const admin = await Admin.findById(userId).select('isDeleted').exec();
        if (!admin || admin.isDeleted) {
          res.status(403).json({
            code: 'AuthorizationError',
            message: 'Admin account is inactive or not found',
          });
          return;
        }
      }

      // For user, verify they exist and are active
      if (userRole === 'user') {
        const user = await User.findById(userId).select('isDeleted').exec();
        if (!user || user.isDeleted) {
          res.status(403).json({
            code: 'AuthorizationError',
            message: 'User account is inactive or not found',
          });
          return;
        }
      }

      return next();
    } catch (err) {
      res.status(500).json({
        code: 'ServerError',
        message: 'Internal server error',
        error: err,
      });
      logger.error('Error while authorizing user', err);
    }
  };
};

export default authorize;
