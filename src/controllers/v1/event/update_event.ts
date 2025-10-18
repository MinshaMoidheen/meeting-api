import { logger } from '@/lib/winston';
import Event from '@/models/event';
import User from '@/models/user';
import type { Request, Response } from 'express';

const updateEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('=== EVENT UPDATE DEBUG START ===');
    console.log('Request params:', req.params);
    console.log('Request body:', req.body);
    console.log('User ID:', req.userId);
    console.log('User Role:', req.userRole);
    
    const { eventId } = req.params;
    const updateData = req.body;
    
    console.log('Event ID from params:', eventId);
    console.log('Update data:', updateData);

    // Build access control query
    let accessQuery: any = {
      _id: eventId,
      isDeleted: { $ne: true }
    };
    
    console.log('Initial access query:', accessQuery);

    // Handle access control based on user role
    console.log('Processing access control for role:', req.userRole);
    
    if (req.userRole === 'superadmin') {
      console.log('SuperAdmin access - no additional filtering needed');
      // SuperAdmin can update any event - no additional filtering needed
      // accessQuery remains as is
    } else if (req.userRole === 'admin') {
      console.log('Admin access - finding users under admin');
      // Admin can update events they created + events created by users under them
      const usersUnderAdmin = await User.find({ refAdmin: req.userId, isDeleted: { $ne: true } }).select('_id');
      console.log('Users under admin found:', usersUnderAdmin.length);
      console.log('Users under admin IDs:', usersUnderAdmin.map(u => u._id));
      
      const userIds = usersUnderAdmin.map(user => user._id);
      
      accessQuery.$or = [
        { createdBy: req.userId }, // Events created by admin
        { createdBy: { $in: userIds } } // Events created by users under this admin
      ];
      console.log('Admin access query updated:', accessQuery);
    } else if (req.userRole === 'user') {
      console.log('User access - can only update own events');
      // User can only update events they created
      accessQuery.createdBy = req.userId;
      console.log('User access query updated:', accessQuery);
    } else {
      console.log('Unknown user role:', req.userRole);
    }

    // Find the event and verify ownership
    console.log('Searching for event with query:', JSON.stringify(accessQuery, null, 2));
    const existingEvent = await Event.findOne(accessQuery);
    console.log('Existing event found:', existingEvent ? 'YES' : 'NO');
    
    if (existingEvent) {
      console.log('Existing event details:', {
        id: existingEvent._id,
        title: existingEvent.eventTitle,
        createdBy: existingEvent.createdBy,
        isDeleted: existingEvent.isDeleted
      });
    }

    if (!existingEvent) {
      console.log('Event not found or access denied');
      res.status(404).json({
        code: 'NotFound',
        message: 'Event not found or access denied',
      });
      return;
    }

    // Update the event
    console.log('Starting event update with ID:', eventId);
    console.log('Update data to be applied:', { ...updateData, updatedAt: new Date() });
    
    // Debug date validation
    if (updateData.startDate && updateData.endDate) {
      const startDate = new Date(updateData.startDate);
      const endDate = new Date(updateData.endDate);
      console.log('Date validation check:');
      console.log('  Start Date:', startDate.toISOString());
      console.log('  End Date:', endDate.toISOString());
      console.log('  End > Start:', endDate > startDate);
      console.log('  Time difference (ms):', endDate.getTime() - startDate.getTime());
    }
    
    const updatedEvent = await Event.findByIdAndUpdate(
      eventId,
      { ...updateData, updatedAt: new Date() },
      { new: true, runValidators: true }
    )
      .select('-__v -isDeleted -deletedAt -deletedBy')
      .populate({
        path: 'createdBy',
        select: 'name email company designation'
      })
      .lean()
      .exec();
    
    console.log('Event update completed');
    console.log('Updated event found:', updatedEvent ? 'YES' : 'NO');
    
    if (updatedEvent) {
      console.log('Updated event details:', {
        id: updatedEvent._id,
        title: updatedEvent.eventTitle,
        createdBy: updatedEvent.createdBy
      });
    }

    if (!updatedEvent) {
      console.log('Event not found after update');
      res.status(404).json({
        code: 'NotFound',
        message: 'Event not found after update',
      });
      return;
    }

    console.log('Sending success response');
    res.status(200).json({
      message: 'Event updated successfully',
      event: updatedEvent,
    });

    console.log('=== EVENT UPDATE DEBUG END - SUCCESS ===');
    logger.info('Event updated successfully', {
      eventId,
      eventTitle: updatedEvent.eventTitle,
      updatedBy: req.userId || 'unknown',
      userRole: req.userRole || 'unknown',
      updateData,
    });
  } catch (err) {
    console.log('=== EVENT UPDATE DEBUG - ERROR CAUGHT ===');
    console.log('Error type:', typeof err);
    console.log('Error message:', err instanceof Error ? err.message : 'Unknown error');
    console.log('Error stack:', err instanceof Error ? err.stack : 'No stack trace');
    console.log('Full error object:', err);
    console.log('=== EVENT UPDATE DEBUG - ERROR END ===');
    
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error while updating event', {
      error: err,
      eventId: req.params.eventId,
      userId: req.userId || 'unknown',
      userRole: req.userRole || 'unknown',
      updateData: req.body,
    });
  }
};

export default updateEvent;
