import { notificationsRepository } from './notifications.repository';
import { auditWriter } from '../../shared/services/auditWriter';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import {
  NotFoundError,
  ForbiddenError,
} from '../../shared/errors/AppError';
import type { TransactionClient } from '../../config/database';
import type { Notification } from '../../shared/types/db.types';

interface CreateNotificationInput {
  user_id: number;
  title: string;
  message: string;
  type: string;
  actorId: number;
}

interface ListFilters {
  type?: string;
  is_read?: boolean;
}

interface PublicNotification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: Date;
}

class NotificationsService {
  async list(
    userId: number,
    filters: ListFilters,
    page: number,
    limit: number
  ): Promise<{ notifications: PublicNotification[]; total: number; unread_count: number }> {
    const offset = (page - 1) * limit;
    const [result, unreadCount] = await Promise.all([
      notificationsRepository.list(userId, filters, limit, offset),
      notificationsRepository.countUnread(userId),
    ]);

    return {
      notifications: result.rows,
      total: result.total,
      unread_count: unreadCount,
    };
  }

  async getById(id: number, userId: number): Promise<PublicNotification> {
    const notification = await notificationsRepository.findById(id, userId);
    if (!notification) {
      throw new NotFoundError('Notification not found');
    }
    return notification;
  }

  async create(input: CreateNotificationInput): Promise<PublicNotification> {
    if (input.user_id !== input.actorId) {
      throw new ForbiddenError('You can only create notifications for yourself');
    }

    const notification = await notificationsRepository.create({
      user_id: input.user_id,
      title: input.title,
      message: input.message,
      type: input.type,
    });

    await auditWriter.log({
      userId: input.actorId,
      action: AUDIT_ACTIONS.NOTIFICATION_CREATED,
      tableName: 'notifications',
      recordId: notification.id,
      details: {
        user_id: notification.user_id,
        title: notification.title,
        type: notification.type,
      },
    });

    return notification;
  }

  async markAsRead(id: number, userId: number): Promise<PublicNotification> {
    const existing = await notificationsRepository.findById(id, userId);
    if (!existing) {
      throw new NotFoundError('Notification not found');
    }

    if (existing.is_read) {
      return existing;
    }

    const updated = await notificationsRepository.markAsRead(id, userId);
    if (!updated) {
      throw new NotFoundError('Notification not found');
    }

    await auditWriter.log({
      userId,
      action: AUDIT_ACTIONS.NOTIFICATION_MARKED_READ,
      tableName: 'notifications',
      recordId: id,
    });

    return updated;
  }

  async markAllAsRead(userId: number): Promise<{ marked_count: number }> {
    const count = await notificationsRepository.markAllAsRead(userId);
    return { marked_count: count };
  }

  async markManyAsRead(ids: number[], userId: number): Promise<{ marked_count: number }> {
    const count = await notificationsRepository.markManyAsRead(ids, userId);
    return { marked_count: count };
  }

  async delete(id: number, userId: number): Promise<void> {
    const deleted = await notificationsRepository.delete(id, userId);
    if (!deleted) {
      throw new NotFoundError('Notification not found');
    }
  }
}

export const notificationsService = new NotificationsService();
