import { logger } from '@/lib/winston';
import Face from '@/models/face';
import type { Request, Response } from 'express';

const getFaceByUserId = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId;

    const face = await Face.findOne({
      userId: userId,
      isDeleted: { $ne: true },
    })
      .select('-__v')
      .populate('userId', 'email')
      .lean()
      .exec();

    if (!face) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Face data not found for this user',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...faceResponse } = face;

    res.status(200).json({
      message: 'Face data retrieved successfully',
      face: faceResponse,
    });

    logger.info('Face data retrieved successfully by userId', {
      faceId: face._id,
      userId: face.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting face data by userId', {
      error: err,
      userId: req.params.userId,
    });
  }
};

export default getFaceByUserId;
