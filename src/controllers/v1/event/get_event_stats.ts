import { logger } from '@/lib/winston';
import Event from '@/models/event';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getEventStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const { adminId, startDate, endDate, groupBy = 'month' } = req.query;

    // Build base query based on user role and access control
    let baseQuery: any = { isDeleted: { $ne: true } };

    // Access control logic
    if (req.userRole === 'admin') {
      // Admin can see stats for their own events + events created by users under them with accessTo 'all'
      const usersUnderAdmin = await User.find({ refAdmin: req.userId, isDeleted: { $ne: true } }).select('_id');
      const userIds = usersUnderAdmin.map(user => user._id);
      
      baseQuery = {
        $or: [
          { createdBy: req.userId }, // Events created by admin
          { createdBy: { $in: userIds }, accessTo: 'all' } // Events created by users under this admin with accessTo 'all'
        ],
        isDeleted: { $ne: true }
      };
    } else if (req.userRole === 'user') {
      // User can see stats for their own events + admin's events with accessTo 'all'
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
        isDeleted: { $ne: true }
      };
    } else if (req.userRole === 'superadmin') {
      // SuperAdmin can see stats for all events
      baseQuery = { isDeleted: { $ne: true } };
    }

    // Add date range filter if provided
    if (startDate && endDate) {
      const start = new Date(startDate as string);
      const end = new Date(endDate as string);
      baseQuery.startDate = { $gte: start, $lte: end };
    }

    // Get basic stats
    const totalEvents = await Event.countDocuments(baseQuery);
    
    // Get events by access type
    const eventsByAccess = await Event.aggregate([
      { $match: baseQuery },
      {
        $group: {
          _id: '$accessTo',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get events by level
    const eventsByLevel = await Event.aggregate([
      { $match: baseQuery },
      {
        $group: {
          _id: '$eventLevel',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get events by time period based on groupBy
    let timeGroupQuery: any = {};
    if (groupBy === 'day') {
      timeGroupQuery = {
        $group: {
          _id: {
            year: { $year: '$startDate' },
            month: { $month: '$startDate' },
            day: { $dayOfMonth: '$startDate' }
          },
          count: { $sum: 1 }
        }
      };
    } else if (groupBy === 'week') {
      timeGroupQuery = {
        $group: {
          _id: {
            year: { $year: '$startDate' },
            week: { $week: '$startDate' }
          },
          count: { $sum: 1 }
        }
      };
    } else if (groupBy === 'month') {
      timeGroupQuery = {
        $group: {
          _id: {
            year: { $year: '$startDate' },
            month: { $month: '$startDate' }
          },
          count: { $sum: 1 }
        }
      };
    }

    const eventsByTime = await Event.aggregate([
      { $match: baseQuery },
      timeGroupQuery,
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Get upcoming events (events starting in the next 30 days)
    const upcomingEventsQuery = {
      ...baseQuery,
      startDate: { $gte: new Date(), $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
    };
    const upcomingEvents = await Event.countDocuments(upcomingEventsQuery);

    // Get past events
    const pastEventsQuery = {
      ...baseQuery,
      endDate: { $lt: new Date() }
    };
    const pastEvents = await Event.countDocuments(pastEventsQuery);

    // Get current events (events happening now)
    const now = new Date();
    const currentEventsQuery = {
      ...baseQuery,
      startDate: { $lte: now },
      endDate: { $gte: now }
    };
    const currentEvents = await Event.countDocuments(currentEventsQuery);

    const stats = {
      totalEvents,
      upcomingEvents,
      pastEvents,
      currentEvents,
      eventsByAccess: eventsByAccess.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {} as Record<string, number>),
      eventsByLevel: eventsByLevel.reduce((acc, item) => {
        acc[item._id] = item.count;
        return acc;
      }, {} as Record<string, number>),
      eventsByTime,
      groupBy
    };

    res.status(200).json({
      message: 'Event statistics retrieved successfully',
      stats,
    });

    logger.info('Event statistics retrieved successfully', {
      totalEvents,
      userRole: req.userRole,
      adminId: req.adminId,
      groupBy,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting event statistics', {
      error: err,
    });
  }
};

export default getEventStats;
