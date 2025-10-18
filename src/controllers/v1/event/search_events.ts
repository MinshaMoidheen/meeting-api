import { logger } from '@/lib/winston';
import Event from '@/models/event';
import User from '@/models/user';
import type { Request, Response } from 'express';

const searchEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const { query, adminId, eventLevel, accessTo, limit = 20 } = req.query;

    if (!query || (query as string).trim().length === 0) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Search query is required',
      });
      return;
    }

    // Build search query
    const searchRegex = new RegExp((query as string).trim(), 'i');
    const searchQuery = {
      $or: [
        { eventTitle: searchRegex },
        { eventLevel: searchRegex },
        { description: searchRegex },
        { location: searchRegex }
      ]
    };

    // Build base query based on user role and access control
    let baseQuery: any = {
      isDeleted: { $ne: true },
      ...searchQuery
    };

    // Access control logic
    if (req.userRole === 'admin') {
      // Admin can see their own events + events created by users under them with accessTo 'all'
      const usersUnderAdmin = await User.find({ refAdmin: req.userId, isDeleted: { $ne: true } }).select('_id');
      const userIds = usersUnderAdmin.map(user => user._id);
      
      baseQuery = {
        $and: [
          {
            $or: [
              { createdBy: req.userId }, // Events created by admin
              { createdBy: { $in: userIds }, accessTo: 'all' } // Events created by users under this admin with accessTo 'all'
            ]
          },
          searchQuery
        ],
        isDeleted: { $ne: true }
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
        $and: [
          {
            $or: [
              { createdBy: req.userId }, // Events created by the user
              { createdBy: user.refAdmin, accessTo: 'all' } // Admin's events with accessTo 'all'
            ]
          },
          searchQuery
        ],
        isDeleted: { $ne: true }
      };
    } else if (req.userRole === 'superadmin') {
      // SuperAdmin can see all events
      baseQuery = {
        $and: [
          searchQuery
        ],
        isDeleted: { $ne: true }
      };
    }

    // Add additional filters
    if (eventLevel) {
      baseQuery.eventLevel = eventLevel;
    }
    if (accessTo) {
      baseQuery.accessTo = accessTo;
    }

    const limitNum = Math.min(parseInt(limit as string, 10) || 20, 50);

    const events = await Event.find(baseQuery)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate({
        path: 'createdBy',
        select: 'name email company designation'
      })
      .sort({ startDate: -1 })
      .limit(limitNum)
      .lean()
      .exec();

    res.status(200).json({
      message: 'Events search completed successfully',
      events,
      searchQuery: query,
      totalEvents: events.length,
      limit: limitNum,
    });

    logger.info('Events search completed successfully', {
      searchQuery: query,
      totalEvents: events.length,
      userRole: req.userRole,
      adminId: req.adminId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while searching events', {
      error: err,
      searchQuery: req.query.query,
    });
  }
};

export default searchEvents;
