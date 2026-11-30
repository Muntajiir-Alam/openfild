import { bundle } from '@remotion/bundler';
import path from 'path';
import { env } from '../../config/env';

let cachedBundlePromise: Promise<string> | null = null;

function resolveVideoEngineEntryPoint(): string {
  try {
    return require.resolve('@studio/video-engine/src/index.ts');
  } catch {
    try {
      const mainEntry = require.resolve('@studio/video-engine');
      return path.resolve(path.dirname(mainEntry), '..', 'src', 'index.ts');
    } catch {
      const pkgDir = path.dirname(require.resolve('@studio/video-engine/package.json'));
      return path.join(pkgDir, 'src', 'index.ts');
    }
  }
}

export async function getRemotionBundleLocation(): Promise<string> {
  if (!cachedBundlePromise) {
    const entryPoint = resolveVideoEngineEntryPoint();
    cachedBundlePromise = bundle({ entryPoint }).catch((err) => {
      cachedBundlePromise = null;
      throw err;
    });
  }
  return cachedBundlePromise;
}

export function resolveAssetUrlForRemotion(url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  const base = env.API_INTERNAL_URL.replace(/\/+$/, '');
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${base}${normalizedPath}`;
}
