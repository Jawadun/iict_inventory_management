import type { Request, Response, NextFunction } from 'express';
import { tendersService } from './tenders.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class TendersController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        status: req.query.status as string | undefined,
        created_by: req.query.created_by ? parseInt(req.query.created_by as string, 10) : undefined,
        q: req.query.q as string | undefined,
      };

      const { tenders, total } = await tendersService.list(
        filters,
        pagination.page,
        pagination.limit,
        req.user?.role || ''
      );

      res.status(200).json(buildPaginatedResponse(tenders, total, pagination));
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const tender = await tendersService.getById(id, req.user?.role || '');
      res.status(200).json(tender);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tender = await tendersService.create({
        title: req.body.title,
        rfq_number: req.body.rfq_number,
        description: req.body.description,
        submission_deadline: req.body.submission_deadline,
        status: req.body.status,
        actorId: req.user.userId,
        actorRole: req.user.role,
      });
      res.status(201).json(tender);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const tender = await tendersService.update(id, req.body, req.user.userId, req.user.role);
      res.status(200).json(tender);
    } catch (error) {
      next(error);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      await tendersService.delete(id, req.user.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}

export const tendersController = new TendersController();
