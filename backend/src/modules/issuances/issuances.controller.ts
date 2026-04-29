import type { Request, Response, NextFunction } from 'express';
import { issuancesService } from './issuances.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class IssuancesController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        item_id: req.query.item_id ? parseInt(req.query.item_id as string, 10) : undefined,
        request_id: req.query.request_id ? parseInt(req.query.request_id as string, 10) : undefined,
        issued_by: req.query.issued_by ? parseInt(req.query.issued_by as string, 10) : undefined,
        date_from: req.query.date_from as string | undefined,
        date_to: req.query.date_to as string | undefined,
      };

      const { issuances, total } = await issuancesService.list(filters, pagination.page, pagination.limit);
      res.status(200).json(buildPaginatedResponse(issuances, total, pagination));
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const issuance = await issuancesService.getById(id);
      res.status(200).json(issuance);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const issuance = await issuancesService.create({
        request_id: req.body.request_id,
        item_id: req.body.item_id,
        quantity_issued: req.body.quantity_issued,
        recipient_name: req.body.recipient_name,
        recipient_room: req.body.recipient_room,
        recipient_dept: req.body.recipient_dept,
        issued_date: req.body.issued_date,
        actorId: req.user.userId,
      });
      res.status(201).json(issuance);
    } catch (error) {
      next(error);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      await issuancesService.delete(id, req.user.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}

export const issuancesController = new IssuancesController();
