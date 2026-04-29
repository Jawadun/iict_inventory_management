import { Router } from 'express';
import { issuancesController } from './issuances.controller';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createIssuanceSchema } from './issuances.validator';
import { ROLES, MANAGER_ROLES } from '../../shared/constants/roles';

const router = Router();

router.use(authenticate);

router.get('/', issuancesController.list);
router.get('/:id', issuancesController.getById);
router.post('/', authorize(MANAGER_ROLES), validate(createIssuanceSchema), issuancesController.create);
router.delete('/:id', authorize([ROLES.ADMIN]), issuancesController.remove);

export const issuancesRoutes = router;
