import { logger } from '@/lib/winston';
import Face from '@/models/face';
import User from '@/models/user';
import { extractFaceEncodings } from '@/lib/face_recognition_api';
import type { Request, Response } from 'express';

interface EnrollFaceRequestBody {
  userId: string;
  image?: string; // Base64 image data
}

const enrollFace = async (req: Request, res: Response): Promise<void> => {
  const { userId, image } = req.body as EnrollFaceRequestBody;

  console.log('UserId: ', userId);

  try {
    let imageBuffer: Buffer;
    let mimeType = 'image/jpeg';

    // Check if image is provided as base64 or as file upload
    if (image) {
      // Handle base64 image
      console.log('=== BASE64 IMAGE DEBUG ===');
      console.log('Base64 image length:', image.length);
      console.log('Base64 image starts with:', image.substring(0, 50));

      // Remove data URL prefix if present
      const base64Data = image.includes(',') ? image.split(',')[1] : image;

      try {
        imageBuffer = Buffer.from(base64Data, 'base64');
        console.log('Base64 buffer size:', imageBuffer.length);

        // Detect MIME type from base64 data
        if (image.startsWith('data:image/')) {
          mimeType = image.split(';')[0].split(':')[1];
        }
      } catch (error) {
        console.log('Error parsing base64:', error);
        res.status(400).json({
          code: 'InvalidImageData',
          message:
            'Invalid base64 image data. Please ensure the image is properly encoded.',
        });
        return;
      }
    } else if (req.files && req.files.file) {
      // Handle file upload (fallback)
      const uploadedFile = Array.isArray(req.files.file)
        ? req.files.file[0]
        : req.files.file;

      imageBuffer = (uploadedFile as any).data;
      mimeType = (uploadedFile as any).mimetype || 'image/jpeg';
    } else {
      res.status(400).json({
        code: 'ImageRequired',
        message:
          'Face image is required for enrollment (provide as base64 or file upload)',
      });
      return;
    }

    // Extract face encodings from the image using the encoding API
    let faceEncodings: number[] = [];
    try {
      console.log('=== FACE ENCODING DEBUG ===');
      console.log('Image buffer size:', imageBuffer.length);
      console.log('Image buffer type:', typeof imageBuffer);
      console.log('Image buffer constructor:', imageBuffer.constructor.name);
      console.log('MIME type:', mimeType);

      const encodingResult = await extractFaceEncodings({
        file: imageBuffer,
      });

      console.log('Encoding result:', JSON.stringify(encodingResult, null, 2));

      if (encodingResult.success && encodingResult.encodings.length > 0) {
        faceEncodings = encodingResult.encodings[0]; // Use first face encoding
        console.log(
          'Face encodings extracted successfully, length:',
          faceEncodings.length,
        );
        console.log('First 5 encoding values:', faceEncodings.slice(0, 5));
        logger.info('Face encodings extracted during enrollment', {
          userId,
          encodingLength: faceEncodings.length,
        });
      } else {
        console.log(
          'Failed to extract face encodings:',
          encodingResult.message,
        );
        logger.warn('Failed to extract face encodings during enrollment', {
          userId,
          message: encodingResult.message,
        });

        // Handle different types of API errors
        if (
          encodingResult.message &&
          encodingResult.message.includes('Fake face detected')
        ) {
          res.status(400).json({
            code: 'FakeFaceDetected',
            message:
              'Fake face detected. Please register with a real face image.',
          });
          return;
        } else if (
          encodingResult.message &&
          encodingResult.message.includes('No face detected')
        ) {
          res.status(400).json({
            code: 'NoFaceDetected',
            message:
              'No face detected in the image. Please ensure the image contains a clear, visible face.',
          });
          return;
        } else if (
          encodingResult.message &&
          encodingResult.message.includes('Multiple faces detected')
        ) {
          res.status(400).json({
            code: 'MultipleFacesDetected',
            message:
              'Multiple faces detected in the image. Please use an image with only one face.',
          });
          return;
        } else {
          // Generic face extraction error
          res.status(400).json({
            code: 'FaceExtractionFailed',
            message:
              encodingResult.message ||
              'Failed to extract face data. Please try with a different image.',
          });
          return;
        }
      }
    } catch (error) {
      console.log('Error during face encoding extraction:', error);
      console.log('Error stack:', (error as Error).stack);
      logger.warn('Error extracting face encodings during enrollment', {
        userId,
        error,
      });

      // Return specific error response for face encoding extraction failures
      res.status(400).json({
        code: 'FaceEncodingError',
        message:
          'Failed to process face image. Please ensure the image is clear and contains a visible face.',
      });
      return;
    }

    // Verify user exists
    const user = await User.findOne({ _id: userId, isDeleted: false });
    console.log('User: ', user);
    if (!user) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found',
      });
      return;
    }

    // Check if face data already exists
    const existingFace = await Face.findOne({ userId, isDeleted: false });
    if (existingFace) {
      res.status(400).json({
        code: 'FaceAlreadyExists',
        message:
          'Face data already exists for this user. Use update endpoint to modify.',
      });
      return;
    }

    // Note: We're using direct face encoding extraction instead of external enrollment API
    // The face encodings are already extracted above and will be stored in the database

    // At this point, we should have valid face encodings since all error cases are handled above

    // Save face data to database
    const newFace = await Face.create({
      userId: userId,
      faceData: faceEncodings, // Store face encodings
    });

    // Populate user details
    await newFace.populate('userId', 'email designation');

    // Return success response
    const faceResponse = newFace.toObject();

    res.status(201).json({
      message: 'Face enrollment successful',
      face: faceResponse,
      enrollment: {
        success: true,
        faceId: newFace._id,
        confidence: faceEncodings.length > 0 ? 0.95 : 0, // High confidence if encodings extracted
        imagesProcessed: 1,
        faceEncodingsExtracted: faceEncodings.length > 0,
      },
    });

    logger.info('Face enrollment successful', {
      faceId: newFace._id,
      userId: userId,
      faceEncodingsExtracted: faceEncodings.length > 0,
      imagesCount: 1,
    });
  } catch (err) {
    console.log('=== FACE ENROLLMENT ERROR ===');
    console.log('Error:', err);
    console.log('Error message:', (err as Error).message);
    console.log('Error stack:', (err as Error).stack);
    console.log('Request body:', req.body);
    console.log('Request files:', req.files);

    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during face enrollment', {
      error: err,
      requestBody: req.body,
    });
  }
};

export default enrollFace;
