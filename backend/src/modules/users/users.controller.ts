import type { Request, Response, NextFunction } from 'express';
import { usersService } from './users.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class UsersController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        role: req.query.role as string | undefined,
        is_active: req.query.is_active === 'true' ? true : req.query.is_active === 'false' ? false : undefined,
        q: req.query.q as string | undefined,
      };

      const { users, total } = await usersService.list(filters, pagination.page, pagination.limit);

      res.status(200).json(
        buildPaginatedResponse(users, total, pagination)
      );
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const user = await usersService.getById(id);
      res.status(200).json(user);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await usersService.create({
        name: req.body.name,
        email: req.body.email,
        password: req.body.password,
        role: req.body.role,
        createdBy: req.user.userId,
      });
      res.status(201).json(user);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const user = await usersService.update(id, req.body, req.user.userId, req.user.role);
      res.status(200).json(user);
    } catch (error) {
      next(error);
    }
  }

  async deactivate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const user = await usersService.deactivate(id, req.user.userId);
      res.status(200).json(user);
    } catch (error) {
      next(error);
    }
  }
}

export const usersController = new UsersController();
