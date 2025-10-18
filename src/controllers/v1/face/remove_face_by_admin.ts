import { logger } from '@/lib/winston';
import Face from '@/models/face';
import User from '@/models/user';
import type { Request, Response } from 'express';

interface RemoveFaceByAdminRequestBody {
  userId: string;
  reason?: string;
}

const removeFaceByAdmin = async (req: Request, res: Response): Promise<void> => {
  const { userId, reason } = req.body as RemoveFaceByAdminRequestBody;

  // Get admin ID from JWT token (set by authenticate middleware)
  const adminId = (req as any).userId;
  if (!adminId) {
    res.status(401).json({
      code: 'Unauthorized',
      message: 'Admin ID not found in token',
    });
    return;
  }

  try {
    // Validate required fields
    if (!userId) {
      res.status(400).json({
        code: 'BadRequest',
        message: 'User ID is required',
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
    faceRecord.deletedBy = adminId; // Admin is deleting the face

    await faceRecord.save();

    // Log the face removal
    logger.info('Face removed by admin successfully', {
      adminId,
      userId,
      faceId: faceRecord._id,
      removedAt: faceRecord.deletedAt,
      reason: reason || 'Admin removed face',
    });

    // Return success response
    res.status(200).json({
      message: 'Face removed successfully by admin',
      status: 'success',
      data: {
        userId,
        faceId: faceRecord._id,
        removedAt: faceRecord.deletedAt,
        removedBy: adminId,
        reason: reason || 'Admin removed face',
        userEmail: user.email,
      },
    });

  } catch (err) {
    console.log('=== ADMIN REMOVE FACE ERROR ===');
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
    
    logger.error('Error during admin face removal', {
      error: err,
      requestBody: req.body,
      adminId: (req as any).userId,
    });
  }
};

export default removeFaceByAdmin;
