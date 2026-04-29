import { Router } from 'express';
import { tendersController } from './tenders.controller';
import { authenticate, authenticateOptional } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createTenderSchema, updateTenderSchema } from './tenders.validator';
import { ROLES, MANAGER_ROLES } from '../../shared/constants/roles';

const router = Router();

router.get('/', authenticateOptional, tendersController.list);
router.get('/:id', authenticateOptional, tendersController.getById);

router.use(authenticate);

router.post(
  '/',
  authorize(MANAGER_ROLES),
  validate(createTenderSchema),
  tendersController.create
);

router.patch(
  '/:id',
  authorize(MANAGER_ROLES),
  validate(updateTenderSchema),
  tendersController.update
);

router.delete(
  '/:id',
  authorize([ROLES.ADMIN]),
  tendersController.remove
);

export const tendersRoutes = router;
