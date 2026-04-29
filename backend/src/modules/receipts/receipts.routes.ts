import { Router } from 'express';
import { receiptsController } from './receipts.controller';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createReceiptSchema, updateReceiptSchema } from './receipts.validator';
import { ROLES, MANAGER_ROLES } from '../../shared/constants/roles';

const router = Router();

router.use(authenticate);

router.get('/', receiptsController.list);
router.get('/:id', receiptsController.getById);
router.post('/', authorize(MANAGER_ROLES), validate(createReceiptSchema), receiptsController.create);
router.patch('/:id', authorize(MANAGER_ROLES), validate(updateReceiptSchema), receiptsController.update);
router.delete('/:id', authorize([ROLES.ADMIN]), receiptsController.remove);

export const receiptsRoutes = router;
