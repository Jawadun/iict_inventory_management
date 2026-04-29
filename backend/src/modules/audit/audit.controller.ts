import type { Request, Response, NextFunction } from 'express';
import { auditService } from './audit.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class AuditController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        user_id: req.query.user_id ? parseInt(req.query.user_id as string, 10) : undefined,
        action: req.query.action as string | undefined,
        table_name: req.query.table_name as string | undefined,
        record_id: req.query.record_id ? parseInt(req.query.record_id as string, 10) : undefined,
        date_from: req.query.date_from as string | undefined,
        date_to: req.query.date_to as string | undefined,
      };

      const { logs, total } = await auditService.list(filters, pagination.page, pagination.limit);
      res.status(200).json(buildPaginatedResponse(logs, total, pagination));
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const log = await auditService.getById(id);
      res.status(200).json(log);
    } catch (error) {
      next(error);
    }
  }
}

export const auditController = new AuditController();
