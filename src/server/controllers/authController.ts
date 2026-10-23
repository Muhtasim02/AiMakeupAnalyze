import { Request, Response } from 'express';
import { AuthService } from '../services/authService';

export class AuthController {
  static async register(req: Request, res: Response) {
    try {
      const { name, email, password, country, budget, skinTone, undertone } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({
          success: false,
          error: 'Name, email, and password are required fields.',
        });
      }

      const result = await AuthService.registerUser({
        name,
        email,
        password,
        country,
        budget: budget ? Number(budget) : 3000,
        skinTone,
        undertone,
      });

      return res.status(201).json({
        success: true,
        data: result,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err.message || 'Registration failed.',
      });
    }
  }

  static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          error: 'Email and password are required.',
        });
      }

      const result = await AuthService.loginUser({ email, password });
      return res.json({
        success: true,
        data: result,
      });
    } catch (err: any) {
      return res.status(401).json({
        success: false,
        error: err.message || 'Authentication failed.',
      });
    }
  }

  static async verify2FA(req: Request, res: Response) {
    try {
      const { email, code } = req.body;
      if (!email || !code) {
        return res.status(400).json({
          success: false,
          error: 'Email and 6-digit verification code are required.',
        });
      }

      const result = await AuthService.verify2FA(email, code);
      return res.json({
        success: true,
        data: result,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err.message || '2FA verification failed.',
      });
    }
  }

  static async sendEmailVerification(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const targetUserId = user?.userId || Number(req.body.userId);
      if (!targetUserId) {
        return res.status(400).json({
          success: false,
          error: 'User ID is required to dispatch verification email.',
        });
      }

      const result = await AuthService.sendEmailVerification(targetUserId);
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err.message || 'Failed to send verification code.',
      });
    }
  }

  static async verifyEmail(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const targetUserId = user?.userId || Number(req.body.userId);
      const { code } = req.body;
      if (!targetUserId || !code) {
        return res.status(400).json({
          success: false,
          error: 'User ID and verification code are required.',
        });
      }

      const result = await AuthService.verifyEmail(targetUserId, code);
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err.message || 'Email verification failed.',
      });
    }
  }

  static async toggle2FA(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const targetUserId = user?.userId || Number(req.body.userId);
      const { enabled } = req.body;

      if (!targetUserId) {
        return res.status(400).json({
          success: false,
          error: 'User ID is required to update security preferences.',
        });
      }

      const result = await AuthService.toggle2FA(targetUserId, Boolean(enabled));
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err.message || 'Failed to update 2FA configuration.',
      });
    }
  }

  static async getSecurityStatus(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const targetUserId = user?.userId || Number(req.query.userId);
      if (!targetUserId) {
        return res.status(400).json({
          success: false,
          error: 'User ID is required.',
        });
      }

      const profile = await AuthService.getUserProfile(targetUserId);
      return res.json({
        success: true,
        data: {
          userId: profile.user_id,
          email: profile.email,
          isEmailVerified: Boolean(profile.isEmailVerified),
          twoFactorEnabled: Boolean(profile.twoFactorEnabled),
        },
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve security status.',
      });
    }
  }
}
