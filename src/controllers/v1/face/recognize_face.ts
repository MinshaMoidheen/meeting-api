import { logger } from '@/lib/winston';
import Face from '@/models/face';
import User from '@/models/user';
import { compareFaces } from '@/lib/face_recognition_api';
import type { Request, Response } from 'express';

interface RecognizeFaceRequestBody {
  faceImage: string; // Base64 encoded face image for recognition
  threshold?: number; // Confidence threshold (0-1)
  maxResults?: number; // Maximum number of results to return
  adminId?: string; // Admin ID for filtering (optional)
}

const recognizeFace = async (req: Request, res: Response): Promise<void> => {
  const { faceImage, threshold = 0.8, maxResults = 5, adminId } = req.body as RecognizeFaceRequestBody;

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

    // Build query for face records
    const faceQuery: any = { isDeleted: { $ne: true } };
    
    // If adminId is provided, filter by users under that admin
    if (adminId) {
      const usersUnderAdmin = await User.find({ 
        refAdmin: adminId, 
        isDeleted: false 
      }).select('_id');
      
      const userIds = usersUnderAdmin.map(user => user._id);
      faceQuery.userId = { $in: userIds };
    }

    // Get all face records with their encodings
    const faceRecords = await Face.find(faceQuery)
      .populate('userId', 'email designation refAdmin')
      .exec();

    if (faceRecords.length === 0) {
      res.status(404).json({
        code: 'NotFound',
        message: 'No face records found for comparison',
      });
      return;
    }

    // Prepare known face encodings for the external API
    const knownFaceEncodings = faceRecords
      .filter(record => record.faceData && record.faceData.length === 128) // Only include records with valid face data
      .map(record => ({
        faceId: record._id.toString(),
        userId: record.userId._id.toString(),
        email: (record.userId as any).email,
        designation: (record.userId as any).designation,
        adminId: (record.userId as any).refAdmin,
        encoding: record.faceData, // Include the actual face encoding
      }));

    // Call external face comparison API
    const comparisonResult = await compareFaces({
      file: imageBuffer,
      known_face_encodings: JSON.stringify(knownFaceEncodings),
    });

    if (!comparisonResult.success) {
      res.status(500).json({
        code: 'FaceRecognitionError',
        message: 'Face recognition failed',
        details: comparisonResult.message,
      });
      return;
    }

    // Filter results by threshold and limit to maxResults
    const results = [];
    if (comparisonResult.match && comparisonResult.confidence >= threshold) {
      // Find the matching face record
      const matchingRecord = faceRecords.find(record => 
        record._id.toString() === comparisonResult.faceId
      );

      if (matchingRecord) {
        results.push({
          userId: matchingRecord.userId._id,
          email: (matchingRecord.userId as any).email,
          designation: (matchingRecord.userId as any).designation,
          adminId: (matchingRecord.userId as any).refAdmin,
          faceId: matchingRecord._id.toString(),
          confidence: comparisonResult.confidence,
          match: true,
        });
      }
    }

    // Sort by confidence (highest first) and limit results
    const sortedResults = results
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, maxResults);

    res.status(200).json({
      message: 'Face recognition completed',
      match: comparisonResult.match,
      confidence: comparisonResult.confidence,
      threshold: threshold,
      results: sortedResults,
      totalFacesCompared: faceRecords.length,
    });

    logger.info('Face recognition completed', {
      match: comparisonResult.match,
      confidence: comparisonResult.confidence,
      resultsCount: sortedResults.length,
      totalFacesCompared: faceRecords.length,
    });

  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during face recognition', {
      error: err,
      requestBody: { 
        threshold, 
        maxResults, 
        adminId,
        hasImage: !!faceImage 
      },
    });
  }
};

export default recognizeFace;
