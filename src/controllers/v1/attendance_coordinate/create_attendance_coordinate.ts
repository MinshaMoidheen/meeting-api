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

type CreateAttendanceCoordinateRequestBody = Pick<
  IAttendanceCoordinate,
  'desc' | 'longitude' | 'latitude' | 'adminId' | 'radius' | 'workingHours'
>;

const createAttendanceCoordinate = async (req: Request, res: Response): Promise<void> => {
  const { desc, longitude, latitude, adminId, radius, workingHours } =
    req.body as CreateAttendanceCoordinateRequestBody;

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

    // Verify admin exists
    const admin = await Admin.findOne({ _id: adminId, isDeleted: false });
    if (!admin) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Admin not found',
      });
      return;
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

    // Create new attendance coordinate
    const newAttendanceCoordinate = await AttendanceCoordinate.create({
      desc,
      longitude,
      latitude,
      adminId,
      radius,
      workingHours: processedWorkingHours,
    });

    // Populate admin details
    await newAttendanceCoordinate.populate('adminId', 'name email company');

    // Return success response
    const coordinateResponse = newAttendanceCoordinate.toObject();

    res.status(201).json({
      message: 'Attendance coordinate created successfully',
      attendanceCoordinate: coordinateResponse,
    });

    logger.info('New attendance coordinate created successfully', {
      coordinateId: newAttendanceCoordinate._id,
      desc: newAttendanceCoordinate.desc,
      adminId: newAttendanceCoordinate.adminId,
      radius: newAttendanceCoordinate.radius,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during attendance coordinate creation', {
      error: err,
      requestBody: req.body,
    });
  }
};

export default createAttendanceCoordinate;
