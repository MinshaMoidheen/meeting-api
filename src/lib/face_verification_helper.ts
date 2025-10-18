import { logger } from '@/lib/winston';
import Face from '@/models/face';
import User from '@/models/user';
import { compareFaces } from '@/lib/face_recognition_api';

export interface FaceVerificationResult {
  success: boolean;
  match: boolean;
  confidence: number;
  message?: string;
  userId?: string;
  email?: string;
  designation?: string;
  faceId?: string;
}

/**
 * Verify a user's face against their stored face encodings
 * @param userId - User ID to verify against
 * @param faceImage - Base64 encoded face image
 * @param threshold - Confidence threshold (default: 0.8)
 * @returns Promise<FaceVerificationResult>
 */
export const verifyUserFaceWithStoredData = async (
  userId: string,
  faceImage: string,
  threshold: number = 0.8,
): Promise<FaceVerificationResult> => {
  try {
    // Get user's face data
    const userFace = await Face.findOne({ userId, isDeleted: false });
    if (!userFace) {
      return {
        success: false,
        match: false,
        confidence: 0,
        message: 'Face data not registered for this user',
      };
    }

    // Check if we have stored face encodings
    if (!userFace.faceData || userFace.faceData.length === 0) {
      return {
        success: false,
        match: false,
        confidence: 0,
        message: 'No face encodings stored for this user',
      };
    }

    // Get user details
    const user = await User.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      return {
        success: false,
        match: false,
        confidence: 0,
        message: 'User not found',
      };
    }

    // Convert base64 to buffer
    let imageBuffer: Buffer;
    try {
      // Remove data URL prefix if present
      const base64Data = faceImage.replace(/^data:image\/[a-z]+;base64,/, '');
      imageBuffer = Buffer.from(base64Data, 'base64');
    } catch (error) {
      return {
        success: false,
        match: false,
        confidence: 0,
        message: 'Invalid base64 image data',
      };
    }

    // Prepare known face encodings for the external API
    const knownFaceEncodings = [
      {
        faceId: userFace._id.toString(),
        userId: userFace.userId.toString(),
        email: user.email,
        designation: user.designation,
        adminId: user.refAdmin,
        encodings: userFace.faceData, // Use stored face encodings
      },
    ];

    // Call external face comparison API
    const comparisonResult = await compareFaces({
      file: imageBuffer,
      known_face_encodings: JSON.stringify([userFace.faceData]),
    });

    console.log('Comparison Result: ', comparisonResult);

    if (!comparisonResult.success) {
      logger.error('Face verification API call failed', {
        userId,
        error: comparisonResult.message,
      });

      return {
        success: false,
        match: false,
        confidence: 0,
        message: comparisonResult.message || 'Face verification failed',
      };
    }

    // Check if match meets threshold
    const isMatch =
      comparisonResult.match && comparisonResult.confidence >= threshold;

    logger.info('Face verification completed', {
      userId,
      match: isMatch,
      confidence: comparisonResult.confidence,
      threshold,
    });

    return {
      success: true,
      match: isMatch,
      confidence: comparisonResult.confidence,
      message: isMatch
        ? 'Face verification successful'
        : 'Face verification failed - confidence below threshold',
      userId: userFace.userId.toString(),
      email: user.email,
      designation: user.designation,
      faceId: userFace._id.toString(),
    };
  } catch (error) {
    logger.error('Error during face verification', {
      error,
      userId,
    });

    return {
      success: false,
      match: false,
      confidence: 0,
      message: 'Face verification error',
    };
  }
};
