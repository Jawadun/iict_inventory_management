import type { Request, Response, NextFunction } from 'express';
import { requestsService } from './requests.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class RequestsController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        item_id: req.query.item_id ? parseInt(req.query.item_id as string, 10) : undefined,
        requested_by: req.query.requested_by ? parseInt(req.query.requested_by as string, 10) : undefined,
        status: req.query.status as string | undefined,
        department: req.query.department as string | undefined,
      };

      const { requests, total } = await requestsService.list(
        filters,
        pagination.page,
        pagination.limit,
        req.user.userId,
        req.user.role
      );

      res.status(200).json(buildPaginatedResponse(requests, total, pagination));
    } catch (error) {
      next(error);
    }
  }

  async getPending(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const { requests, total } = await requestsService.getPending(pagination.page, pagination.limit);
      res.status(200).json(buildPaginatedResponse(requests, total, pagination));
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const request = await requestsService.getById(id, req.user.userId, req.user.role);
      res.status(200).json(request);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const request = await requestsService.create({
        item_id: req.body.item_id,
        quantity_requested: req.body.quantity_requested,
        purpose: req.body.purpose,
        department: req.body.department,
        recipient_room: req.body.recipient_room,
        actorId: req.user.userId,
      });
      res.status(201).json(request);
    } catch (error) {
      next(error);
    }
  }

  async approve(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const request = await requestsService.approve(
        id,
        req.user.userId,
        req.body.note
      );
      res.status(200).json(request);
    } catch (error) {
      next(error);
    }
  }

  async reject(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const request = await requestsService.reject(
        id,
        req.user.userId,
        req.body.rejection_reason
      );
      res.status(200).json(request);
    } catch (error) {
      next(error);
    }
  }
}

export const requestsController = new RequestsController();
