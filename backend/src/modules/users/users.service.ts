import { hash } from '@node-rs/bcrypt';
import { config } from '../../config/app';
import { usersRepository } from './users.repository';
import { auditWriter } from '../../shared/services/auditWriter';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import {
  NotFoundError,
  ConflictError,
  ValidationError,
  ForbiddenError,
} from '../../shared/errors/AppError';
import type { TransactionClient } from '../../config/database';
import { transactionManager } from '../../shared/services/transactionManager';

interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: string;
  createdBy: number;
}

interface UpdateUserInput {
  name?: string;
  email?: string;
  role?: string;
  is_active?: boolean;
}

interface ListFilters {
  role?: string;
  is_active?: boolean;
  q?: string;
}

interface PaginatedUser {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: Date;
}

class UsersService {
  async list(
    filters: ListFilters,
    page: number,
    limit: number
  ): Promise<{ users: PaginatedUser[]; total: number }> {
    const offset = (page - 1) * limit;
    const result = await usersRepository.list(filters, limit, offset);
    return { users: result.rows, total: result.total };
  }

  async getById(id: number): Promise<PaginatedUser> {
    const user = await usersRepository.findById(id);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return this.toPublicUser(user);
  }

  async create(input: CreateUserInput): Promise<PaginatedUser> {
    const exists = await usersRepository.emailExists(input.email);
    if (exists) {
      throw new ConflictError('Email is already registered', [
        { field: 'email', message: 'An account with this email already exists' },
      ]);
    }

    const passwordHash = await this.hashPassword(input.password);

    const user = await usersRepository.create(
      input.name,
      input.email,
      passwordHash,
      input.role
    );

    await auditWriter.log({
      userId: input.createdBy,
      action: AUDIT_ACTIONS.USER_CREATED,
      tableName: 'users',
      recordId: user.id,
      details: { name: user.name, email: user.email, role: user.role },
    });

    return this.toPublicUser(user);
  }

  async update(
    id: number,
    input: UpdateUserInput,
    actorId: number,
    actorRole: string
  ): Promise<PaginatedUser> {
    const existing = await usersRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('User not found');
    }

    if (id === actorId) {
      throw new ForbiddenError('Cannot update your own account through this endpoint');
    }

    if (input.email && input.email !== existing.email) {
      const emailTaken = await usersRepository.emailExists(input.email, id);
      if (emailTaken) {
        throw new ConflictError('Email is already registered', [
          { field: 'email', message: 'An account with this email already exists' },
        ]);
      }
    }

    if (input.role && input.role !== existing.role) {
      if (actorRole !== 'admin') {
        throw new ForbiddenError('Only admins can change user roles');
      }
    }

    const updates: {
      name?: string;
      email?: string;
      role?: string;
      is_active?: boolean;
    } = {};

    if (input.name !== undefined) updates.name = input.name;
    if (input.email !== undefined) updates.email = input.email;
    if (input.role !== undefined) updates.role = input.role;
    if (input.is_active !== undefined) updates.is_active = input.is_active;

    if (Object.keys(updates).length === 0) {
      return this.toPublicUser(existing);
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      const updated = await usersRepository.update(id, updates, client);

      if (input.role && input.role !== existing.role) {
        await auditWriter.log({
          userId: actorId,
          action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
          tableName: 'users',
          recordId: id,
          details: { from: existing.role, to: input.role },
        }, client);
      }

      if (input.is_active !== undefined && input.is_active !== existing.is_active) {
        const action = input.is_active ? AUDIT_ACTIONS.USER_ACTIVATED : AUDIT_ACTIONS.USER_DEACTIVATED;
        await auditWriter.log({
          userId: actorId,
          action,
          tableName: 'users',
          recordId: id,
        }, client);
      }

      if (input.name || input.email) {
        await auditWriter.log({
          userId: actorId,
          action: 'USER_UPDATED',
          tableName: 'users',
          recordId: id,
          details: { name: updated.name, email: updated.email },
        }, client);
      }
    });

    return this.getById(id);
  }

  async deactivate(id: number, actorId: number): Promise<PaginatedUser> {
    const existing = await usersRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('User not found');
    }

    if (id === actorId) {
      throw new ForbiddenError('Cannot deactivate your own account');
    }

    if (!existing.is_active) {
      return this.toPublicUser(existing);
    }

    await transactionManager.execute(async (client: TransactionClient) => {
      await usersRepository.deactivate(id, client);
      await auditWriter.log({
        userId: actorId,
        action: AUDIT_ACTIONS.USER_DEACTIVATED,
        tableName: 'users',
        recordId: id,
      }, client);
    });

    return this.getById(id);
  }

  async hashPassword(password: string): Promise<string> {
    return hash(password, config.bcryptRounds);
  }

  private toPublicUser(user: {
    id: number;
    name: string;
    email: string;
    role: string;
    is_active: boolean;
    created_at: Date;
  }): PaginatedUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      created_at: user.created_at,
    };
  }
}

export const usersService = new UsersService();
