import { logger } from '@/lib/winston';
import { extractFaceEncodings } from '@/lib/face_recognition_api';
import type { Request, Response } from 'express';

interface ExtractEncodingsRequestBody {
  faceImage: string; // Base64 encoded face image
}

const extractEncodings = async (req: Request, res: Response): Promise<void> => {
  const { faceImage } = req.body as ExtractEncodingsRequestBody;

  try {
    // Validate input
    if (!faceImage) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'Face image is required',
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

    // Call external face encoding extraction API
    const encodingResult = await extractFaceEncodings({
      file: imageBuffer,
    });

    if (!encodingResult.success) {
      res.status(500).json({
        code: 'FaceEncodingError',
        message: 'Face encoding extraction failed',
        details: encodingResult.message,
      });
      return;
    }

    // Validate the extracted encodings
    const validEncodings = encodingResult.encodings.filter(encoding => 
      Array.isArray(encoding) && 
      encoding.length === 128 && 
      encoding.every(val => typeof val === 'number' && !isNaN(val))
    );

    res.status(200).json({
      message: 'Face encodings extracted successfully',
      faceCount: encodingResult.faceCount,
      encodings: validEncodings,
      totalEncodings: validEncodings.length,
      encodingDimensions: validEncodings.length > 0 ? validEncodings[0].length : 0,
    });

    logger.info('Face encodings extracted successfully', {
      faceCount: encodingResult.faceCount,
      validEncodings: validEncodings.length,
      totalEncodings: validEncodings.length,
    });

  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during face encoding extraction', {
      error: err,
      requestBody: { 
        hasImage: !!faceImage 
      },
    });
  }
};

export default extractEncodings;
