import { Router } from 'express';
import { notificationsController } from './notifications.controller';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { createNotificationSchema, markManyReadSchema } from './notifications.validator';

const router = Router();

router.use(authenticate);

router.get('/', notificationsController.list);
router.get('/:id', notificationsController.getById);
router.post('/', validate(createNotificationSchema), notificationsController.create);
router.patch('/:id/read', notificationsController.markAsRead);
router.patch('/read-all', notificationsController.markAllRead);
router.patch('/read-many', validate(markManyReadSchema), notificationsController.markManyRead);
router.delete('/:id', notificationsController.remove);

export const notificationsRoutes = router;
