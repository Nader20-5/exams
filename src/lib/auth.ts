import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';

export const ADMIN_COOKIE_NAME = 'exams_admin_session';
const SHORT_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const REMEMBER_SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function isProdLike(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

export function getAdminAuthConfig(): {
  configured: boolean;
  isDevFallback: boolean;
  password: string | null;
  secret: string | null;
} {
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envPassword) {
    return {
      configured: true,
      isDevFallback: false,
      password: envPassword,
      secret: process.env.ADMIN_SESSION_SECRET?.trim() || envPassword,
    };
  }

  if (!isProdLike()) {
    const devFallback = 'admin123';
    return {
      configured: true,
      isDevFallback: true,
      password: devFallback,
      secret: process.env.ADMIN_SESSION_SECRET?.trim() || 'local-dev-exams-secret',
    };
  }

  return {
    configured: false,
    isDevFallback: false,
    password: null,
    secret: null,
  };
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function verifyAdminPassword(input: string): boolean {
  const cfg = getAdminAuthConfig();
  if (!cfg.configured || !cfg.password) return false;
  return crypto.timingSafeEqual(sha256(input), sha256(cfg.password));
}

function signPayload(payload: string, secret: string): string {
  return crypto
    .createHmac('sha256', `exams-admin:${secret}`)
    .update(payload, 'utf8')
    .digest('base64url');
}

export function createSessionToken(rememberMe = false): string {
  const cfg = getAdminAuthConfig();
  if (!cfg.secret) {
    throw new Error('ADMIN_PASSWORD is not configured');
  }
  const ttlMs = rememberMe ? REMEMBER_SESSION_TTL_MS : SHORT_SESSION_TTL_MS;
  const expiresAt = Date.now() + ttlMs;
  const nonce = crypto.randomBytes(16).toString('base64url');
  const payload = `${expiresAt}.${nonce}`;
  const signature = signPayload(payload, cfg.secret);
  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const cfg = getAdminAuthConfig();
  if (!cfg.configured || !cfg.secret) return false;

  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [expiresRaw, nonce, signature] = parts;
  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now() || !nonce) return false;

  const expected = signPayload(`${expiresRaw}.${nonce}`, cfg.secret);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function isSecureRequest(request?: Request): boolean {
  if (process.env.VERCEL === '1') return true;
  if (!request) return process.env.NODE_ENV === 'production';
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  return request.url.startsWith('https://');
}

export function attachAdminCookie(
  response: NextResponse,
  request?: Request,
  rememberMe = false
): void {
  const token = createSessionToken(rememberMe);
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(request),
    path: '/',
    ...(rememberMe ? { maxAge: Math.floor(REMEMBER_SESSION_TTL_MS / 1000) } : {}),
  });
}

export function clearAdminCookie(response: NextResponse, request?: Request): void {
  response.cookies.set(ADMIN_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(request),
    path: '/',
    maxAge: 0,
  });
}
