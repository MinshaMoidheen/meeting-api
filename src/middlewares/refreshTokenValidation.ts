import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { logger } from '@/lib/winston';

// Extend Request interface to include refreshToken
declare global {
  namespace Express {
    interface Request {
      refreshToken?: string;
    }
  }
}

const refreshTokenSchema = z
  .string()
  .min(1, 'Refresh token required')
  .regex(/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/, 'Invalid refresh token format');

export const validateRefreshToken = (req: Request, res: Response, next: NextFunction) => {
  try {
    const refreshToken = req.cookies.refreshToken as string;

    if (!refreshToken) {
      res.status(400).json({
        code: 'ValidationError',
        message: 'Refresh token required',
      });
      return;
    }

    // Validate token format
    refreshTokenSchema.parse(refreshToken);

    // Add validated token to request 
    req.refreshToken = refreshToken;
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorMessages = error.issues.map((err: z.ZodIssue) => ({
        field: 'refreshToken',
        message: err.message,
      }));

      logger.warn('Refresh token validation error', {
        errors: errorMessages,
      });

      res.status(400).json({
        code: 'ValidationError',
        message: 'Invalid refresh token',
        errors: errorMessages,
      });
      return;
    }

    logger.error('Refresh token validation middleware error', { error });
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
  }
};
