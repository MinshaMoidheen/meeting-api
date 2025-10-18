import config from '@/config';
import { logger } from '@/lib/winston';
import MonthlyAttendance from '@/models/monthly_attendance';
import type { Request, Response } from 'express';

const getMonthlyAttendanceByUser = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId;
    const limit = parseInt(req.query.limit as string) || config.defaultResLimit;
    let offset = parseInt(req.query.offset as string) || config.defaultResOffset;
    const month = req.query.month as string;
    const year = req.query.year as string;

    // Build query
    const query: any = { 
      userId,
      isDeleted: { $ne: true } 
    };
    if (month) query.month = parseInt(month);
    if (year) query.year = parseInt(year);

    const total = await MonthlyAttendance.countDocuments(query);

    if (offset >= total && total > 0) {
      offset = 0;
    }

    const monthlyAttendances = await MonthlyAttendance.find(query)
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'userId', 
          select: 'email designation refAdmin',
          populate: {
            path: 'refAdmin',
            select: 'name email company'
          }
        },
        { 
          path: 'attendanceCoordinateRef', 
          select: 'desc longitude latitude radius workingHours adminId',
          populate: {
            path: 'adminId',
            select: 'name email company'
          }
        }
      ])
      .limit(limit)
      .skip(offset)
      .sort({ year: -1, month: -1 })
      .lean()
      .exec();

    const hasMore = offset + limit < total;
    const currentPage = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
      message: 'User monthly attendances retrieved successfully',
      monthlyAttendances,
      total,
      limit,
      offset,
      pagination: {
        currentPage,
        totalPages,
        hasMore,
        totalItems: total,
      },
    });

    logger.info('User monthly attendances retrieved successfully', {
      userId,
      totalMonthlyAttendancesReturned: monthlyAttendances.length,
      totalMonthlyAttendances: total,
      limit,
      offset,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting user monthly attendances', {
      error: err,
      userId: req.params.userId,
    });
  }
};

export default getMonthlyAttendanceByUser;
