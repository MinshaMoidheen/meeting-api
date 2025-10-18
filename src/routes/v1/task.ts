import { Router } from 'express';

import { validate } from '@/middlewares/zodValidation';
import authenticate from '@/middlewares/authenticate';

import {
  createTaskSchema,
  updateTaskSchema,
  taskIdParamSchema,
  updateTaskStatusSchema,
  addTaskTrackingSchema,
  bulkTaskOperationSchema,
  taskAssignmentSchema,
  taskCommentSchema,
  taskStatsSchema,
  taskTemplateSchema,
} from '@/validations/task';

import createTask from '@/controllers/v1/task/create_task';
import getAllTask from '@/controllers/v1/task/get_all_task';
import getTaskById from '@/controllers/v1/task/get_task_by_id';
import updateTask from '@/controllers/v1/task/update_task';
import deleteTask from '@/controllers/v1/task/delete_task';
import getTaskByUser from '@/controllers/v1/task/get_task_by_user';

const router = Router();

// Create task - only admins can create tasks
router.post(
  '/',
  authenticate(['admin', 'superadmin','user']),
  validate({ body: createTaskSchema }),
  createTask,
);

// Get all tasks - admins can view all tasks, users can view their assigned tasks
router.get(
  '/',
  authenticate(['admin', 'superadmin', 'user']),
  // validate({ query: getTasksQuerySchema }),
  getAllTask,
);

router.get(
  '/user',
  authenticate(['admin', 'superadmin', 'user']),
  // validate({ query: getTasksQuerySchema }),
  getTaskByUser,
);

// Get task by ID - admins can view any task, users can view their assigned tasks
router.get(
  '/:taskId',
  authenticate(['admin', 'superadmin', 'user']),
  getTaskById,
);

// Update task - only admins can update tasks
router.put(
  '/:taskId',
  authenticate(['admin', 'superadmin','user']),
 validate({ params: taskIdParamSchema, body: updateTaskSchema }),
  updateTask,
);

// Delete task - only admins can delete tasks
router.delete(
  '/:taskId',
  authenticate(['admin', 'superadmin']),
  validate({ params: taskIdParamSchema }),
  deleteTask,
);

// Additional task routes with new validation schemas
// Update task status - users can update their assigned tasks, admins can update any task
router.put(
  '/:taskId/status',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ params: taskIdParamSchema, body: updateTaskStatusSchema }),
  // Add update task status controller here
);

// Task tracking - users can add tracking to their assigned tasks, admins can add to any task
router.post(
  '/:taskId/tracking',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ params: taskIdParamSchema, body: addTaskTrackingSchema }),
  // Add task tracking controller here
);

// Bulk operations - only admins can perform bulk operations
router.post(
  '/bulk',
  authenticate(['admin', 'superadmin']),
  validate({ body: bulkTaskOperationSchema }),
  // Add bulk operations controller here
);

// Task assignment - only admins can assign tasks
router.post(
  '/assign',
  authenticate(['admin', 'superadmin']),
  validate({ body: taskAssignmentSchema }),
  // Add task assignment controller here
);

// Task comment - users can comment on their assigned tasks, admins can comment on any task
router.post(
  '/:taskId/comment',
  authenticate(['admin', 'superadmin', 'user']),
  validate({ params: taskIdParamSchema, body: taskCommentSchema }),
  // Add task comment controller here
);

// Task stats - only admins can view task statistics
router.get(
  '/stats',
  authenticate(['admin', 'superadmin']),
  // Add task stats controller here
);

// Task template - only admins can create task templates
router.post(
  '/template',
  authenticate(['admin', 'superadmin']),
  validate({ body: taskTemplateSchema }),
  // Add task template controller here
);

export default router;
