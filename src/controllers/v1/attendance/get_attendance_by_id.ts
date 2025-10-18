import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import type { Request, Response } from 'express';

const getAttendanceById = async (req: Request, res: Response): Promise<void> => {
  try {
    const attendanceId = req.params.attendanceId;

    // Validate ObjectId format
    if (!attendanceId || !/^[0-9a-fA-F]{24}$/.test(attendanceId)) {
      res.status(400).json({
        code: 'ValidationError',
        message: 'Invalid attendance ID format',
      });
      return;
    }

    const attendance = await Attendance.findOne({
      _id: attendanceId,
      isDeleted: { $ne: true },
      punched: true, // Only get successfully punched attendances
    })
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'userId', 
          select: 'email designation refAdmin',
          populate: {
            path: 'refAdmin',
            select: 'name email company'
          },
          options: { strictPopulate: false }
        },
        { 
          path: 'attendanceCoordinateRef', 
          select: 'desc longitude latitude radius workingHours adminId',
          populate: {
            path: 'adminId',
            select: 'name email company'
          },
          options: { strictPopulate: false }
        },
        { 
          path: 'faceRef', 
          select: 'userId',
          populate: {
            path: 'userId',
            select: 'email designation'
          },
          options: { strictPopulate: false }
        }
      ])
      .lean()
      .exec();

    if (!attendance) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance not found',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...attendanceResponse } = attendance;

    res.status(200).json({
      message: 'Attendance retrieved successfully',
      attendance: attendanceResponse,
    });

    logger.info('Attendance retrieved successfully', {
      attendanceId: attendance._id,
      userId: attendance.userId,
      attDesc: attendance.attDesc,
    });
  } catch (err) {
    logger.error('Error while getting attendance by ID', {
      error: err instanceof Error ? err.message : err,
      stack: err instanceof Error ? err.stack : undefined,
      attendanceId: req.params.attendanceId,
    });
    
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
  }
};

export default getAttendanceById;
