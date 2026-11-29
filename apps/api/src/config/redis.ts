import Redis, { RedisOptions } from 'ioredis';
import { env } from './env';

const baseRedisOptions: RedisOptions = {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  retryStrategy(times: number) {
    return Math.min(times * 100, 3000);
  },
};

export function createRedisClient(label = 'default'): Redis {
  const client = new Redis(env.REDIS_URL, baseRedisOptions);

  client.on('connect', () => {
    console.log(`[Redis:${label}] Connected`);
  });

  client.on('error', (err) => {
    console.error(`[Redis:${label}] Error:`, err.message);
  });

  return client;
}

export const bullmqConnectionOptions: RedisOptions = {
  ...baseRedisOptions,
};

let sharedRedisClient: Redis | null = null;

export function getSharedRedisClient(): Redis {
  if (!sharedRedisClient) {
    sharedRedisClient = createRedisClient('shared');
  }
  return sharedRedisClient;
}

export async function closeSharedRedisClient(): Promise<void> {
  if (sharedRedisClient) {
    await sharedRedisClient.quit();
    sharedRedisClient = null;
  }
}
