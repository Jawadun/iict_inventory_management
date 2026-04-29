import { Router } from 'express';
import { requestsController } from './requests.controller';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import {
  createRequestSchema,
  approveRequestSchema,
  rejectRequestSchema,
} from './requests.validator';
import { ROLES, MANAGER_ROLES } from '../../shared/constants/roles';

const router = Router();

router.use(authenticate);

router.get('/pending', authorize(MANAGER_ROLES), requestsController.getPending);
router.get('/', requestsController.list);
router.get('/:id', requestsController.getById);
router.post('/', validate(createRequestSchema), requestsController.create);
router.post(
  '/:id/approve',
  authorize(MANAGER_ROLES),
  validate(approveRequestSchema),
  requestsController.approve
);
router.post(
  '/:id/reject',
  authorize(MANAGER_ROLES),
  validate(rejectRequestSchema),
  requestsController.reject
);

export const requestsRoutes = router;
