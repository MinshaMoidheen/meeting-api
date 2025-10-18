import { logger } from '@/lib/winston';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import type { Request, Response } from 'express';

const deleteAttendanceCoordinate = async (req: Request, res: Response): Promise<void> => {
  const coordinateId = req.params.attendanceCoordinateId;

  try {
    // Check if attendance coordinate exists
    const existingCoordinate = await AttendanceCoordinate.findOne({
      _id: coordinateId,
      isDeleted: { $ne: true },
    });

    if (!existingCoordinate) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance coordinate not found',
      });
      return;
    }

    // Soft delete the attendance coordinate
    const deletedCoordinate = await AttendanceCoordinate.findByIdAndUpdate(
      coordinateId,
      {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: coordinateId, // Self-deletion for now
      },
      { new: true }
    )
      .select('-__v')
      .populate('adminId', 'name email company')
      .lean()
      .exec();

    if (!deletedCoordinate) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance coordinate not found after deletion',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...coordinateResponse } = deletedCoordinate;

    res.status(200).json({
      message: 'Attendance coordinate deleted successfully',
      attendanceCoordinate: coordinateResponse,
    });

    logger.info('Attendance coordinate deleted successfully', {
      coordinateId: deletedCoordinate._id,
      desc: deletedCoordinate.desc,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while deleting attendance coordinate', {
      error: err,
      coordinateId: req.params.coordinateId,
    });
  }
};

export default deleteAttendanceCoordinate;
