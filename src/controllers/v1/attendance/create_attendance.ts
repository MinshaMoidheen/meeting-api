import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import Face from '@/models/face';
import type { Request, Response } from 'express';
import type { IAttendance } from '@/models/attendance';

type CreateAttendanceRequestBody = Pick<
  IAttendance,
  'userId' | 'attendanceCoordinateRef' | 'faceRef' | 'attStatus' | 'attDesc'
>;

const createAttendance = async (req: Request, res: Response): Promise<void> => {
  const { userId, attendanceCoordinateRef, faceRef, attStatus, attDesc } =
    req.body as CreateAttendanceRequestBody;

  try {
    // Verify user exists
    const user = await User.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'User not found',
      });
      return;
    }

    // Verify attendance coordinate exists
    const attendanceCoordinate = await AttendanceCoordinate.findOne({ 
      _id: attendanceCoordinateRef, 
      isDeleted: false 
    });
    if (!attendanceCoordinate) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Attendance coordinate not found',
      });
      return;
    }

    // Verify face data exists
    const face = await Face.findOne({ _id: faceRef, isDeleted: false });
    if (!face) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Face data not found',
      });
      return;
    }

    // Create new attendance record
    const newAttendance = await Attendance.create({
      userId,
      attendanceCoordinateRef,
      faceRef,
      attStatus,
      attDesc,
    });

    // Populate related data
    await newAttendance.populate([
      { path: 'userId', select: 'email' },
      { path: 'attendanceCoordinateRef', select: 'desc longitude latitude radius' },
      { path: 'faceRef', select: 'userId' }
    ]);

    // Return success response
    const attendanceResponse = newAttendance.toObject();

    res.status(201).json({
      message: 'Attendance created successfully',
      attendance: attendanceResponse,
    });

    logger.info('New attendance created successfully', {
      attendanceId: newAttendance._id,
      userId: newAttendance.userId,
      attDesc: newAttendance.attDesc,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during attendance creation', {
      error: err,
      requestBody: req.body,
    });
  }
};

export default createAttendance;
