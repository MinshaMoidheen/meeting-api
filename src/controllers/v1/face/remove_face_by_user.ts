import { logger } from '@/lib/winston';
import Face from '@/models/face';
import User from '@/models/user';
import type { Request, Response } from 'express';

const removeFaceByUser = async (req: Request, res: Response): Promise<void> => {
  // Get user ID from JWT token (set by authenticate middleware)
  const userId = (req as any).userId;
  if (!userId) {
    res.status(401).json({
      code: 'Unauthorized',
      message: 'User ID not found in token',
    });
    return;
  }

  try {
    // Verify user exists
    const user = await User.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      res.status(404).json({
        code: 'NotFound',
        message: 'User not found',
      });
      return;
    }

    // Find the face record for this user
    const faceRecord = await Face.findOne({ 
      userId, 
      isDeleted: { $ne: true } 
    });

    if (!faceRecord) {
      res.status(404).json({
        code: 'NotFound',
        message: 'No face record found for this user',
      });
      return;
    }

    // Soft delete the face record
    faceRecord.isDeleted = true;
    faceRecord.deletedAt = new Date();
    faceRecord.deletedBy = userId; // User is deleting their own face

    await faceRecord.save();

    // Log the face removal
    logger.info('Face removed successfully', {
      userId,
      faceId: faceRecord._id,
      removedAt: faceRecord.deletedAt,
    });

    // Return success response
    res.status(200).json({
      message: 'Face removed successfully',
      status: 'success',
      data: {
        userId,
        faceId: faceRecord._id,
        removedAt: faceRecord.deletedAt,
      },
    });

  } catch (err) {
    console.log('=== REMOVE FACE BY USER ERROR ===');
    console.log('Error:', err);
    console.log('Error message:', (err as Error).message);
    console.log('Error stack:', (err as Error).stack);
    
    // Check if it's a specific error type
    if (err instanceof Error) {
      if (err.message.includes('database') || err.message.includes('MongoDB')) {
        res.status(500).json({
          code: 'DatabaseError',
          message: 'Database operation failed. Please try again.',
        });
        return;
      }
    }
    
    // Generic error response
    res.status(500).json({
      code: 'ServerError',
      message: 'An unexpected error occurred. Please try again.',
    });
    
    logger.error('Error during face removal by user', {
      error: err,
      userId: (req as any).userId,
    });
  }
};

export default removeFaceByUser;
