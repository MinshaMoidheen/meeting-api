import * as express from 'express';

import { Types } from 'mongoose';

declare global {
  namespace Express {
    interface Request {
      userId?: Types.ObjectId;
      userEmail?: string;
      userRole?: string;
      adminId?: Types.ObjectId;
      superAdminId?: Types.ObjectId;
      validatedQuery?: any;
    }
  }
}
