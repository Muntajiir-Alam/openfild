import fs from 'fs/promises';
import path from 'path';
import { env } from './env';

export interface StorageService {
  saveFile(bufferOrPath: Buffer | string, key: string): Promise<string>;
  getPublicUrl(key: string): string;
}

function normalizeStorageKey(key: string): string {
  const cleaned = key.replace(/\\/g, '/').replace(/^\/+/, '');
  const normalized = path.posix.normalize(cleaned);
  if (normalized.startsWith('..') || path.posix.isAbsolute(normalized)) {
    throw new Error(`Invalid storage key: '${key}'`);
  }
  return normalized;
}

export class LocalStorageAdapter implements StorageService {
  private readonly rootDir: string;
  private readonly publicBaseUrl: string;

  constructor(rootDir = env.STORAGE_DIR, publicBaseUrl = env.STORAGE_PUBLIC_BASE_URL) {
    this.rootDir = path.resolve(rootDir);
    this.publicBaseUrl = publicBaseUrl.replace(/\/+$/, '');
  }

  public getRootDir(): string {
    return this.rootDir;
  }

  public async saveFile(bufferOrPath: Buffer | string, key: string): Promise<string> {
    const safeKey = normalizeStorageKey(key);
    const targetPath = path.resolve(this.rootDir, safeKey);

    if (!targetPath.startsWith(this.rootDir + path.sep) && targetPath !== this.rootDir) {
      throw new Error(`Resolved path escapes storage root: '${targetPath}'`);
    }

    await fs.mkdir(path.dirname(targetPath), { recursive: true });

    if (Buffer.isBuffer(bufferOrPath)) {
      await fs.writeFile(targetPath, bufferOrPath);
    } else {
      await fs.copyFile(bufferOrPath, targetPath);
    }

    return this.getPublicUrl(safeKey);
  }

  public getPublicUrl(key: string): string {
    const safeKey = normalizeStorageKey(key);
    return `${this.publicBaseUrl}/storage/${safeKey}`;
  }
}

export class R2StorageAdapter implements StorageService {
  public async saveFile(_bufferOrPath: Buffer | string, _key: string): Promise<string> {
    throw new Error(
      'R2StorageAdapter is not yet enabled. Set STORAGE_PROVIDER=local or configure Cloudflare R2 S3 client.',
    );
  }

  public getPublicUrl(key: string): string {
    const safeKey = normalizeStorageKey(key);
    const base = env.R2_PUBLIC_URL.replace(/\/+$/, '');
    return base ? `${base}/${safeKey}` : `/storage/${safeKey}`;
  }
}

let storageInstance: StorageService | null = null;

export function getStorageService(): StorageService {
  if (!storageInstance) {
    storageInstance =
      env.STORAGE_PROVIDER === 'r2' ? new R2StorageAdapter() : new LocalStorageAdapter();
  }
  return storageInstance;
}

export function getLocalStorageRootDir(): string {
  return path.resolve(env.STORAGE_DIR);
}

export function resolveLocalFilePathFromUrl(fileUrl: string): string {
  let pathname = fileUrl.trim();
  if (/^https?:\/\//i.test(pathname)) {
    pathname = new URL(pathname).pathname;
  }
  pathname = pathname.split('?')[0] ?? pathname;
  const relativeKey = pathname.replace(/^\/?storage\/+/, '');
  const safeKey = normalizeStorageKey(relativeKey);
  const rootDir = getLocalStorageRootDir();
  const fullPath = path.resolve(rootDir, safeKey);
  if (!fullPath.startsWith(rootDir + path.sep) && fullPath !== rootDir) {
    throw new Error(`Resolved file path escapes storage root: '${fullPath}'`);
  }
  return fullPath;
}
