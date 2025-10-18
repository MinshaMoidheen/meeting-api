import { logger } from '@/lib/winston';
import Face from '@/models/face';
import type { Request, Response } from 'express';
import type { IFace } from '@/models/face';

type UpdateFaceRequestBody = Partial<Pick<IFace, 'faceData'>>;

const updateFace = async (req: Request, res: Response): Promise<void> => {
  const { faceId } = req.params;
  const { faceData } = req.body as UpdateFaceRequestBody;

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

    // Build update object
    const updateData: any = {};
    if (faceData !== undefined) updateData.faceData = faceData;

    // Update the face data
    const updatedFace = await Face.findByIdAndUpdate(
      faceId,
      updateData,
      { new: true, runValidators: true }
    )
      .select('-__v')
      .populate('userId', 'email')
      .lean()
      .exec();

    if (!updatedFace) {
      res.status(404).json({
        code: 'NotFound',
        message: 'Face data not found after update',
      });
      return;
    }

    // Remove sensitive fields from response
    const { isDeleted, deletedAt, deletedBy, ...faceResponse } = updatedFace;

    res.status(200).json({
      message: 'Face data updated successfully',
      face: faceResponse,
    });

    logger.info('Face data updated successfully', {
      faceId: updatedFace._id,
      userId: updatedFace.userId,
      updatedFields: Object.keys(updateData),
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while updating face data', {
      error: err,
      faceId: req.params.faceId,
      requestBody: req.body,
    });
  }
};

export default updateFace;
