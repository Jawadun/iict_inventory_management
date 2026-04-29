import jwt, { type SignOptions } from 'jsonwebtoken';
import { hash, verify } from '@node-rs/bcrypt';
import { config } from '../../config/app';
import { authRepository } from './auth.repository';
import { auditWriter } from '../../shared/services/auditWriter';
import { AUDIT_ACTIONS } from '../../shared/constants/auditActions';
import {
  AuthenticationError,
  ForbiddenError,
  ValidationError,
  ConflictError,
  NotFoundError,
} from '../../shared/errors/AppError';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: string;
}

class AuthService {
  async register(input: RegisterInput): Promise<{
    tokens: TokenPair;
    user: { id: number; name: string; email: string; role: string };
  }> {
    const exists = await authRepository.emailExists(input.email);
    if (exists) {
      throw new ConflictError('Email is already registered', [
        { field: 'email', message: 'An account with this email already exists' },
      ]);
    }

    this.validatePassword(input.password);
    const passwordHash = await this.hashPassword(input.password);

    const user = await authRepository.createUser(
      input.name,
      input.email,
      passwordHash,
      input.role
    );

    const tokens = this.generateTokenPair(user);

    await auditWriter.log({
      userId: user.id,
      action: AUDIT_ACTIONS.USER_CREATED,
      tableName: 'users',
      recordId: user.id,
      details: { role: user.role },
    });

    return {
      tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async login(email: string, password: string): Promise<{
    tokens: TokenPair;
    user: { id: number; name: string; email: string; role: string };
  }> {
    const user = await authRepository.findByEmail(email);

    if (!user) {
      await auditWriter.log({
        userId: null,
        action: AUDIT_ACTIONS.LOGIN_FAILED,
        tableName: 'users',
        recordId: null,
        details: { email, reason: 'user_not_found' },
      });
      throw new AuthenticationError('Invalid credentials');
    }

    if (!user.is_active) {
      throw new ForbiddenError('Account has been deactivated');
    }

    const passwordValid = await verify(password, user.password_hash);

    if (!passwordValid) {
      await auditWriter.log({
        userId: user.id,
        action: AUDIT_ACTIONS.LOGIN_FAILED,
        tableName: 'users',
        recordId: user.id,
        details: { reason: 'invalid_password' },
      });
      throw new AuthenticationError('Invalid credentials');
    }

    const tokens = this.generateTokenPair(user);

    await auditWriter.log({
      userId: user.id,
      action: AUDIT_ACTIONS.LOGIN_SUCCESS,
      tableName: 'users',
      recordId: user.id,
    });

    return {
      tokens,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenPair> {
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.secret) as {
        userId: number;
      };

      const user = await authRepository.findById(decoded.userId);

      if (!user || !user.is_active) {
        throw new AuthenticationError('Invalid refresh token');
      }

      return this.generateTokenPair(user);
    } catch {
      throw new AuthenticationError('Invalid or expired refresh token');
    }
  }

  async getProfile(userId: number): Promise<{
    id: number;
    name: string;
    email: string;
    role: string;
    is_active: boolean;
    created_at: Date;
  }> {
    const user = await authRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      created_at: user.created_at,
    };
  }

  async updateProfile(
    userId: number,
    input: { name?: string; currentPassword?: string; newPassword?: string }
  ): Promise<{
    id: number;
    name: string;
    email: string;
    role: string;
  }> {
    const user = await authRepository.findByEmail(
      (await authRepository.findById(userId))?.email || ''
    );

    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (!user.is_active) {
      throw new ForbiddenError('Account has been deactivated');
    }

    let name = user.name;
    if (input.name) {
      name = input.name;
    }

    if (input.newPassword) {
      if (!input.currentPassword) {
        throw new ValidationError('Current password is required', [
          { field: 'current_password', message: 'Required to change password' },
        ]);
      }

      const valid = await verify(input.currentPassword, user.password_hash);
      if (!valid) {
        throw new ValidationError('Current password is incorrect', [
          { field: 'current_password', message: 'Incorrect password' },
        ]);
      }

      this.validatePassword(input.newPassword);
      const newHash = await this.hashPassword(input.newPassword);

      const query = 'UPDATE users SET name = $1, password_hash = $2 WHERE id = $3 RETURNING id, name, email, role';
      const { rows } = await (await import('../../config/database')).pool.query(query, [name, newHash, userId]);
      return rows[0];
    }

    if (input.name) {
      const query = 'UPDATE users SET name = $1 WHERE id = $2 RETURNING id, name, email, role';
      const { rows } = await (await import('../../config/database')).pool.query(query, [name, userId]);
      return rows[0];
    }

    return { id: user.id, name: user.name, email: user.email, role: user.role };
  }

  generateTokenPair(user: {
    id: number;
    email: string;
    role: string;
  }): TokenPair {
    const payload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.accessExpiresIn as SignOptions['expiresIn'],
    });

    const refreshToken = jwt.sign(
      { userId: user.id },
      config.jwt.secret,
      { expiresIn: config.jwt.refreshExpiresIn as SignOptions['expiresIn'] }
    );

    return { accessToken, refreshToken };
  }

  validatePassword(password: string): void {
    if (password.length < 8) {
      throw new ValidationError('Password must be at least 8 characters', [
        { field: 'password', message: 'Minimum 8 characters required' },
      ]);
    }
  }

  async hashPassword(password: string): Promise<string> {
    return hash(password, config.bcryptRounds);
  }
}

export const authService = new AuthService();
