import { logger } from '@/lib/winston';
import Face from '@/models/face';
import User from '@/models/user';
import type { Request, Response } from 'express';
import type { IFace } from '@/models/face';

type CreateFaceRequestBody = Pick<IFace, 'userId' | 'faceData'>;

const createFace = async (req: Request, res: Response): Promise<void> => {
  const { userId, faceData } = req.body as CreateFaceRequestBody;

  try {
    // Check if user exists
    const user = await User.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'User not found',
      });
      return;
    }

    // Check if face data already exists for this user
    const existingFace = await Face.findOne({ userId, isDeleted: false });
    if (existingFace) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Face data already exists for this user',
      });
      return;
    }

    // Create new face record
    const newFace = await Face.create({
      userId,
      faceData,
    });

    // Populate user details
    await newFace.populate('userId', 'email');

    // Return success response
    const faceResponse = newFace.toObject();

    res.status(201).json({
      message: 'Face data created successfully',
      face: faceResponse,
    });

    logger.info('New face data created successfully', {
      faceId: newFace._id,
      userId: newFace.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during face data creation', {
      error: err,
      requestBody: req.body,
    });
  }
};

export default createFace;
