import crypto from 'crypto';
import { AuthResponseDTO, AuthUserDTO, LoginInput, RegisterInput, UserRole } from '@studio/shared-types';
import { env } from '../../config/env';
import { AppError } from '../../shared/middleware/error-handler';
import { UserDocument, UserModel } from './user.model';

const SCRYPT_KEYLEN = 64;
const DEV_FALLBACK_JWT_SECRET = 'openfild-local-dev-jwt-secret-change-in-prod';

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

async function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt);
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false;
  }
  const [salt, hexHash] = parts;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = await scryptAsync(password, salt);
  if (expected.length !== actual.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, actual);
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

export async function registerUser(input: RegisterInput): Promise<AuthResponseDTO> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await hashPassword(input.password);

  let created: UserDocument;
  try {
    created = await UserModel.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'creator',
      lastLoginAt: new Date(),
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

export async function loginUser(input: LoginInput): Promise<AuthResponseDTO> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const userDoc = await UserModel.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!userDoc) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await verifyPassword(input.password, userDoc.passwordHash);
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
