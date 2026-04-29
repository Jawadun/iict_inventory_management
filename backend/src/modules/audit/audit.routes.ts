import { Router } from 'express';
import { auditController } from './audit.controller';
import { authenticate } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { filterAuditLogsSchema } from './audit.validator';
import { ROLES } from '../../shared/constants/roles';

const router = Router();

router.use(authenticate);
router.use(authorize([ROLES.ADMIN]));

router.get('/', validate(filterAuditLogsSchema), auditController.list);
router.get('/:id', auditController.getById);

export const auditRoutes = router;
