import { Request, Response } from 'express';
import { AuthService } from '../services/authService';
import { EmailVerificationService } from '../services/emailVerificationService';
import { GoogleAuthService } from '../services/googleAuthService';

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export class AuthController {
  static async checkEmail(req: Request, res: Response) {
    try {
      const email = String(req.body?.email || req.query?.email || '').trim();
      if (!email) {
        return res.status(400).json({
          success: false,
          valid: false,
          error: 'Email address is required.',
        });
      }

      const result = await EmailVerificationService.verifyEmailExistence(email);
      return res.status(result.valid ? 200 : 400).json({
        success: result.valid,
        ...result,
        error: result.valid ? undefined : result.reason,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        valid: false,
        error: err.message || 'Unable to verify email domain.',
      });
    }
  }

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
      if (err?.requiresEmailVerification) {
        return res.status(403).json({
          success: false,
          requiresEmailVerification: true,
          email: err.email,
          userId: err.userId,
          deliveryChannel: err.deliveryChannel,
          emailConfigured: err.emailConfigured,
          ...(err.previewCode ? { previewCode: err.previewCode } : {}),
          error: err.message || 'Please verify your email address before logging in.',
        });
      }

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
      const targetUserId = user?.userId || (req.body?.userId ? Number(req.body.userId) : undefined);
      const targetEmail = req.body?.email ? String(req.body.email).trim() : undefined;

      if (!targetUserId && !targetEmail) {
        return res.status(400).json({
          success: false,
          error: 'User ID or email address is required to send a verification code.',
        });
      }

      const result = await AuthService.sendEmailVerification({
        userId: targetUserId,
        email: targetEmail,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to send verification code.',
      });
    }
  }

  static async verifyEmail(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const targetUserId = user?.userId || (req.body?.userId ? Number(req.body.userId) : undefined);
      const targetEmail = req.body?.email ? String(req.body.email).trim() : undefined;
      const { code } = req.body;

      if ((!targetUserId && !targetEmail) || !code) {
        return res.status(400).json({
          success: false,
          error: 'Email address (or user session) and 6-digit verification code are required.',
        });
      }

      const result = await AuthService.verifyEmail(
        { userId: targetUserId, email: targetEmail },
        String(code)
      );
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err.message || 'Email verification failed.',
      });
    }
  }

  static async getGoogleConfig(req: Request, res: Response) {
    const callbacks = GoogleAuthService.getCallbackUrls();
    const origin = typeof req.query.origin === 'string' ? req.query.origin.trim().replace(/\/+$/, '') : '';
    const activeRedirectUri = origin ? `${origin}/auth/google/callback` : callbacks.devCallbackUrl;
    return res.json({
      success: true,
      configured: GoogleAuthService.isConfigured(),
      activeRedirectUri,
      ...callbacks,
    });
  }

  static async getGoogleAuthUrl(req: Request, res: Response) {
    const callbacks = GoogleAuthService.getCallbackUrls();
    if (!GoogleAuthService.isConfigured()) {
      return res.status(503).json({
        success: false,
        configured: false,
        ...callbacks,
        error: 'Google Sign-In requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment secrets.',
      });
    }

    try {
      const origin = typeof req.query.origin === 'string' ? req.query.origin : undefined;
      const mode = req.query.mode === 'signup' ? 'signup' : 'login';
      const { url, redirectUri } = GoogleAuthService.buildAuthorizationUrl(origin, mode);
      return res.json({
        success: true,
        configured: true,
        url,
        redirectUri,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err.message || 'Unable to generate Google authorization URL.',
      });
    }
  }

  static async handleGoogleCallback(req: Request, res: Response) {
    const renderPopupResponse = (payload: Record<string, any>, fallbackTitle: string) => {
      const jsonPayload = JSON.stringify(payload).replace(/</g, '\\u003c');
      return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(fallbackTitle)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #FDF9F7; color: #241B1D; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .card { background: #fff; border: 1px solid #FFE5D9; border-radius: 20px; padding: 28px 32px; max-width: 380px; text-align: center; box-shadow: 0 10px 30px rgba(36,27,29,0.08); }
    h2 { margin: 0 0 8px 0; font-size: 18px; }
    p { margin: 0; font-size: 13px; color: #57534E; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <h2>${escapeHtml(fallbackTitle)}</h2>
    <p>Returning to AI MakeupMatch...</p>
  </div>
  <script>
    (function () {
      var data = ${jsonPayload};
      if (window.opener) {
        try {
          window.opener.postMessage(data, '*');
        } catch (e) {}
        setTimeout(function () { window.close(); }, 250);
      } else {
        window.location.href = '/';
      }
    })();
  </script>
</body>
</html>`);
    };

    try {
      const errorParam = req.query.error ? String(req.query.error) : '';
      if (errorParam) {
        return renderPopupResponse(
          {
            type: 'GOOGLE_AUTH_ERROR',
            error: errorParam === 'access_denied' ? 'Google sign-in was cancelled.' : errorParam,
          },
          'Google Sign-In Cancelled'
        );
      }

      const code = String(req.query.code || '');
      const stateParam = String(req.query.state || '');
      if (!code || !stateParam) {
        throw new Error('Missing authorization code from Google.');
      }

      const verifiedState = GoogleAuthService.verifySignedState(stateParam);
      const redirectUri = `${verifiedState.origin.replace(/\/+$/, '')}/auth/google/callback`;

      const googleUser = await GoogleAuthService.exchangeCodeForGoogleUser(code, redirectUri);
      if (!googleUser.emailVerified) {
        throw new Error('Your Google account email is not verified with Google.');
      }

      const authResult = await AuthService.loginOrRegisterWithGoogle({
        googleSub: googleUser.sub,
        email: googleUser.email,
        name: googleUser.name,
        avatarUrl: googleUser.picture,
      });

      const exchangeCode = GoogleAuthService.storeOneTimeExchangeResult(authResult);

      return renderPopupResponse(
        {
          type: 'GOOGLE_AUTH_SUCCESS',
          exchangeCode,
          mode: verifiedState.mode,
        },
        'Signed in with Google'
      );
    } catch (err: any) {
      return renderPopupResponse(
        {
          type: 'GOOGLE_AUTH_ERROR',
          error: err?.message || 'Google authentication failed.',
        },
        'Google Sign-In Failed'
      );
    }
  }

  static async exchangeGoogleSession(req: Request, res: Response) {
    try {
      const exchangeCode = String(req.body?.exchangeCode || '').trim();
      if (!exchangeCode) {
        return res.status(400).json({
          success: false,
          error: 'Missing Google exchange code.',
        });
      }

      const result = GoogleAuthService.consumeOneTimeExchangeResult(exchangeCode);
      return res.json({
        success: true,
        data: result,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err.message || 'Failed to complete Google sign-in.',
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
