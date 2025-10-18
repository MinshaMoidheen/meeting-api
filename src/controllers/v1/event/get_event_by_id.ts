import { logger } from '@/lib/winston';
import Event from '@/models/event';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getEventById = async (req: Request, res: Response): Promise<void> => {
  try {
    const { eventId } = req.params;

    // Build base query based on user role and access control
    let baseQuery: any = { _id: eventId, isDeleted: { $ne: true } };

    // Access control logic
    if (req.userRole === 'admin') {
      // Admin can see their own events + events created by users under them with accessTo 'all'
      const usersUnderAdmin = await User.find({ refAdmin: req.userId, isDeleted: { $ne: true } }).select('_id');
      const userIds = usersUnderAdmin.map(user => user._id);
      
      baseQuery = {
        _id: eventId,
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
        _id: eventId,
        $or: [
          { createdBy: req.userId }, // Events created by the user
          { createdBy: user.refAdmin, accessTo: 'all' } // Admin's events with accessTo 'all'
        ],
        isDeleted: { $ne: true }
      };
    } else if (req.userRole === 'superadmin') {
      // SuperAdmin can see all events
      baseQuery = {
        _id: eventId,
        isDeleted: { $ne: true }
      };
    }

    const event = await Event.findOne(baseQuery)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate({
        path: 'createdBy',
        select: 'name email company designation'
      })
      .lean()
      .exec();

    if (!event) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Event not found or access denied',
      });
      return;
    }

    res.status(200).json({
      message: 'Event retrieved successfully',
      event,
    });

    logger.info('Event retrieved successfully', {
      eventId,
      eventTitle: event.eventTitle,
      userRole: req.userRole,
      adminId: req.adminId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting event by ID', {
      error: err,
      eventId: req.params.eventId,
    });
  }
};

export default getEventById;
