import { Router } from 'express';

import authenticate from '@/middlewares/authenticate';
import { validate } from '@/middlewares/zodValidation';

import {
  createEventSchema,
  updateEventSchema,
  eventIdParamSchema,
} from '@/validations/event';

import createEvent from '@/controllers/v1/event/create_event';
import getAllEvents from '@/controllers/v1/event/get_all_events';
import getEventById from '@/controllers/v1/event/get_event_by_id';
import updateEvent from '@/controllers/v1/event/update_event';
import deleteEvent from '@/controllers/v1/event/delete_event';
import getEventsByMonthYear from '@/controllers/v1/event/get_events_by_month_year';
import getEventsByDateRange from '@/controllers/v1/event/get_events_by_date_range';
import searchEvents from '@/controllers/v1/event/search_events';
import getEventStats from '@/controllers/v1/event/get_event_stats';

const router = Router();

// Event creation - users, admins, and superadmins can create events
router.post(
  '/',
  authenticate(['user', 'admin', 'superadmin']),
  validate({ body: createEventSchema }),
  createEvent,
);

// Get all events - admins can view all events under their admin account, users can view their own and admin's "all" events
router.get(
  '/',
  authenticate(['admin', 'user']),
  getAllEvents,
);

// Get event by ID - admins can view events under their admin account, users can view their own and admin's "all" events
router.get(
  '/:eventId',
  authenticate(['admin', 'user']),
  getEventById,
);

// Update event - users can edit their own events, admins can edit their own and their users' events, superadmins can edit any event
router.put(
  '/:eventId',
  authenticate(['user', 'admin', 'superadmin']),
  validate({ params: eventIdParamSchema, body: updateEventSchema }),
  updateEvent,
);

// Delete event - users can delete their own events, admins can delete their own and their users' events, superadmins can delete any event
router.delete(
  '/:eventId',
  authenticate(['user', 'admin', 'superadmin']),
  validate({ params: eventIdParamSchema }),
  deleteEvent,
);

// Get events by month and year - admins can view all events under their admin account, users can view their own and admin's "all" events
router.get(
  '/filter/month-year',
  authenticate(['admin', 'user']),
  getEventsByMonthYear,
);

// Get events by date range - admins can view all events under their admin account, users can view their own and admin's "all" events
router.get(
  '/filter/date-range',
  authenticate(['admin', 'user']),
  getEventsByDateRange,
);

// Search events - admins can search all events under their admin account, users can search their own and admin's "all" events
router.get(
  '/search',
  authenticate(['admin', 'user']),
  searchEvents,
);

// Get event statistics - admins can view stats for their admin account, users can view stats for their own and admin's "all" events
router.get(
  '/stats',
  authenticate(['admin', 'user']),
  getEventStats,
);

export default router;
