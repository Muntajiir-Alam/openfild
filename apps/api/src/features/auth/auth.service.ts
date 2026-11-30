import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { CookieOptions } from 'express';
import { AuthUserDTO, LoginInput, RegisterInput, UserRole } from '@studio/shared-types';
import { env } from '../../config/env';
import { AppError } from '../../shared/middleware/error-handler';
import { UserDocument, UserModel } from './user.model';

export const AUTH_COOKIE_NAME = 'openfild_token';
const BCRYPT_SALT_ROUNDS = 12;
const DEV_FALLBACK_JWT_SECRET = 'openfild-local-dev-jwt-secret-change-in-prod';

export interface AuthSessionResult {
  token: string;
  user: AuthUserDTO;
}

export function getAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: env.JWT_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000,
  };
}

export function getClearAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }
  const cookies: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  iat: number;
  exp: number;
}

function getJwtSecret(): string {
  const configured = env.JWT_SECRET.trim();
  if (configured) {
    return configured;
  }
  const encryptionFallback = env.TOKEN_ENCRYPTION_KEY.trim();
  if (encryptionFallback) {
    return crypto.createHash('sha256').update(`jwt:${encryptionFallback}`).digest('hex');
  }
  return DEV_FALLBACK_JWT_SECRET;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) {
    return false;
  }
  return bcrypt.compare(password, storedHash);
}

export function signAuthToken(user: AuthUserDTO): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresInSec = env.JWT_EXPIRES_IN_DAYS * 24 * 60 * 60;

  const headerSegment = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    iat: nowSec,
    exp: nowSec + expiresInSec,
  };
  const payloadSegment = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerSegment}.${payloadSegment}`;

  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(signingInput)
    .digest('base64url');

  return `${signingInput}.${signature}`;
}

export function verifyAuthToken(token: string): JwtPayload | null {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return null;
  }

  const [headerSegment, payloadSegment, signatureSegment] = segments;
  if (!headerSegment || !payloadSegment || !signatureSegment) {
    return null;
  }

  try {
    const header = JSON.parse(base64UrlDecode(headerSegment).toString('utf8')) as {
      alg?: string;
      typ?: string;
    };
    if (header.alg !== 'HS256') {
      return null;
    }

    const signingInput = `${headerSegment}.${payloadSegment}`;
    const expectedSig = crypto
      .createHmac('sha256', getJwtSecret())
      .update(signingInput)
      .digest();
    const providedSig = base64UrlDecode(signatureSegment);

    if (
      expectedSig.length !== providedSig.length ||
      !crypto.timingSafeEqual(expectedSig, providedSig)
    ) {
      return null;
    }

    const payload = JSON.parse(
      base64UrlDecode(payloadSegment).toString('utf8'),
    ) as JwtPayload;

    if (!payload.sub || typeof payload.exp !== 'number') {
      return null;
    }
    if (Math.floor(Date.now() / 1000) >= payload.exp) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function toAuthUserDTO(doc: UserDocument): AuthUserDTO {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    lastLoginAt: doc.lastLoginAt ? doc.lastLoginAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthSessionResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const hashedPassword = await hashPassword(input.password);

  let created: UserDocument;
  try {
    created = await UserModel.create({
      name: input.name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: 'creator',
      lastLoginAt: null,
    });
  } catch (err) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 11000) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }
    throw err;
  }

  const user = toAuthUserDTO(created);
  const token = signAuthToken(user);
  return { token, user };
}

export async function loginUser(input: LoginInput): Promise<AuthSessionResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const userDoc = await UserModel.findOne({ email: normalizedEmail }).select('+password');

  if (!userDoc || !userDoc.password) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await verifyPassword(input.password, userDoc.password);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  userDoc.lastLoginAt = new Date();
  await userDoc.save();

  const user = toAuthUserDTO(userDoc);
  const token = signAuthToken(user);
  return { token, user };
}

export async function getCurrentUser(userId: string): Promise<AuthUserDTO> {
  const userDoc = await UserModel.findById(userId);
  if (!userDoc) {
    throw new AppError('Authenticated user no longer exists', 401, 'UNAUTHORIZED');
  }
  return toAuthUserDTO(userDoc);
}

export function signOAuthState(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + 15 * 60; // 15m OAuth state lifetime
  const payload = base64UrlEncode(JSON.stringify({ uid: userId, exp }));
  const sig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`oauth:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyOAuthState(state: string): string | null {
  const [payload, sig] = state.split('.');
  if (!payload || !sig) {
    return null;
  }
  try {
    const expected = crypto
      .createHmac('sha256', getJwtSecret())
      .update(`oauth:${payload}`)
      .digest();
    const provided = base64UrlDecode(sig);
    if (
      expected.length !== provided.length ||
      !crypto.timingSafeEqual(expected, provided)
    ) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(payload).toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!decoded.uid || typeof decoded.exp !== 'number') {
      return null;
    }
    if (Math.floor(Date.now() / 1000) >= decoded.exp) {
      return null;
    }
    return decoded.uid;
  } catch {
    return null;
  }
}
