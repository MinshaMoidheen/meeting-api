import { logger } from '@/lib/winston';
import Event from '@/models/event';
import User from '@/models/user';
import { parsePaginationOptions, calculatePagination, createSearchQuery, createSortQuery } from '@/utils/pagination';
import type { Request, Response } from 'express';

const getAllEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const { page, limit, search, sortBy, sortOrder } = parsePaginationOptions(req.query);
    const { eventLevel, accessTo, month, year, startDate, endDate } = req.query;

    // Build base query based on user role and access control
    let baseQuery: any = { isDeleted: { $ne: true } };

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
        $or: [
          { createdBy: req.userId }, // Events created by the user
          { createdBy: user.refAdmin, accessTo: 'all' } // Admin's events with accessTo 'all'
        ],
        isDeleted: { $ne: true }
      };
    } else if (req.userRole === 'superadmin') {
      // SuperAdmin can see all events
      baseQuery = { isDeleted: { $ne: true } };
    }

    // Add search functionality
    const searchQuery = createSearchQuery(search, ['eventTitle', 'eventLevel', 'description', 'location']);
    const query = { ...baseQuery, ...searchQuery };

    // Add filters
    if (eventLevel) {
      query.eventLevel = eventLevel;
    }
    if (accessTo) {
      query.accessTo = accessTo;
    }

    // Add date filters
    if (month && year) {
      const startOfMonth = new Date(Number(year), Number(month) - 1, 1);
      const endOfMonth = new Date(Number(year), Number(month), 0, 23, 59, 59, 999);
      query.startDate = { $gte: startOfMonth, $lte: endOfMonth };
    } else if (startDate && endDate) {
      query.startDate = { $gte: new Date(startDate as string), $lte: new Date(endDate as string) };
    }

    // Get total count
    const total = await Event.countDocuments(query);

    // Calculate skip value for pagination
    const skip = (page - 1) * limit;

    // Get events with pagination
    const events = await Event.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate({
        path: 'createdBy',
        select: 'name email company designation'
      })
      .sort(createSortQuery(sortBy, sortOrder))
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();

    // Calculate pagination info
    const pagination = calculatePagination(total, page, limit);

    res.status(200).json({
      message: 'Events retrieved successfully',
      events,
      pagination,
    });

    logger.info('Events retrieved successfully', {
      totalEventsReturned: events.length,
      totalEvents: total,
      page,
      limit,
      search: search || 'none',
      userRole: req.userRole,
      adminId: req.adminId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting all events', {
      error: err,
    });
  }
};

export default getAllEvents;
