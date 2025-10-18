import config from '@/config';
import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import type { Request, Response } from 'express';

const getTodayAttendanceByUserId = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId;
    const limit = parseInt(req.query.limit as string) || config.defaultResLimit;
    let offset = parseInt(req.query.offset as string) || config.defaultResOffset;

    // Get today's date range (start of day to end of day)
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    // Build query object for today's attendance only (only punched attendances)
    const query: any = {
      userId,
      isDeleted: { $ne: true },
      punched: true, // Only get successfully punched attendances
      createdAt: {
        $gte: startOfDay,
        $lt: endOfDay,
      },
    };

    const total = await Attendance.countDocuments(query);

    if (offset >= total && total > 0) {
      offset = 0;
    }

    const attendances = await Attendance.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { path: 'userId', select: 'email firstName lastName' },
        { path: 'attendanceCoordinateRef', select: 'desc longitude latitude radius' },
        { path: 'faceRef', select: 'userId' }
      ])
      .limit(limit)
      .skip(offset)
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    const hasMore = offset + limit < total;
    const currentPage = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      message: 'Today\'s attendance records retrieved successfully',
      attendances,
      total,
      limit,
      offset,
      pagination: {
        currentPage,
        totalPages,
        hasMore,
        totalItems: total,
      },
      filters: {
        userId,
        date: today.toISOString().split('T')[0], // YYYY-MM-DD format
        dateRange: {
          start: startOfDay.toISOString(),
          end: endOfDay.toISOString(),
        },
      },
    });

    logger.info('Today\'s attendance records retrieved successfully', {
      userId,
      totalAttendancesReturned: attendances.length,
      totalAttendances: total,
      limit,
      offset,
      date: today.toISOString().split('T')[0],
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting today\'s attendance by user ID', {
      error: err,
      userId: req.params.userId,
    });
  }
};

export default getTodayAttendanceByUserId;
