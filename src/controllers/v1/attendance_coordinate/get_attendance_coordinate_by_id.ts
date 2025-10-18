import { logger } from '@/lib/winston';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import type { Request, Response } from 'express';

const getAttendanceCoordinateById = async (req: Request, res: Response): Promise<void> => {
  try {
    const coordinateId = req.params.attendanceCoordinateId;

    const attendanceCoordinate = await AttendanceCoordinate.findOne({
      _id: coordinateId,
      isDeleted: { $ne: true },
    })
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate([
        { 
          path: 'adminId', 
          select: 'name email company' 
        }
      ])
      .lean()
      .exec();

    if (!attendanceCoordinate) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance coordinate not found',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...coordinateResponse } = attendanceCoordinate;

    res.status(200).json({
      message: 'Attendance coordinate retrieved successfully',
      attendanceCoordinate: coordinateResponse,
    });

    logger.info('Attendance coordinate retrieved successfully', {
      coordinateId: attendanceCoordinate._id,
      desc: attendanceCoordinate.desc,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting attendance coordinate by ID', {
      error: err,
      coordinateId: req.params.attendanceCoordinateId,
    });
  }
};

export default getAttendanceCoordinateById;
