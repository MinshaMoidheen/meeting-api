import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import MonthlyAttendance from '@/models/monthly_attendance';
import User from '@/models/user';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import type { Request, Response } from 'express';

// Helper function to update monthly attendance totals
const updateMonthlyAttendance = async (
  userId: string,
  attendanceCoordinateRef: string,
  attendanceCount: number,
  month: number,
  year: number
): Promise<void> => {
  try {
    // Get or create monthly attendance record
    const monthlyAttendance = await (MonthlyAttendance as any).getOrCreateMonthlyAttendance(
      userId,
      attendanceCoordinateRef,
      month,
      year
    );

    // Update the monthly totals
    monthlyAttendance.totalAttendanceDays += 1;
    monthlyAttendance.totalAttendanceCount += attendanceCount;
    
    // Recalculate attendance percentage
    if (monthlyAttendance.workingDaysInMonth > 0) {
      monthlyAttendance.attendancePercentage = (monthlyAttendance.totalAttendanceCount / monthlyAttendance.workingDaysInMonth) * 100;
    }

    await monthlyAttendance.save();

    logger.info('Monthly attendance updated', {
      userId,
      attendanceCoordinateRef,
      month,
      year,
      totalAttendanceDays: monthlyAttendance.totalAttendanceDays,
      totalAttendanceCount: monthlyAttendance.totalAttendanceCount,
      attendancePercentage: monthlyAttendance.attendancePercentage,
    });
  } catch (error) {
    logger.error('Failed to update monthly attendance', {
      error,
      userId,
      attendanceCoordinateRef,
      month,
      year,
      attendanceCount,
    });
    // Don't throw error here as it shouldn't break the main attendance flow
  }
};

interface PunchoutAdminAttendanceRequestBody {
  userId: string;
  attendanceCoordinateRef?: string;
  customTime?: Date;
  reason?: string;
}

const punchoutAdminAttendance = async (req: Request, res: Response): Promise<void> => {
  const { userId, attendanceCoordinateRef, customTime, reason } = req.body as PunchoutAdminAttendanceRequestBody;

  // Get admin ID from JWT token (set by authenticate middleware)
  const adminId = (req as any).userId;
  if (!adminId) {
    res.status(401).json({
      code: 'Unauthorized',
      message: 'Admin ID not found in token',
    });
    return;
  }

  try {
    // Validate required fields
    if (!userId) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'User ID is required',
      });
      return;
    }

    // Verify user exists
    const user = await User.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found',
      });
      return;
    }

    // Get attendance coordinate
    let attendanceCoordinate = null;
    
    if (attendanceCoordinateRef) {
      // Use provided attendance coordinate
      attendanceCoordinate = await AttendanceCoordinate.findOne({
        _id: attendanceCoordinateRef,
        isDeleted: false,
      });
    } else if (user.attendanceCoordinateId) {
      // Use user's specific attendance coordinate
      attendanceCoordinate = await AttendanceCoordinate.findOne({
        _id: user.attendanceCoordinateId,
        isDeleted: false,
      });
    } else {
      // Fallback: try to find by adminId
      attendanceCoordinate = await AttendanceCoordinate.findOne({
        adminId: user.refAdmin,
        isDeleted: false,
      });
    }
    
    if (!attendanceCoordinate) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance coordinate not configured for this user',
      });
      return;
    }

    // Get current time or use custom time
    const currentTime = customTime ? new Date(customTime) : new Date();
    const currentDay = currentTime.getDate();
    const currentMonth = currentTime.getMonth() + 1;
    const currentYear = currentTime.getFullYear();

    // Validate custom punch-out time against attendance coordinate limits
    if (customTime && attendanceCoordinate.workingHours) {
      const workingHours = attendanceCoordinate.workingHours;
      
      // Parse punch-out end time from working hours
      const [punchOutEndHour, punchOutEndMinute] = workingHours.punchOutEnd.split(':').map(Number);
      
      // Create maximum allowed punch-out time for today
      const maxPunchOutTime = new Date(currentTime);
      maxPunchOutTime.setHours(punchOutEndHour, punchOutEndMinute, 0, 0);
      
      // Check if custom time is after the maximum allowed punch-out time
      if (currentTime > maxPunchOutTime) {
        res.status(400).json({
          code: 'InvalidPunchOutTime',
          message: `Custom punch-out time cannot be later than ${workingHours.punchOutEnd}. Maximum allowed time is ${maxPunchOutTime.toLocaleTimeString()}`,
          maxAllowedTime: workingHours.punchOutEnd,
          providedTime: currentTime.toLocaleTimeString(),
        });
        return;
      }
    }

    // Check if user already has punched attendance record for today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let existingAttendance = await Attendance.findOne({
      userId,
      attendanceCoordinateRef: attendanceCoordinate._id,
      punched: true,
      createdAt: {
        $gte: today,
        $lt: tomorrow,
      },
      isDeleted: false,
    });

    if (!existingAttendance) {
      res.status(404).json({
        code: 'NotFound',
        message: 'No attendance record found for today. User must punch in first.',
      });
      return;
    }

    // Check if user has already punched out
    if (existingAttendance.attStatus.punchout && existingAttendance.attStatus.punchout.dateAndTime) {
      res.status(400).json({
        code: 'AlreadyPunchedOut',
        message: 'User has already punched out today',
      });
      return;
    }

    // Check if user has punched in
    if (!existingAttendance.attStatus.punchin || !existingAttendance.attStatus.punchin.dateAndTime) {
      res.status(400).json({
        code: 'NoPunchIn',
        message: 'User must punch in before punching out',
      });
      return;
    }

    // Update attendance record with punch out
    existingAttendance.attStatus.punchout = { dateAndTime: currentTime };
    
    // Update attendance description to include admin punch out
    const updatedAttDesc = [...existingAttendance.attDesc];
    if (!updatedAttDesc.includes('admin_punchout')) {
      updatedAttDesc.push('admin_punchout');
    }
    existingAttendance.attDesc = updatedAttDesc as ('late' | 'ontime' | 'halfday' | 'early_punchin' | 'late_punchin' | 'early_punchout' | 'late_punchout' | 'face_not_registered' | 'face_mismatch' | 'face_verification_error' | 'location_out_of_range' | 'validation_failed' | 'admin_punchin' | 'admin_punchout')[];

    // Calculate attendance count based on actual working time vs expected working hours
    if (attendanceCoordinate.workingHours) {
      const workingHours = attendanceCoordinate.workingHours;
      const punchInTime = existingAttendance.attStatus.punchin.dateAndTime;
      const punchOutTime = currentTime;
      
      // Parse working hours from attendance coordinate
      const [punchInStartHour, punchInStartMinute] = workingHours.punchInStart.split(':').map(Number);
      const [punchInEndHour, punchInEndMinute] = workingHours.punchInEnd.split(':').map(Number);
      const [punchOutStartHour, punchOutStartMinute] = workingHours.punchOutStart.split(':').map(Number);
      const [punchOutEndHour, punchOutEndMinute] = workingHours.punchOutEnd.split(':').map(Number);
      
      // Convert to minutes for easier calculation
      const punchInStartMinutes = punchInStartHour * 60 + punchInStartMinute;
      const punchInEndMinutes = punchInEndHour * 60 + punchInEndMinute;
      const punchOutStartMinutes = punchOutStartHour * 60 + punchOutStartMinute;
      const punchOutEndMinutes = punchOutEndHour * 60 + punchOutEndMinute;
      
      // Get actual punch times in minutes
      const actualPunchInMinutes = punchInTime.getHours() * 60 + punchInTime.getMinutes();
      const actualPunchOutMinutes = punchOutTime.getHours() * 60 + punchOutTime.getMinutes();
      
      // Calculate expected working time
      const expectedWorkingMinutes = punchOutEndMinutes - punchInStartMinutes;
      const expectedWorkingHours = expectedWorkingMinutes / 60;
      
      // Calculate actual working time
      const actualWorkingMinutes = actualPunchOutMinutes - actualPunchInMinutes;
      const actualWorkingHours = actualWorkingMinutes / 60;
      
      // Determine attendance status based on timing
      let isLatePunchIn = false;
      let isEarlyPunchOut = false;
      let isLatePunchOut = false;
      let isHalfDay = false;
      
      // Check punch-in timing
      if (actualPunchInMinutes > punchInEndMinutes) {
        isLatePunchIn = true;
        isHalfDay = true;
        if (!updatedAttDesc.includes('late_punchin')) {
          updatedAttDesc.push('late_punchin');
        }
      }
      
      // Check punch-out timing
      if (actualPunchOutMinutes < punchOutStartMinutes) {
        isEarlyPunchOut = true;
        isHalfDay = true;
        if (!updatedAttDesc.includes('early_punchout')) {
          updatedAttDesc.push('early_punchout');
        }
      } else if (actualPunchOutMinutes > punchOutEndMinutes) {
        isLatePunchOut = true;
        if (!updatedAttDesc.includes('late_punchout')) {
          updatedAttDesc.push('late_punchout');
        }
      }
      
      // Check if working hours are sufficient for full day
      const workingHoursPercentage = (actualWorkingHours / expectedWorkingHours) * 100;
      
      // If working hours are less than 80% of expected, mark as half day
      if (workingHoursPercentage < 80) {
        isHalfDay = true;
        if (!updatedAttDesc.includes('halfday')) {
          updatedAttDesc.push('halfday');
        }
      }
      
      // Set attendance count based on analysis
      if (isHalfDay) {
        existingAttendance.attendanceCount = 0.5;
      } else {
        existingAttendance.attendanceCount = 1;
      }
      
      // Update attendance descriptions
      existingAttendance.attDesc = updatedAttDesc as ('late' | 'ontime' | 'halfday' | 'early_punchin' | 'late_punchin' | 'early_punchout' | 'late_punchout' | 'face_not_registered' | 'face_mismatch' | 'face_verification_error' | 'location_out_of_range' | 'validation_failed' | 'admin_punchin' | 'admin_punchout')[];
      
      // Log detailed calculation for debugging
      logger.info('Attendance calculation based on working hours', {
        userId,
        punchInTime: punchInTime.toISOString(),
        punchOutTime: punchOutTime.toISOString(),
        expectedWorkingHours: expectedWorkingHours.toFixed(2),
        actualWorkingHours: actualWorkingHours.toFixed(2),
        workingHoursPercentage: workingHoursPercentage.toFixed(2),
        isLatePunchIn,
        isEarlyPunchOut,
        isLatePunchOut,
        isHalfDay,
        attendanceCount: existingAttendance.attendanceCount,
        attendanceDescriptions: updatedAttDesc,
        workingHoursConfig: {
          punchInStart: workingHours.punchInStart,
          punchInEnd: workingHours.punchInEnd,
          punchOutStart: workingHours.punchOutStart,
          punchOutEnd: workingHours.punchOutEnd
        }
      });
    } else {
      // No working hours configured, default to full day
      existingAttendance.attendanceCount = 1;
      if (!updatedAttDesc.includes('ontime')) {
        updatedAttDesc.push('ontime');
      }
      existingAttendance.attDesc = updatedAttDesc as ('late' | 'ontime' | 'halfday' | 'early_punchin' | 'late_punchin' | 'early_punchout' | 'late_punchout' | 'face_not_registered' | 'face_mismatch' | 'face_verification_error' | 'location_out_of_range' | 'validation_failed' | 'admin_punchin' | 'admin_punchout')[];
      
      logger.info('No working hours configured, defaulting to full day', {
        userId,
        punchInTime: existingAttendance.attStatus.punchin.dateAndTime.toISOString(),
        punchOutTime: currentTime.toISOString(),
        attendanceCount: existingAttendance.attendanceCount
      });
    }

    await existingAttendance.save();

    // Update monthly attendance totals
    await updateMonthlyAttendance(
      userId,
      attendanceCoordinate._id.toString(),
      existingAttendance.attendanceCount,
      currentMonth,
      currentYear
    );

    // Populate related data for response
    await existingAttendance.populate([
      { path: 'userId', select: 'email designation' },
      { path: 'attendanceCoordinateRef', select: 'desc longitude latitude radius' },
    ]);

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...attendanceResponse } = existingAttendance.toObject();

    // Return success response
    res.status(200).json({
      message: 'Punch out successful',
      attendance: attendanceResponse,
      status: 'success',
      adminAction: {
        adminId,
        action: 'punchout',
        timestamp: currentTime,
        reason: reason || 'Admin manual punch out',
      },
    });

    logger.info('Admin punch out successful', {
      adminId,
      userId,
      attendanceId: existingAttendance._id,
      punchOutTime: currentTime,
      reason: reason || 'Admin manual punch out',
    });

  } catch (err) {
    console.log('=== ADMIN PUNCH OUT ERROR ===');
    console.log('Error:', err);
    console.log('Error message:', (err as Error).message);
    console.log('Error stack:', (err as Error).stack);
    
    // Check if it's a specific error type
    if (err instanceof Error) {
      if (err.message.includes('database') || err.message.includes('MongoDB')) {
        res.status(500).json({
          code: 'DatabaseError',
          message: 'Database operation failed. Please try again.',
        });
        return;
      }
    }
    
    // Generic error response
    res.status(500).json({
      code: 'ServerError',
      message: 'An unexpected error occurred. Please try again.',
    });
    
    logger.error('Error during admin punch out', {
      error: err,
      requestBody: req.body,
      adminId: (req as any).userId,
    });
  }
};

export default punchoutAdminAttendance;
