import { logger } from '@/lib/winston';
import Attendance from '@/models/attendance';
import MonthlyAttendance from '@/models/monthly_attendance';
import User from '@/models/user';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import Face from '@/models/face';
import { verifyUserFaceWithStoredData } from '@/lib/face_verification_helper';
import { isWithinAttendanceRadius, isValidGPS } from '@/utils/gps';
import type { Request, Response } from 'express';

// Utility function to check if current time is within working hours
const isWithinWorkingHours = (
  currentTime: Date,
  workingHours: {
    punchInStart: string;
    punchInEnd: string;
    punchOutStart: string;
    punchOutEnd: string;
  },
  attendanceType: 'punchin' | 'punchout'
): { isValid: boolean; isLate: boolean; isEarly: boolean; description: string } => {
  const currentHour = currentTime.getHours();
  const currentMinute = currentTime.getMinutes();
  const currentTimeInMinutes = currentHour * 60 + currentMinute;

  if (attendanceType === 'punchin') {
    const [startHour, startMinute] = workingHours.punchInStart.split(':').map(Number);
    const [endHour, endMinute] = workingHours.punchInEnd.split(':').map(Number);
    
    const startTimeInMinutes = startHour * 60 + startMinute;
    const endTimeInMinutes = endHour * 60 + endMinute;
    
    if (currentTimeInMinutes < startTimeInMinutes) {
      return { isValid: false, isLate: false, isEarly: true, description: 'early_punchin' };
    } else if (currentTimeInMinutes > endTimeInMinutes) {
      return { isValid: false, isLate: true, isEarly: false, description: 'late_punchin' };
    } else {
      return { isValid: true, isLate: false, isEarly: false, description: 'ontime' };
    }
  } else {
    // punchout
    const [startHour, startMinute] = workingHours.punchOutStart.split(':').map(Number);
    const [endHour, endMinute] = workingHours.punchOutEnd.split(':').map(Number);
    
    const startTimeInMinutes = startHour * 60 + startMinute;
    const endTimeInMinutes = endHour * 60 + endMinute;
    
    if (currentTimeInMinutes < startTimeInMinutes) {
      return { isValid: false, isLate: false, isEarly: true, description: 'early_punchout' };
    } else if (currentTimeInMinutes > endTimeInMinutes) {
      return { isValid: false, isLate: true, isEarly: false, description: 'late_punchout' };
    } else {
      return { isValid: true, isLate: false, isEarly: false, description: 'ontime' };
    }
  }
};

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

interface PunchAttendanceRequestBody {
  latitude: number;
  longitude: number;
  attendanceType: 'punchin' | 'punchout';
  accuracy?: number;
  timestamp?: Date;
}

const punchAttendance = async (req: Request, res: Response): Promise<void> => {
  const { latitude, longitude, attendanceType, accuracy, timestamp } =
    req.body as PunchAttendanceRequestBody;

  // Get user ID from JWT token (set by authenticate middleware)
  const userId = (req as any).userId;
  if (!userId) {
    res.status(401).json({
      code: 'Unauthorized',
      message: 'User ID not found in token',
    });
    return;
  }

  // Debug logging
  console.log('Request files:', req.files);
  console.log('Request body:', req.body);
  console.log('Content-Type:', req.headers['content-type']);

  // Get uploaded face image file
  const uploadedFile = req.files?.file as any;
  if (!uploadedFile) {
    res.status(400).json({
      code: 'ImageRequired',
      message: 'Face image file is required for attendance verification',
      debug: {
        files: req.files,
        body: req.body,
        contentType: req.headers['content-type']
      }
    });
    return;
  }

  // Convert uploaded file to base64
  let faceImage: string;
  try {
    faceImage = `data:${uploadedFile.mimetype};base64,${uploadedFile.data.toString('base64')}`;
  } catch (error) {
    res.status(400).json({
      code: 'ImageProcessingError',
      message: 'Failed to process uploaded image. Please ensure the image is valid.',
    });
    return;
  }

  try {
    // Validate GPS coordinates
    if (!isValidGPS(latitude, longitude)) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Invalid GPS coordinates',
      });
      return;
    }

    const userLocation = { latitude, longitude };

    // Verify user exists
    const user = await User.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found',
      });
      return;
    }

    // Get attendance coordinate - first try user's specific coordinate, then fallback to admin's coordinate
    let attendanceCoordinate = null;
    
    if (user.attendanceCoordinateId) {
      // Use user's specific attendance coordinate
      attendanceCoordinate = await AttendanceCoordinate.findOne({
        _id: user.attendanceCoordinateId,
        isDeleted: false,
      });
    }
    
    // Fallback: if no specific coordinate or not found, try to find by adminId
    if (!attendanceCoordinate) {
      attendanceCoordinate = await AttendanceCoordinate.findOne({
        adminId: user.refAdmin,
        isDeleted: false,
      });
    }
    
    if (!attendanceCoordinate) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Attendance coordinate not configured for this user. Please contact your administrator to set up attendance coordinates.',
      });
      return;
    }

    // Check if user is within attendance radius
    const isWithinRadius = isWithinAttendanceRadius(userLocation, {
      latitude: attendanceCoordinate.latitude,
      longitude: attendanceCoordinate.longitude,
      radius: attendanceCoordinate.radius,
    });

    // Get user's face data
    const userFace = await Face.findOne({ userId, isDeleted: false });
    
    // Initialize variables for tracking validation results
    let faceVerificationResult = null;
    let attendanceStatus = 'failed';
    let failureReasons: string[] = [];
    let attendanceDescription: string[] = [];

    // Check face registration and verify face
    if (!userFace) {
      failureReasons.push('Face data not registered');
      attendanceDescription.push('face_not_registered');
    } else {
      // Verify face using stored face encodings
      const verificationResult = await verifyUserFaceWithStoredData(
        userId,
        faceImage,
        0.8 // Default threshold
      );

      if (!verificationResult.success) {
        failureReasons.push(verificationResult.message || 'Face verification service error');
        attendanceDescription.push('face_verification_error');
      } else if (!verificationResult.match) {
        failureReasons.push(verificationResult.message || 'Face verification failed - confidence below threshold');
        attendanceDescription.push('face_mismatch');
      } else {
        // Face verification successful
        faceVerificationResult = {
          success: true,
          match: true,
          confidence: verificationResult.confidence,
          userId: verificationResult.userId,
          message: verificationResult.message,
        };
      }
    }

    // Check location
    if (!isWithinRadius) {
      failureReasons.push('Outside attendance radius');
      attendanceDescription.push('location_out_of_range');
    }

    // Get current day, month and year
    const currentTime = new Date();
    const currentDay = currentTime.getDate();
    const currentMonth = currentTime.getMonth() + 1; // getMonth() returns 0-11, we need 1-12
    const currentYear = currentTime.getFullYear();

    // Check working hours for time validation
    let timeValidation = { isValid: true, isLate: false, isEarly: false, description: 'ontime' };
    
    if (attendanceCoordinate.workingHours) {
      timeValidation = isWithinWorkingHours(currentTime, attendanceCoordinate.workingHours, attendanceType);
      
      if (!timeValidation.isValid) {
        // Outside working hours - mark as half day but still allow attendance
        if (timeValidation.isLate) {
          attendanceDescription.push('halfday'); // Late punch in/out results in half day
        } else if (timeValidation.isEarly) {
          attendanceDescription.push('halfday'); // Early punch in/out results in half day
        }
      } else {
        // Valid time, check if it's on time or late/early but within acceptable range
        if (timeValidation.description === 'ontime') {
          attendanceDescription.push('ontime');
        } else {
          attendanceDescription.push('halfday');
        }
      }
    } else {
      // No working hours defined, default to ontime
      attendanceDescription.push('ontime');
    }

    // Determine if attendance should be accepted
    const shouldAcceptAttendance = isWithinRadius && 
                                 userFace && 
                                 faceVerificationResult?.success && 
                                 faceVerificationResult?.match;

    if (shouldAcceptAttendance) {
      attendanceStatus = 'success';
      // Don't override attendanceDescription here as it's already set based on time validation
    } else {
      attendanceStatus = 'failed';
      // If no specific failure reasons, add general failure
      if (failureReasons.length === 0) {
        failureReasons.push('Unknown validation error');
        attendanceDescription.push('validation_failed');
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
      punched: true, // Only check for punched attendances
      createdAt: {
        $gte: today,
        $lt: tomorrow,
      },
      isDeleted: false,
    });

    // Only create/update attendance records for successful punches
    if (shouldAcceptAttendance) {
      if (existingAttendance) {
        // Update existing attendance record
        if (attendanceType === 'punchin') {
          if (existingAttendance.attStatus.punchin && existingAttendance.attStatus.punchin.dateAndTime) {
            res.status(400).json({
              code: 'AlreadyPunchedIn',
              message: 'You have already punched in today',
            });
            return;
          }
          existingAttendance.attStatus.punchin = { dateAndTime: currentTime };
        } else {
          // Punch out logic
          if (existingAttendance.attStatus.punchout && existingAttendance.attStatus.punchout.dateAndTime) {
            res.status(400).json({
              code: 'AlreadyPunchedOut',
              message: 'You have already punched out today',
            });
            return;
          }
          if (!existingAttendance.attStatus.punchin || !existingAttendance.attStatus.punchin.dateAndTime) {
            res.status(400).json({
              code: 'NoPunchIn',
              message: 'You must punch in before punching out',
            });
            return;
          }
          existingAttendance.attStatus.punchout = { dateAndTime: currentTime };
        }

        // Update description, punched status, and attendance count for successful attendance
        existingAttendance.attDesc = attendanceDescription as ('late' | 'ontime' | 'halfday' | 'early_punchin' | 'late_punchin' | 'early_punchout' | 'late_punchout' | 'face_not_registered' | 'face_mismatch' | 'face_verification_error' | 'location_out_of_range' | 'validation_failed')[];
        existingAttendance.punched = true; // Set to true only when face detection passes
        
        // Set attendance count: 1 for ontime, 0.5 for halfday
        if (attendanceDescription.includes('ontime')) {
          existingAttendance.attendanceCount = 1;
        } else if (attendanceDescription.includes('halfday')) {
          existingAttendance.attendanceCount = 0.5;
        } else {
          existingAttendance.attendanceCount = 1; // Default to 1 for successful attendance
        }
        
        await existingAttendance.save();
      } else {
        // Create new attendance record for successful attendance
        const attendanceData: any = {
          userId,
          attendanceCoordinateRef: attendanceCoordinate._id,
          faceRef: userFace._id,
          attStatus: {},
          attDesc: attendanceDescription,
          punched: true, // Set to true only when face detection passes
          attendanceCount: 0, // Will be set based on description
          day: currentDay,
          month: currentMonth,
          year: currentYear,
        };

        if (attendanceType === 'punchin') {
          attendanceData.attStatus.punchin = { dateAndTime: currentTime };
        } else {
          // For punch out without existing record, user must punch in first
          res.status(400).json({
            code: 'NoPunchIn',
            message: 'You must punch in before punching out',
          });
          return;
        }

        // Set attendance count: 1 for ontime, 0.5 for halfday
        if (attendanceDescription.includes('ontime')) {
          attendanceData.attendanceCount = 1;
        } else if (attendanceDescription.includes('halfday')) {
          attendanceData.attendanceCount = 0.5;
        } else {
          attendanceData.attendanceCount = 1; // Default to 1 for successful attendance
        }

        existingAttendance = await Attendance.create(attendanceData);
      }

      // Update monthly attendance totals when punching out
      if (attendanceType === 'punchout' && existingAttendance.attStatus.punchout && existingAttendance.attStatus.punchout.dateAndTime) {
        await updateMonthlyAttendance(
          userId,
          attendanceCoordinate._id.toString(),
          existingAttendance.attendanceCount,
          currentMonth,
          currentYear
        );
      }
    } else {
      // For failed punches, don't create any attendance record
      // Just return the failure response
      let errorCode = 'ValidationFailed';
      if (failureReasons.some(reason => reason.includes('Face data not registered'))) {
        errorCode = 'FaceNotRegistered';
      } else if (failureReasons.some(reason => reason.includes('Face verification'))) {
        errorCode = 'FaceVerificationFailed';
      } else if (failureReasons.some(reason => reason.includes('Outside attendance radius'))) {
        errorCode = 'LocationOutOfRange';
      }

      res.status(400).json({
        code: errorCode,
        message: `Punch ${attendanceType} failed: ${failureReasons.join(', ')}`,
        status: 'failed',
        failureReasons: failureReasons,
        faceVerification: faceVerificationResult ? {
          success: faceVerificationResult.success,
          match: faceVerificationResult.match,
          confidence: faceVerificationResult.confidence,
          message: faceVerificationResult.message,
        } : null,
        location: {
          withinRadius: isWithinRadius,
          userLocation: userLocation,
          coordinateLocation: {
            latitude: attendanceCoordinate.latitude,
            longitude: attendanceCoordinate.longitude,
          },
          radius: attendanceCoordinate.radius,
        },
      });

      logger.warn('Attendance punch failed - no record created', {
        userId: user._id,
        attendanceType: attendanceType,
        failureReasons: failureReasons,
        faceVerification: faceVerificationResult,
        userLocation: userLocation,
        isWithinRadius: isWithinRadius,
      });
      return; // Exit early for failed punches
    }

    // Populate related data for response (only for successful punches)
    await existingAttendance.populate([
      { path: 'userId', select: 'email designation' },
      { path: 'attendanceCoordinateRef', select: 'desc longitude latitude radius' },
      { path: 'faceRef', select: 'userId' }
    ]);

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...attendanceResponse } = existingAttendance.toObject();

    // Return success response for punched attendance
    res.status(200).json({
      message: `Punch ${attendanceType} successful`,
      attendance: attendanceResponse,
      status: 'success',
      faceVerification: {
        success: true,
        confidence: faceVerificationResult?.confidence || 0,
      },
      location: {
        withinRadius: true,
        userLocation: userLocation,
        coordinateLocation: {
          latitude: attendanceCoordinate.latitude,
          longitude: attendanceCoordinate.longitude,
        },
        radius: attendanceCoordinate.radius,
      },
      timeValidation: {
        isValid: timeValidation.isValid,
        isLate: timeValidation.isLate,
        isEarly: timeValidation.isEarly,
        description: timeValidation.description,
        workingHours: attendanceCoordinate.workingHours,
      },
    });

    logger.info('Attendance punch successful', {
      userId: user._id,
      attendanceType: attendanceType,
      attendanceId: existingAttendance._id,
      faceConfidence: faceVerificationResult?.confidence || 0,
      userLocation: userLocation,
    });
  } catch (err) {
    console.log('=== ATTENDANCE PUNCH ERROR ===');
    console.log('Error:', err);
    console.log('Error message:', (err as Error).message);
    console.log('Error stack:', (err as Error).stack);
    
    // Check if it's a specific error type
    if (err instanceof Error) {
      // Handle specific error types
      if (err.message.includes('Face verification')) {
        res.status(400).json({
          code: 'FaceVerificationError',
          message: err.message,
        });
        return;
      } else if (err.message.includes('GPS') || err.message.includes('location')) {
        res.status(400).json({
          code: 'LocationError',
          message: err.message,
        });
        return;
      } else if (err.message.includes('database') || err.message.includes('MongoDB')) {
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
    
    logger.error('Error during attendance punch', {
      error: err,
      requestBody: req.body,
      userId: (req as any).userId,
    });
  }
};

export default punchAttendance;
