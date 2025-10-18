import { logger } from '@/lib/winston';
import Event from '@/models/event';
import User from '@/models/user';
import type { Request, Response } from 'express';

const deleteEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { eventId } = req.params;

    // Build access control query
    let accessQuery: any = {
      _id: eventId,
      isDeleted: { $ne: true }
    };

    // Handle access control based on user role
    if (req.userRole === 'superadmin') {
      // SuperAdmin can delete any event - no additional filtering needed
      // accessQuery remains as is
    } else if (req.userRole === 'admin') {
      // Admin can delete events they created + events created by users under them
      const usersUnderAdmin = await User.find({ refAdmin: req.userId, isDeleted: { $ne: true } }).select('_id');
      const userIds = usersUnderAdmin.map(user => user._id);
      
      accessQuery.$or = [
        { createdBy: req.userId }, // Events created by admin
        { createdBy: { $in: userIds } } // Events created by users under this admin
      ];
    } else if (req.userRole === 'user') {
      // User can only delete events they created
      accessQuery.createdBy = req.userId;
    }

    // Find the event and verify ownership
    const existingEvent = await Event.findOne(accessQuery);

    if (!existingEvent) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Event not found or access denied',
      });
      return;
    }

    // Soft delete the event
    const deletedEvent = await Event.findByIdAndUpdate(
      eventId,
      {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: req.userId,
      },
      { new: true }
    )
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate({
        path: 'createdBy',
        select: 'name email company designation'
      })
      .lean()
      .exec();

    if (!deletedEvent) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Event not found after deletion',
      });
      return;
    }

    res.status(200).json({
      message: 'Event deleted successfully',
      event: deletedEvent,
    });

    logger.info('Event deleted successfully', {
      eventId,
      eventTitle: deletedEvent.eventTitle,
      deletedBy: req.userId || 'unknown',
      userRole: req.userRole || 'unknown',
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while deleting event', {
      error: err,
      eventId: req.params.eventId,
      userId: req.userId || 'unknown',
      userRole: req.userRole || 'unknown',
    });
  }
};

export default deleteEvent;
