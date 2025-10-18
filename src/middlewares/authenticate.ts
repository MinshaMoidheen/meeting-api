import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';

import { verifyAccessToken } from '@/lib/jwt';
import { logger } from '@/lib/winston';

import type { Request, Response, NextFunction } from 'express';
import type { Types } from 'mongoose';

/**
 * @function authenticate
 * @description Middleware to verify the user's access token from Authorization header.
 *              If the token is valid, it attaches the user ID to the request object.
 *              Otherwise, it sends a appropriate error response.
 *              Optionally validates user role against allowed user types.
 *
 * @param {string | string[]} allowedUserTypes - Optional parameter specifying which user types can access the route.
 *                                               Can be 'admin', 'user', 'superadmin', or an array of these values.
 *                                               If not provided, any authenticated user can access.
 * @returns {Function} Express middleware function
 */

const authenticate = (allowedUserTypes?: string | string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
  // Check for token in cookie first, then in Authorization header
  let token: string | undefined;
  
  // Try to get token from cookie first
  if (req.cookies.accessToken) {
    token = req.cookies.accessToken;
  } 
  // Fall back to Authorization header
  else if (req.headers.authorization?.startsWith('Bearer')) {
    const [_, headerToken] = req.headers.authorization.split(' ');
    token = headerToken;
  }

  if (!token) {
    res.status(401).json({
      code: 'AuthenticationError',
      message: 'Access denied, no token provided',
    });
    return;
  }

  try {
    // Verify the token and extract the payload
    const jwtPayload = verifyAccessToken(token) as { 
      userId?: Types.ObjectId; 
      id?: string; 
      email?: string; 
      role?: string;
      type?: string;
      adminId?: Types.ObjectId;
      superAdminId?: Types.ObjectId;
    };

    // Debug logging
    logger.info('JWT Payload extracted', {
      payload: jwtPayload,
      token: token.substring(0, 20) + '...'
    });

    // Handle different token formats (legacy and new)
    if (jwtPayload.userId) {
      req.userId = jwtPayload.userId;
    } else if (jwtPayload.id) {
      req.userId = jwtPayload.id as any;
    } else if (jwtPayload.adminId) {
      req.userId = jwtPayload.adminId;
    } else if (jwtPayload.superAdminId) {
      req.userId = jwtPayload.superAdminId;
    }

    // Store additional payload information
    req.userEmail = jwtPayload.email;
    req.userRole = jwtPayload.type || jwtPayload.role; // Use 'type' field from JWT
    
    // Set adminId for backward compatibility
    if (jwtPayload.adminId) {
      req.adminId = jwtPayload.adminId;
    }
    
    // Set superAdminId for super admin routes
    if (jwtPayload.superAdminId) {
      req.superAdminId = jwtPayload.superAdminId;
    }
    
    // Validate user role if allowedUserTypes is specified
    if (allowedUserTypes) {
      const userRole = jwtPayload.type || jwtPayload.role; // Use 'type' field from JWT
      const allowedTypes = Array.isArray(allowedUserTypes) ? allowedUserTypes : [allowedUserTypes];
      
      if (!userRole || !allowedTypes.includes(userRole)) {
        res.status(403).json({
          code: 'AuthorizationError',
          message: `Access denied. Required user types: ${allowedTypes.join(', ')}. Your role: ${userRole || 'unknown'}`,
        });
        return;
      }
    }
    
    return next();
  } catch (err) {
    if (err instanceof TokenExpiredError) {
      res.status(401).json({
        code: 'AuthenticationError',
        message:
          'Access token has expired, request a new one with refresh token',
      });
      return;
    }

    if (err instanceof JsonWebTokenError) {
      res.status(401).json({
        code: 'AuthenticationError',
        message: 'Access token invalid',
      });
      return;
    }
    //Catch-all for other errors
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
      error: err,
    });
    logger.error('Error during authentication', err);
    }
  };
};

export default authenticate;
