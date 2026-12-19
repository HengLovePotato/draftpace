import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Response } from 'express';

export const SESSION_COOKIE = 'dp_session';

/** 256 bits of randomness, URL-safe. Only the browser ever sees the raw token. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function cookieOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure, path: '/' };
}

export function setSessionCookie(res: Response, token: string, expires: Date, secure: boolean) {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(secure), expires });
}

export function clearSessionCookie(res: Response, secure: boolean) {
  res.clearCookie(SESSION_COOKIE, cookieOptions(secure));
}
