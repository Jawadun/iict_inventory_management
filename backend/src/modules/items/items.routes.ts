import { Router } from 'express';
import { itemsController } from './items.controller';
import { authenticate, authenticateOptional } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createItemSchema, updateItemSchema } from './items.validator';
import { ROLES, MANAGER_ROLES } from '../../shared/constants/roles';

const router = Router();

router.get('/low-stock', authenticate, authorize(MANAGER_ROLES), itemsController.getLowStock);
router.get('/', authenticateOptional, itemsController.list);
router.get('/:id', authenticateOptional, itemsController.getById);

router.use(authenticate);

router.post(
  '/',
  authorize(MANAGER_ROLES),
  validate(createItemSchema),
  itemsController.create
);

router.patch(
  '/:id',
  authorize(MANAGER_ROLES),
  validate(updateItemSchema),
  itemsController.update
);

router.delete(
  '/:id',
  authorize([ROLES.ADMIN]),
  itemsController.remove
);

export const itemsRoutes = router;
