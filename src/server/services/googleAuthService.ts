import crypto from 'node:crypto';

interface SignedStatePayload {
  nonce: string;
  origin: string;
  mode: 'login' | 'signup';
  exp: number;
}

interface PendingGoogleAuthResult {
  result: {
    user: any;
    token: string;
    isNewUser: boolean;
  };
  expiresAt: number;
}

const pendingExchangeCodes = new Map<string, PendingGoogleAuthResult>();

function getStateSecret(): string {
  return process.env.JWT_SECRET || 'ai_makeupmatch_jwt_secret_cse299';
}

function getAllowedRedirectUri(origin?: string): string {
  const cleanOrigin = (origin || '').trim().replace(/\/+$/, '');
  const envOrigins = [process.env.APP_URL, process.env.SHARED_APP_URL]
    .filter((v): v is string => Boolean(v?.trim()))
    .map((v) => v.trim().replace(/\/+$/, ''));

  const isTrustedOrigin =
    envOrigins.includes(cleanOrigin) ||
    /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.run\.app$/i.test(cleanOrigin) ||
    /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(web\.app|firebaseapp\.com|usercontent\.goog|onrender\.com|vercel\.app)$/i.test(cleanOrigin) ||
    /^http:\/\/localhost:\d+$/i.test(cleanOrigin);

  const base = isTrustedOrigin
    ? cleanOrigin
    : (process.env.APP_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');

  return `${base}/auth/google/callback`;
}

export class GoogleAuthService {
  static isConfigured(): boolean {
    return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
  }

  static getCallbackUrls(): { devCallbackUrl: string; sharedCallbackUrl: string } {
    const appUrl = (
      process.env.APP_URL ||
      'https://ais-dev-snb6di7xbia2hh6ntzrdw6-688994685670.asia-southeast1.run.app'
    )
      .trim()
      .replace(/\/+$/, '');

    const sharedUrl = (
      process.env.SHARED_APP_URL ||
      appUrl.replace('https://ais-dev-', 'https://ais-pre-')
    )
      .trim()
      .replace(/\/+$/, '');

    return {
      devCallbackUrl: `${appUrl}/auth/google/callback`,
      sharedCallbackUrl: `${sharedUrl}/auth/google/callback`,
    };
  }

  static createSignedState(origin: string, mode: 'login' | 'signup'): string {
    const payload: SignedStatePayload = {
      nonce: crypto.randomBytes(16).toString('hex'),
      origin,
      mode,
      exp: Date.now() + 10 * 60 * 1000, // 10 minutes
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', getStateSecret()).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  static verifySignedState(stateParam: string): SignedStatePayload {
    const [encoded, sig] = (stateParam || '').split('.');
    if (!encoded || !sig) {
      throw new Error('Missing or malformed OAuth state parameter.');
    }

    const expectedSig = crypto.createHmac('sha256', getStateSecret()).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new Error('Invalid OAuth state signature.');
    }

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedStatePayload;
    if (!payload.exp || Date.now() > payload.exp) {
      throw new Error('Google sign-in session expired. Please try again.');
    }

    return payload;
  }

  static buildAuthorizationUrl(origin?: string, mode: 'login' | 'signup' = 'login'): {
    url: string;
    redirectUri: string;
  } {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      throw new Error('Google Sign-In is currently unavailable. Please continue with your email and password.');
    }

    const redirectUri = getAllowedRedirectUri(origin);
    const cleanOrigin = redirectUri.replace(/\/auth\/google\/callback$/, '');
    const state = this.createSignedState(cleanOrigin, mode);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'online',
      prompt: 'select_account',
      state,
    });

    return {
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      redirectUri,
    };
  }

  static async exchangeCodeForGoogleUser(
    code: string,
    redirectUri: string
  ): Promise<{
    sub: string;
    email: string;
    emailVerified: boolean;
    name: string;
    picture?: string;
  }> {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth credentials are missing on the server.');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Failed to exchange Google authorization code.');
    }

    const userInfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });

    const profile: any = await userInfoRes.json().catch(() => ({}));
    if (!userInfoRes.ok || !profile.email) {
      throw new Error('Unable to retrieve verified Google profile information.');
    }

    return {
      sub: String(profile.sub),
      email: String(profile.email).trim().toLowerCase(),
      emailVerified: profile.email_verified === true || profile.email_verified === 'true',
      name: String(profile.name || profile.given_name || profile.email.split('@')[0]).trim(),
      picture: profile.picture ? String(profile.picture) : undefined,
    };
  }

  static storeOneTimeExchangeResult(result: { user: any; token: string; isNewUser: boolean }): string {
    const now = Date.now();
    for (const [k, v] of pendingExchangeCodes.entries()) {
      if (v.expiresAt <= now) {
        pendingExchangeCodes.delete(k);
      }
    }

    const exchangeCode = crypto.randomBytes(24).toString('hex');
    pendingExchangeCodes.set(exchangeCode, {
      result,
      expiresAt: now + 90 * 1000,
    });
    return exchangeCode;
  }

  static consumeOneTimeExchangeResult(exchangeCode: string): { user: any; token: string; isNewUser: boolean } {
    const entry = pendingExchangeCodes.get(exchangeCode);
    pendingExchangeCodes.delete(exchangeCode);

    if (!entry || Date.now() > entry.expiresAt) {
      throw new Error('Google login session expired or was already used. Please try again.');
    }

    return entry.result;
  }
}
