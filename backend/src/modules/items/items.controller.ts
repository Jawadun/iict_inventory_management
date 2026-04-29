import type { Request, Response, NextFunction } from 'express';
import { itemsService } from './items.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class ItemsController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        category_id: req.query.category_id ? parseInt(req.query.category_id as string, 10) : undefined,
        low_stock: req.query.low_stock === 'true' ? true : undefined,
        q: req.query.q as string | undefined,
      };

      const { items, total } = await itemsService.list(filters, pagination.page, pagination.limit);

      res.status(200).json(
        buildPaginatedResponse(items, total, pagination)
      );
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const item = await itemsService.getById(id);
      res.status(200).json(item);
    } catch (error) {
      next(error);
    }
  }

  async getLowStock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const { items, total } = await itemsService.getLowStock(pagination.page, pagination.limit);

      res.status(200).json(
        buildPaginatedResponse(items, total, pagination)
      );
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const item = await itemsService.create({
        category_id: req.body.category_id,
        name: req.body.name,
        description: req.body.description,
        unit: req.body.unit,
        low_stock_threshold: req.body.low_stock_threshold ?? 0,
        actorId: req.user.userId,
      });
      res.status(201).json(item);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const item = await itemsService.update(id, req.body, req.user.userId);
      res.status(200).json(item);
    } catch (error) {
      next(error);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      await itemsService.delete(id, req.user.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}

export const itemsController = new ItemsController();
