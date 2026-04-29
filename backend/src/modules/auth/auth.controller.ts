import type { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';

class AuthController {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.register(req.body);
      res.status(201).json({
        access_token: result.tokens.accessToken,
        refresh_token: result.tokens.refreshToken,
        user: result.user,
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password);
      res.status(200).json({
        access_token: result.tokens.accessToken,
        refresh_token: result.tokens.refreshToken,
        user: result.user,
      });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refresh_token } = req.body;
      const tokens = await authService.refreshToken(refresh_token);
      res.status(200).json({
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(_req: Request, res: Response, _next: NextFunction): Promise<void> {
    res.status(200).json({ message: 'Logged out successfully' });
  }

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const profile = await authService.getProfile(req.user.userId);
      res.status(200).json(profile);
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const profile = await authService.updateProfile(req.user.userId, {
        name: req.body.name,
        currentPassword: req.body.current_password,
        newPassword: req.body.new_password,
      });
      res.status(200).json(profile);
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
