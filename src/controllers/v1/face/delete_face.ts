import { logger } from '@/lib/winston';
import Face from '@/models/face';
import type { Request, Response } from 'express';

const deleteFace = async (req: Request, res: Response): Promise<void> => {
  const faceId = req.params.faceId;

  try {
    // Check if face data exists
    const existingFace = await Face.findOne({
      _id: faceId,
      isDeleted: { $ne: true },
    });

    if (!existingFace) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Face data not found',
      });
      return;
    }

    // Soft delete the face data
    const deletedFace = await Face.findByIdAndUpdate(
      faceId,
      {
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: faceId, // Self-deletion for now
      },
      { new: true }
    )
      .select('-__v')
      .populate('userId', 'email')
      .lean()
      .exec();

    if (!deletedFace) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Face data not found after deletion',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...faceResponse } = deletedFace;

    res.status(200).json({
      message: 'Face data deleted successfully',
      face: faceResponse,
    });

    logger.info('Face data deleted successfully', {
      faceId: deletedFace._id,
      userId: deletedFace.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while deleting face data', {
      error: err,
      faceId: req.params.faceId,
    });
  }
};

export default deleteFace;
