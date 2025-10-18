import { logger } from '@/lib/winston';
import Event from '@/models/event';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getEventsByDateRange = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, adminId } = req.query;

    // Validate dates
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Invalid date format',
      });
      return;
    }

    if (start > end) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Start date must be before or equal to end date',
      });
      return;
    }

    // Build base query based on user role and access control
    let baseQuery: any = {
      isDeleted: { $ne: true },
      startDate: { $gte: start, $lte: end }
    };

    // Access control logic
    if (req.userRole === 'admin') {
      // Admin can see their own events + events created by users under them with accessTo 'all'
      const usersUnderAdmin = await User.find({ refAdmin: req.userId, isDeleted: { $ne: true } }).select('_id');
      const userIds = usersUnderAdmin.map(user => user._id);
      
      baseQuery = {
        $or: [
          { createdBy: req.userId }, // Events created by admin
          { createdBy: { $in: userIds }, accessTo: 'all' } // Events created by users under this admin with accessTo 'all'
        ],
        isDeleted: { $ne: true },
        startDate: { $gte: start, $lte: end }
      };
    } else if (req.userRole === 'user') {
      // User can see their own events + admin's events with accessTo 'all'
      const user = await User.findById(req.userId).select('refAdmin');
      if (!user) {
        res.status(404).json({
          code: 'NotFound',
          message: 'User not found',
        });
        return;
      }
      
      baseQuery = {
        $or: [
          { createdBy: req.userId }, // Events created by the user
          { createdBy: user.refAdmin, accessTo: 'all' } // Admin's events with accessTo 'all'
        ],
        isDeleted: { $ne: true },
        startDate: { $gte: start, $lte: end }
      };
    } else if (req.userRole === 'superadmin') {
      // SuperAdmin can see all events
      baseQuery = {
        isDeleted: { $ne: true },
        startDate: { $gte: start, $lte: end }
      };
    }

    const events = await Event.find(baseQuery)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate({
        path: 'createdBy',
        select: 'name email company designation'
      })
      .sort({ startDate: 1 })
      .lean()
      .exec();

    res.status(200).json({
      message: 'Events retrieved successfully',
      events,
      startDate: start,
      endDate: end,
      totalEvents: events.length,
    });

    logger.info('Events retrieved by date range successfully', {
      startDate: start,
      endDate: end,
      totalEvents: events.length,
      userRole: req.userRole,
      adminId: req.adminId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting events by date range', {
      error: err,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
  }
};

export default getEventsByDateRange;
