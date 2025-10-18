import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import User from '@/models/user';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import Face from '@/models/face';
import type { Request, Response } from 'express';
import type { IAttendance } from '@/models/attendance';

type UpdateAttendanceRequestBody = Partial<
  Pick<IAttendance, 'userId' | 'attendanceCoordinateRef' | 'faceRef' | 'attStatus' | 'attDesc'>
>;

const updateAttendance = async (req: Request, res: Response): Promise<void> => {
  const { attendanceId } = req.params;
  const { userId, attendanceCoordinateRef, faceRef, attStatus, attDesc } =
    req.body as UpdateAttendanceRequestBody;

  try {
    // Check if attendance exists
    const existingAttendance = await Attendance.findOne({
      _id: attendanceId,
      isDeleted: { $ne: true },
    });

    if (!existingAttendance) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance not found',
      });
      return;
    }

    // Verify user exists if being updated
    if (userId) {
      const user = await User.findOne({ _id: userId, isDeleted: false });
      if (!user) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'User not found',
        });
        return;
      }
    }

    // Verify attendance coordinate exists if being updated
    if (attendanceCoordinateRef) {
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
    }

    // Verify face data exists if being updated
    if (faceRef) {
      const face = await Face.findOne({ _id: faceRef, isDeleted: false });
      if (!face) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'Face data not found',
        });
        return;
      }
    }

    // Build update object
    const updateData: any = {};
    if (userId !== undefined) updateData.userId = userId;
    if (attendanceCoordinateRef !== undefined) updateData.attendanceCoordinateRef = attendanceCoordinateRef;
    if (faceRef !== undefined) updateData.faceRef = faceRef;
    if (attStatus !== undefined) updateData.attStatus = attStatus;
    if (attDesc !== undefined) updateData.attDesc = attDesc;

    // Update the attendance
    const updatedAttendance = await Attendance.findByIdAndUpdate(
      attendanceId,
      updateData,
      { new: true, runValidators: true }
    )
      .select('-__v')
      .populate([
        { path: 'userId', select: 'email' },
        { path: 'attendanceCoordinateRef', select: 'desc longitude latitude radius' },
        { path: 'faceRef', select: 'userId' }
      ])
      .lean()
      .exec();

    if (!updatedAttendance) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance not found after update',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...attendanceResponse } = updatedAttendance;

    res.status(200).json({
      message: 'Attendance updated successfully',
      attendance: attendanceResponse,
    });

    logger.info('Attendance updated successfully', {
      attendanceId: updatedAttendance._id,
      userId: updatedAttendance.userId,
      attDesc: updatedAttendance.attDesc,
      updatedFields: Object.keys(updateData),
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while updating attendance', {
      error: err,
      attendanceId: req.params.attendanceId,
      requestBody: req.body,
    });
  }
};

export default updateAttendance;
