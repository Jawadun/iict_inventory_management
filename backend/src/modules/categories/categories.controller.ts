import type { Request, Response, NextFunction } from 'express';
import { categoriesService } from './categories.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class CategoriesController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        q: req.query.q as string | undefined,
      };

      const { categories, total } = await categoriesService.list(
        filters,
        pagination.page,
        pagination.limit
      );

      res.status(200).json(
        buildPaginatedResponse(categories, total, pagination)
      );
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const category = await categoriesService.getById(id);
      res.status(200).json(category);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const category = await categoriesService.create({
        name: req.body.name,
        description: req.body.description,
        actorId: req.user.userId,
      });
      res.status(201).json(category);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const category = await categoriesService.update(id, req.body, req.user.userId);
      res.status(200).json(category);
    } catch (error) {
      next(error);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      await categoriesService.delete(id, req.user.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}

export const categoriesController = new CategoriesController();
