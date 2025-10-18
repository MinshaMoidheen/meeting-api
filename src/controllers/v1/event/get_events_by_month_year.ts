import { logger } from '@/lib/winston';
import Event from '@/models/event';
import User from '@/models/user';
import type { Request, Response } from 'express';

const getEventsByMonthYear = async (req: Request, res: Response): Promise<void> => {
  try {
    const { month, year, adminId } = req.query;

    // Validate month and year
    const monthNum = parseInt(month as string, 10);
    const yearNum = parseInt(year as string, 10);

    if (monthNum < 1 || monthNum > 12) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Month must be between 1 and 12',
      });
      return;
    }

    // Year validation removed - accept any valid year

    // Create date range for the month
    const startOfMonth = new Date(yearNum, monthNum - 1, 1);
    const endOfMonth = new Date(yearNum, monthNum, 0, 23, 59, 59, 999);

    // Build base query based on user role and access control
    let baseQuery: any = {
      isDeleted: { $ne: true },
      startDate: { $gte: startOfMonth, $lte: endOfMonth }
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
        startDate: { $gte: startOfMonth, $lte: endOfMonth }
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
        startDate: { $gte: startOfMonth, $lte: endOfMonth }
      };
    } else if (req.userRole === 'superadmin') {
      // SuperAdmin can see all events
      baseQuery = {
        isDeleted: { $ne: true },
        startDate: { $gte: startOfMonth, $lte: endOfMonth }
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
      month: monthNum,
      year: yearNum,
      totalEvents: events.length,
    });

    logger.info('Events retrieved by month/year successfully', {
      month: monthNum,
      year: yearNum,
      totalEvents: events.length,
      userRole: req.userRole,
      userId: req.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting events by month/year', {
      error: err,
      month: req.query.month,
      year: req.query.year,
    });
  }
};

export default getEventsByMonthYear;
