import fs from 'fs';
import path from 'path';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { closeSharedRedisClient, getSharedRedisClient } from '../config/redis';
import { getLocalStorageRootDir } from '../config/storage';
import { AnalyticsSnapshotModel } from '../features/analytics/analyticsSnapshot.model';
import { UserModel } from '../features/auth/user.model';
import { BatchModel } from '../features/batches/batch.model';
import { JobModel } from '../features/jobs/job.model';
import { ProjectModel } from '../features/projects/project.model';
import { PublishLogModel } from '../features/publish/publish-log.model';
import { SocialAccountModel } from '../features/publish/socialAccount.model';
import { SceneModel } from '../features/scenes/scene.model';
import { BrandKitModel } from '../features/vault/brandKit.model';
import { CharacterModel } from '../features/vault/character.model';
import { IngredientModel } from '../features/vault/ingredient.model';

interface DeletableModel {
  deleteMany(filter: Record<string, never>): Promise<{ deletedCount?: number }>;
}

const OPENFILD_MODELS: Array<{ name: string; model: DeletableModel }> = [
  { name: 'users', model: UserModel },
  { name: 'projects', model: ProjectModel },
  { name: 'scenes', model: SceneModel },
  { name: 'jobs', model: JobModel },
  { name: 'batches', model: BatchModel },
  { name: 'characters', model: CharacterModel },
  { name: 'brandkits', model: BrandKitModel },
  { name: 'ingredients', model: IngredientModel },
  { name: 'publishlogs', model: PublishLogModel },
  { name: 'socialaccounts', model: SocialAccountModel },
  { name: 'analyticssnapshots', model: AnalyticsSnapshotModel },
];

const REDIS_KEY_PATTERNS = [
  'bull:*',
  'rl:auth:*',
  'analytics:*',
  'socket.io*',
];

async function deleteRedisKeysByPattern(pattern: string): Promise<number> {
  const redis = getSharedRedisClient();
  let cursor = '0';
  let deleted = 0;

  do {
    const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
    cursor = nextCursor;
    if (keys.length > 0) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== '0');

  return deleted;
}

async function clearLocalStorage(): Promise<void> {
  const storageRoot = getLocalStorageRootDir();
  if (!fs.existsSync(storageRoot)) {
    return;
  }
  const entries = fs.readdirSync(storageRoot);
  for (const entry of entries) {
    fs.rmSync(path.join(storageRoot, entry), { recursive: true, force: true });
  }
  console.log(`[Storage] Cleared ${entries.length} entries in ${storageRoot}`);
}

async function main(): Promise<void> {
  const shouldClearStorage = process.argv.includes('--with-storage');

  await connectDatabase();
  try {
    console.log('[Reset] Clearing Openfild MongoDB collections...');
    for (const entry of OPENFILD_MODELS) {
      const result = await entry.model.deleteMany({});
      console.log(`  - ${entry.name}: deleted ${result.deletedCount ?? 0} documents`);
    }

    console.log('[Reset] Clearing Openfild Redis keys...');
    let totalRedisDeleted = 0;
    for (const pattern of REDIS_KEY_PATTERNS) {
      const count = await deleteRedisKeysByPattern(pattern);
      totalRedisDeleted += count;
      console.log(`  - ${pattern}: deleted ${count} keys`);
    }
    console.log(`[Reset] Total Redis keys deleted: ${totalRedisDeleted}`);

    if (shouldClearStorage) {
      await clearLocalStorage();
    }
  } finally {
    await Promise.allSettled([closeSharedRedisClient(), disconnectDatabase()]);
  }

  console.log('[Reset] Openfild databases cleared cleanly.');
}

void main().catch((err) => {
  console.error('[Reset] Failed to clear Openfild databases:', err);
  process.exit(1);
});
