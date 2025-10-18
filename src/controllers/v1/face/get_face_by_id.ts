import { logger } from '@/lib/winston';
import Face from '@/models/face';
import type { Request, Response } from 'express';

const getFaceById = async (req: Request, res: Response): Promise<void> => {
  try {
    const faceId = req.params.faceId;

    const face = await Face.findOne({
      _id: faceId,
      isDeleted: { $ne: true },
    })
      .select('-__v')
      .populate('userId', 'email')
      .lean()
      .exec();

    if (!face) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Face data not found',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...faceResponse } = face;

    res.status(200).json({
      message: 'Face data retrieved successfully',
      face: faceResponse,
    });

    logger.info('Face data retrieved successfully', {
      faceId: face._id,
      userId: face.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while getting face data by ID', {
      error: err,
      faceId: req.params.faceId,
    });
  }
};

export default getFaceById;
