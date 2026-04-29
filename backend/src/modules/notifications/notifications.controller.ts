import type { Request, Response, NextFunction } from 'express';
import { notificationsService } from './notifications.service';
import { buildPaginatedResponse, parsePagination } from '../../shared/utils/pagination';

class NotificationsController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pagination = parsePagination(req.query);
      const filters = {
        type: req.query.type as string | undefined,
        is_read: req.query.is_read === 'true' ? true : req.query.is_read === 'false' ? false : undefined,
      };

      const result = await notificationsService.list(
        req.user.userId,
        filters,
        pagination.page,
        pagination.limit
      );

      res.status(200).json({
        data: result.notifications,
        meta: {
          total: result.total,
          page: pagination.page,
          limit: pagination.limit,
          lastPage: Math.ceil(result.total / pagination.limit) || 1,
        },
        unread_count: result.unread_count,
      });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const notification = await notificationsService.getById(id, req.user.userId);
      res.status(200).json(notification);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const notification = await notificationsService.create({
        user_id: req.body.user_id,
        title: req.body.title,
        message: req.body.message,
        type: req.body.type,
        actorId: req.user.userId,
      });
      res.status(201).json(notification);
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      const notification = await notificationsService.markAsRead(id, req.user.userId);
      res.status(200).json(notification);
    } catch (error) {
      next(error);
    }
  }

  async markAllRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await notificationsService.markAllAsRead(req.user.userId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async markManyRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await notificationsService.markManyAsRead(req.body.ids, req.user.userId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parseInt(req.params.id as string, 10);
      await notificationsService.delete(id, req.user.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}

export const notificationsController = new NotificationsController();
