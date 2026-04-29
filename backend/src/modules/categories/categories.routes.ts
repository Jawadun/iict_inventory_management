import { Router } from 'express';
import { categoriesController } from './categories.controller';
import { authenticate, authenticateOptional } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createCategorySchema, updateCategorySchema } from './categories.validator';
import { ROLES, MANAGER_ROLES } from '../../shared/constants/roles';

const router = Router();

router.get('/', authenticateOptional, categoriesController.list);
router.get('/:id', authenticateOptional, categoriesController.getById);

router.use(authenticate);

router.post(
  '/',
  authorize(MANAGER_ROLES),
  validate(createCategorySchema),
  categoriesController.create
);

router.patch(
  '/:id',
  authorize(MANAGER_ROLES),
  validate(updateCategorySchema),
  categoriesController.update
);

router.delete(
  '/:id',
  authorize([ROLES.ADMIN]),
  categoriesController.remove
);

export const categoriesRoutes = router;
