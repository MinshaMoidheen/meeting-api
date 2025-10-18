import { logger } from '@/lib/winston';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import Admin from '@/models/admin';
import type { Request, Response } from 'express';
import type { IAttendanceCoordinate } from '@/models/attendance_coordinate';

// Helper function to validate working hours
const validateWorkingHours = (workingHours: any): { isValid: boolean; error?: string } => {
  if (!workingHours) return { isValid: true };
  
  const { punchInStart, punchInEnd, punchOutStart, punchOutEnd } = workingHours;
  
  // Check if all required fields are present
  if (!punchInStart || !punchInEnd || !punchOutStart || !punchOutEnd) {
    return { isValid: false, error: 'All working hours fields are required' };
  }
  
  // Validate time format (HH:MM)
  const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
  if (!timeRegex.test(punchInStart) || !timeRegex.test(punchInEnd) || 
      !timeRegex.test(punchOutStart) || !timeRegex.test(punchOutEnd)) {
    return { isValid: false, error: 'Invalid time format. Use HH:MM (e.g., 09:00)' };
  }
  
  // Convert to minutes for comparison
  const timeToMinutes = (time: string): number => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };
  
  const punchInStartMinutes = timeToMinutes(punchInStart);
  const punchInEndMinutes = timeToMinutes(punchInEnd);
  const punchOutStartMinutes = timeToMinutes(punchOutStart);
  const punchOutEndMinutes = timeToMinutes(punchOutEnd);
  
  // Check if punch in start is before punch in end
  if (punchInStartMinutes >= punchInEndMinutes) {
    return { isValid: false, error: 'Punch in start time must be before punch in end time' };
  }
  
  // Check if punch out start is before punch out end
  if (punchOutStartMinutes >= punchOutEndMinutes) {
    return { isValid: false, error: 'Punch out start time must be before punch out end time' };
  }
  
  return { isValid: true };
};

type UpdateAttendanceCoordinateRequestBody = Partial<
  Pick<IAttendanceCoordinate, 'desc' | 'longitude' | 'latitude' | 'adminId' | 'radius' | 'workingHours'>
>;

const updateAttendanceCoordinate = async (req: Request, res: Response): Promise<void> => {
  const coordinateId = req.params.attendanceCoordinateId;
  const { desc, longitude, latitude, adminId, radius, workingHours } =
    req.body as UpdateAttendanceCoordinateRequestBody;

  try {
    // Validate working hours if provided
    if (workingHours) {
      const validation = validateWorkingHours(workingHours);
      if (!validation.isValid) {
        res.status(400).json({
          code: 'BadRequest',
          message: validation.error,
        });
        return;
      }
    }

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

    // Verify admin exists if adminId is being updated
    if (adminId) {
      const admin = await Admin.findOne({ _id: adminId, isDeleted: false });
      if (!admin) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'Admin not found',
        });
        return;
      }
    }

    // Process working hours if provided (no conversion needed for strings)
    let processedWorkingHours = undefined;
    if (workingHours) {
      processedWorkingHours = {
        punchInStart: workingHours.punchInStart,
        punchInEnd: workingHours.punchInEnd,
        punchOutStart: workingHours.punchOutStart,
        punchOutEnd: workingHours.punchOutEnd,
      };
    }

    // Build update object
    const updateData: any = {};
    if (desc !== undefined) updateData.desc = desc;
    if (longitude !== undefined) updateData.longitude = longitude;
    if (latitude !== undefined) updateData.latitude = latitude;
    if (adminId !== undefined) updateData.adminId = adminId;
    if (radius !== undefined) updateData.radius = radius;
    if (workingHours !== undefined) updateData.workingHours = processedWorkingHours;

    // Update the attendance coordinate
    const updatedCoordinate = await AttendanceCoordinate.findByIdAndUpdate(
      coordinateId,
      updateData,
      { new: true, runValidators: true }
    )
      .select('-__v')
      .populate('adminId', 'name email company')
      .lean()
      .exec();

    if (!updatedCoordinate) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance coordinate not found after update',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...coordinateResponse } = updatedCoordinate;

    res.status(200).json({
      message: 'Attendance coordinate updated successfully',
      attendanceCoordinate: coordinateResponse,
    });

    logger.info('Attendance coordinate updated successfully', {
      coordinateId: updatedCoordinate._id,
      desc: updatedCoordinate.desc,
      updatedFields: Object.keys(updateData),
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while updating attendance coordinate', {
      error: err,
      coordinateId: req.params.attendanceCoordinateId,
      requestBody: req.body,
    });
  }
};

export default updateAttendanceCoordinate;
