import { logger } from '@/lib/winston';
import MonthlyAttendance from '@/models/monthly_attendance';
import type { Request, Response } from 'express';

const getMonthlyAttendanceById = async (req: Request, res: Response): Promise<void> => {
  try {
    const monthlyAttendanceId = req.params.monthlyAttendanceId;

    const monthlyAttendance = await MonthlyAttendance.findOne({
      _id: monthlyAttendanceId,
      isDeleted: { $ne: true },
    })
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
      .lean()
      .exec();

    if (!monthlyAttendance) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Monthly attendance not found',
      });
      return;
    }

    res.status(200).json({
      message: 'Monthly attendance retrieved successfully',
      monthlyAttendance,
    });

    logger.info('Monthly attendance retrieved successfully', {
      monthlyAttendanceId: monthlyAttendance._id,
      userId: monthlyAttendance.userId,
      month: monthlyAttendance.month,
      year: monthlyAttendance.year,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting monthly attendance by ID', {
      error: err,
      monthlyAttendanceId: req.params.monthlyAttendanceId,
    });
  }
};

export default getMonthlyAttendanceById;
