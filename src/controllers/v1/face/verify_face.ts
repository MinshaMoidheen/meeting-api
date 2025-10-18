import { logger } from '@/lib/winston';
import Face from '@/models/face';
import User from '@/models/user';
import { compareFaces } from '@/lib/face_recognition_api';
import type { Request, Response } from 'express';

interface VerifyFaceRequestBody {
  userId: string; // User ID to verify against
  faceImage: string; // Base64 encoded face image for verification
  threshold?: number; // Confidence threshold (0-1)
}

const verifyFace = async (req: Request, res: Response): Promise<void> => {
  const { userId, faceImage, threshold = 0.8 } = req.body as VerifyFaceRequestBody;

  try {
    // Validate input
    if (!userId) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'User ID is required',
      });
      return;
    }

    if (!faceImage) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Face image is required',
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

    // Get user's face data
    const userFace = await Face.findOne({ userId, isDeleted: false });
    if (!userFace) {
      res.status(404).json({
        code: 'FaceNotRegistered',
        message: 'Face data not registered for this user',
      });
      return;
    }

    // Check if we have stored face encodings
    if (!userFace.faceData || userFace.faceData.length === 0) {
      res.status(400).json({
        code: 'NoFaceEncodings',
        message: 'No face encodings stored for this user',
      });
      return;
    }

    // Convert base64 to buffer
    let imageBuffer: Buffer;
    try {
      // Remove data URL prefix if present
      const base64Data = faceImage.replace(/^data:image\/[a-z]+;base64,/, '');
      imageBuffer = Buffer.from(base64Data, 'base64');
    } catch (error) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Invalid base64 image data',
      });
      return;
    }

    // Prepare known face encodings for the external API
    const knownFaceEncodings = [{
      faceId: userFace._id.toString(),
      userId: userFace.userId.toString(),
      email: user.email,
      designation: user.designation,
      adminId: user.refAdmin,
      encodings: userFace.faceData, // Use stored face encodings
    }];

    // Call external face comparison API
    const comparisonResult = await compareFaces({
      file: imageBuffer,
      known_face_encodings: JSON.stringify(knownFaceEncodings),
    });

    if (!comparisonResult.success) {
      res.status(500).json({
        code: 'FaceVerificationError',
        message: 'Face verification failed',
        details: comparisonResult.message,
      });
      return;
    }

    // Check if match meets threshold
    const isMatch = comparisonResult.match && comparisonResult.confidence >= threshold;

    res.status(200).json({
      message: 'Face verification completed',
      match: isMatch,
      confidence: comparisonResult.confidence,
      threshold: threshold,
      userId: userFace.userId,
      email: user.email,
      designation: user.designation,
      faceId: userFace._id.toString(),
    });

    logger.info('Face verification completed', {
      userId: userFace.userId,
      match: isMatch,
      confidence: comparisonResult.confidence,
      threshold: threshold,
    });

  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during face verification', {
      error: err,
      requestBody: { 
        userId,
        threshold,
        hasImage: !!faceImage 
      },
    });
  }
};

export default verifyFace;
