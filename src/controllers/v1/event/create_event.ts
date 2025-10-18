import { logger } from '@/lib/winston';
import Event, { AccessTo } from '@/models/event';
import Admin from '@/models/admin';
import type { Request, Response } from 'express';
import type { IEvent } from '@/models/event';

type CreateEventRequestBody = Pick<
  IEvent,
  'eventTitle' | 'startDate' | 'endDate' | 'eventLevel' | 'accessTo' | 'description' | 'location'
>;

const createEvent = async (req: Request, res: Response): Promise<void> => {
  logger.info('Create event request received:', {
    body: req.body,
    adminId: req.adminId,
    userId: req.userId,
    userRole: req.userRole,
    userEmail: req.userEmail,
  });

  const { eventTitle, startDate, endDate, eventLevel, accessTo, description, location } =
    req.body as CreateEventRequestBody;

  try {
    // Validate required fields
    if (!req.userId) {
      res.status(400).json({
        code: 'ValidationError',
        message: 'User ID is required',
      });
      return;
    }

    if (!req.userRole) {
      res.status(400).json({
        code: 'ValidationError',
        message: 'User role is required',
      });
      return;
    }

    // Determine the creator type based on the user role
    // Convert lowercase role to proper case for enum
    const roleMap: { [key: string]: 'User' | 'Admin' | 'SuperAdmin' } = {
      'user': 'User',
      'admin': 'Admin', 
      'superadmin': 'SuperAdmin'
    };
    
    const creatorType = roleMap[req.userRole?.toLowerCase() || ''] || 'User';
    
    // Validate creator type
    if (!['User', 'Admin', 'SuperAdmin'].includes(creatorType)) {
      res.status(400).json({
        code: 'ValidationError',
        message: `Invalid user role: ${req.userRole}. Expected: user, admin, or superadmin`,
      });
      return;
    }
    
    // Create new event
    const eventData = {
      eventTitle,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      eventLevel,
      accessTo: accessTo || AccessTo.ALL,
      createdBy: req.userId, // User/Admin/SuperAdmin who created the event
      createdByType: creatorType,
      description,
      location,
    };

    logger.info('Event data to be created:', {
      eventData,
      creatorType,
      userId: req.userId,
      userRole: req.userRole,
    });

    const newEvent = await Event.create(eventData);

    // For now, skip populate to avoid potential issues
    // TODO: Implement proper dynamic populate based on creator type
    // const populateFields = creatorType === 'User' 
    //   ? 'email designation' 
    //   : creatorType === 'Admin' 
    //     ? 'name email company' 
    //     : 'name email'; // SuperAdmin
    
    // // Dynamic populate based on creator type
    // const modelName = creatorType === 'User' ? 'User' : creatorType === 'Admin' ? 'Admin' : 'SuperAdmin';
    
    // await newEvent.populate({
    //   path: 'createdBy',
    //   select: populateFields,
    //   model: modelName
    // });

    res.status(201).json({
      message: 'Event created successfully',
      event: newEvent,
    });

    logger.info('New event created successfully', {
      eventId: newEvent._id,
      eventTitle: newEvent.eventTitle,
      eventLevel: newEvent.eventLevel,
      accessTo: newEvent.accessTo,
      createdBy: req.userId,
    });
  } catch (err) {
    res.status(500).json({
      code: 'ServerError',
      message: 'Internal server error',
    });
    logger.error('Error during event creation', {
      error: err,
      errorMessage: err instanceof Error ? err.message : 'Unknown error',
      errorStack: err instanceof Error ? err.stack : undefined,
      requestBody: req.body,
      userId: req.userId,
      userRole: req.userRole,
    });
  }
};

export default createEvent;
