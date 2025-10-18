import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import type { Request, Response } from 'express';

const deleteAttendance = async (req: Request, res: Response): Promise<void> => {
  const attendanceId = req.params.attendanceId;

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

    // Soft delete the attendance
    const deletedAttendance = await Attendance.findByIdAndUpdate(
      attendanceId,
      {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: attendanceId, // Self-deletion for now
      },
      { new: true }
    )
      .select('-__v')
      .populate([
        { path: 'userId', select: 'email' },
        { path: 'attendanceCoordinateRef', select: 'desc longitude latitude radius' },
        { path: 'faceRef', select: 'userId' }
      ])
      .lean()
      .exec();

    if (!deletedAttendance) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance not found after deletion',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...attendanceResponse } = deletedAttendance;

    res.status(200).json({
      message: 'Attendance deleted successfully',
      attendance: attendanceResponse,
    });

    logger.info('Attendance deleted successfully', {
      attendanceId: deletedAttendance._id,
      userId: deletedAttendance.userId,
      attDesc: deletedAttendance.attDesc,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while deleting attendance', {
      error: err,
      attendanceId: req.params.attendanceId,
    });
  }
};

export default deleteAttendance;
