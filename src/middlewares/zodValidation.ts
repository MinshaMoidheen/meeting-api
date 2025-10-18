import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema, ZodError, ZodIssue } from 'zod';
import { logger } from '@/lib/winston';

interface ValidationTarget {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

/**
 * Zod validation middleware
 * @param schemas - Object containing schemas for body, query, and params
 */
export const validate = (schemas: ValidationTarget) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Debug logging
      logger.info('Validation middleware - Request body:', {
        body: req.body,
        bodyType: typeof req.body,
        bodyKeys: req.body ? Object.keys(req.body) : 'undefined',
        contentType: req.get('Content-Type'),
      });

      // Validate body
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }

      // Validate query
      if (schemas.query) {
        console.log('=== ZOD VALIDATION DEBUG - QUERY ===');
        console.log('Original query:', req.query);
        console.log('Query type:', typeof req.query);
        console.log('Query keys:', Object.keys(req.query));
        
        try {
          const parsedQuery = schemas.query.parse(req.query);
          console.log('Query validation successful');
          console.log('Parsed query:', parsedQuery);
          
          // Store parsed query in a custom property instead of overwriting req.query
          (req as any).validatedQuery = parsedQuery;
        } catch (queryError) {
          console.log('Query validation failed:', queryError);
          throw queryError;
        }
        console.log('=== ZOD VALIDATION DEBUG - QUERY END ===');
      }

      // Validate params
      if (schemas.params) {
        req.params = schemas.params.parse(req.params) as any;
      }

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const errorMessages = error.issues.map((err: ZodIssue) => ({
          field: err.path.join('.'),
          message: err.message,
        }));

        logger.warn('Validation error', {
          errors: errorMessages,
          body: req.body,
          query: req.query,
          params: req.params,
        });

        res.status(400).json({
          code: 'ValidationError',
          message: 'Validation failed',
          errors: errorMessages,
        });
        return;
      }

      logger.error('Validation middleware error', { error });
      res.status(500).json({
        code: 'ServerError',
        message: 'Internal server error',
      });
    }
  };
};

/**
 * Custom validation for email uniqueness across User and Admin models
 */
export const validateEmailUniqueness = (model: 'user' | 'admin') => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;
      if (!email) {
        next();
        return;
      }

      // Import models dynamically to avoid circular dependencies
      const User = (await import('@/models/user')).default;
      const Admin = (await import('@/models/admin')).default;

      if (model === 'user') {
        // Check if email exists in User model
        const userExists = await User.exists({ email, isDeleted: false });
        if (userExists) {
          res.status(400).json({
            code: 'ValidationError',
            message: 'User with this email already exists',
          });
          return;
        }
        
        // Check if email exists in Admin model
        const adminExists = await Admin.exists({ email, isDeleted: false });
        if (adminExists) {
          res.status(400).json({
            code: 'ValidationError',
            message: 'Email is already registered as an admin',
          });
          return;
        }
      } else if (model === 'admin') {
        // Check if email exists in Admin model
        const adminExists = await Admin.exists({ email, isDeleted: false });
        if (adminExists) {
          res.status(400).json({
            code: 'ValidationError',
            message: 'Admin with this email already exists',
          });
          return;
        }
        
        // Check if email exists in User model
        const userExists = await User.exists({ email, isDeleted: false });
        if (userExists) {
          res.status(400).json({
            code: 'ValidationError',
            message: 'Email is already registered as a user',
          });
          return;
        }
      }

      next();
    } catch (error) {
      logger.error('Email uniqueness validation error', { error });
      res.status(500).json({
        code: 'ServerError',
        message: 'Internal server error',
      });
    }
  };
};

/**
 * Custom validation for email uniqueness during updates
 */
export const validateEmailUniquenessUpdate = (model: 'user' | 'admin') => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;
      if (!email) {
        next();
        return;
      }

      // Import models dynamically to avoid circular dependencies
      const User = (await import('@/models/user')).default;
      const Admin = (await import('@/models/admin')).default;

      const currentId = model === 'user' ? req.params.userId : req.params.adminId;

      if (model === 'user') {
        // Check if email exists in User model (excluding current user)
        const userExists = await User.exists({ 
          email, 
          _id: { $ne: currentId },
          isDeleted: false 
        });
        if (userExists) {
          res.status(400).json({
            code: 'ValidationError',
            message: 'User with this email already exists',
          });
          return;
        }
        
        // Check if email exists in Admin model
        const adminExists = await Admin.exists({ email, isDeleted: false });
        if (adminExists) {
          res.status(400).json({
            code: 'ValidationError',
            message: 'Email is already registered as an admin',
          });
          return;
        }
      } else if (model === 'admin') {
        // Check if email exists in Admin model (excluding current admin)
        const adminExists = await Admin.exists({ 
          email, 
          _id: { $ne: currentId },
          isDeleted: false 
        });
        if (adminExists) {
          res.status(400).json({
            code: 'ValidationError',
            message: 'Admin with this email already exists',
          });
          return;
        }
        
        // Check if email exists in User model
        const userExists = await User.exists({ email, isDeleted: false });
        if (userExists) {
          res.status(400).json({
            code: 'ValidationError',
            message: 'Email is already registered as a user',
          });
          return;
        }
      }

      next();
    } catch (error) {
      logger.error('Email uniqueness update validation error', { error });
      res.status(500).json({
        code: 'ServerError',
        message: 'Internal server error',
      });
    }
  };
};
