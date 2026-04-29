import { Router } from 'express';
import { usersController } from './users.controller';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createUserSchema, updateUserSchema } from './users.validator';
import { ROLES } from '../../shared/constants/roles';

const router = Router();

router.use(authenticate);

router.get('/', authorize([ROLES.ADMIN]), usersController.list);
router.get('/:id', authorize([ROLES.ADMIN]), usersController.getById);
router.post('/', authorize([ROLES.ADMIN]), validate(createUserSchema), usersController.create);
router.patch('/:id', authorize([ROLES.ADMIN]), validate(updateUserSchema), usersController.update);
router.post('/:id/deactivate', authorize([ROLES.ADMIN]), usersController.deactivate);

export const usersRoutes = router;
