import { logger } from '@/lib/winston';
import User from '@/models/user';
import Admin from '@/models/admin';
import AttendanceCoordinate from '@/models/attendance_coordinate';
import type { Request, Response } from 'express';
import type { IUser } from '@/models/user';

type CreateUserRequestBody = Pick<
  IUser,
  'email' | 'password' | 'refAdmin' | 'designation' | 'workingHours' | 'attendanceCoordinateId'
>;

const createUser = async (req: Request, res: Response): Promise<void> => {
  // Debug logging
  logger.info('Create user request received:', {
    body: req.body,
    bodyType: typeof req.body,
    bodyKeys: req.body ? Object.keys(req.body) : 'undefined',
    contentType: req.get('Content-Type'),
  });

  const { email, password, refAdmin, designation, workingHours, attendanceCoordinateId } =
    req.body as CreateUserRequestBody;
 

  try {
    // Check if user with email already exists
    const existingUser = await User.findOne({ email, isDeleted: false });
    if (existingUser) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'User with this email already exists',
      });
      return;
    }

    // Verify admin exists
    const adminExists = await Admin.findOne({ _id: refAdmin, isDeleted: false });
    if (!adminExists) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Referenced admin not found',
      });
      return;
    }

    // Verify attendance coordinate exists (if provided)
    if (attendanceCoordinateId) {
      const coordinateExists = await AttendanceCoordinate.findOne({ 
        _id: attendanceCoordinateId, 
        isDeleted: { $ne: true } 
      });
      if (!coordinateExists) {
        res.status(400).json({
          code: 'BadRequest',
          message: 'Referenced attendance coordinate not found',
        });
        return;
      }
    }

    // Create new user
    const userData = {
      email,
      password,
      refAdmin,
      designation,
      workingHours,
      attendanceCoordinateId,
    };

    

    const newUser = await User.create(userData);

    

    // Populate admin details and attendance coordinate
    await newUser.populate([
      { path: 'refAdmin', select: 'name email company' },
      { path: 'attendanceCoordinateId', select: 'desc latitude longitude radius' }
    ]);

    


    // Return success response (exclude password)
    const { password: _, ...userResponse } = newUser.toObject();

    res.status(201).json({
      message: 'User created successfully',
      user: userResponse,
    });

    logger.info('New user created successfully', {
      userId: newUser._id,
      email: newUser.email,
      refAdmin: newUser.refAdmin,
      workingHours: newUser.workingHours,
      attendanceCoordinateId: newUser.attendanceCoordinateId,
      createdBy: req.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during user creation', {
      error: err,
      requestBody: req.body,
    });
  }
};

export default createUser;
