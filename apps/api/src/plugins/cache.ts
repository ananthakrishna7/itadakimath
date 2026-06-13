import fp from "fastify-plugin";
import { Redis } from "ioredis";

import { env } from "../config/env.js";

export interface CacheClient {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
}

declare module "fastify" {
  interface FastifyInstance {
    cache: CacheClient;
  }
}

type MemoryEntry = {
  value: unknown;
  expiresAt: number;
};

function createMemoryCache(): CacheClient {
  const store = new Map<string, MemoryEntry>();

  return {
    async get<T>(key: string) {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt <= Date.now()) {
        store.delete(key);
        return null;
      }
      return entry.value as T;
    },
    async set<T>(key: string, value: T, ttlSeconds = 300) {
      store.set(key, {
        value,
        expiresAt: Date.now() + ttlSeconds * 1000
      });
    },
    async del(key: string) {
      store.delete(key);
    }
  };
}

function createRedisCache(redis: Redis): CacheClient {
  return {
    async get<T>(key: string) {
      const raw = await redis.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    },
    async set<T>(key: string, value: T, ttlSeconds = 300) {
      await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
    },
    async del(key: string) {
      await redis.del(key);
    }
  };
}

export const cachePlugin = fp(
  async (app) => {
    if (!env.REDIS_URL) {
      app.decorate("cache", createMemoryCache());
      return;
    }

    const redis = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 2
    });
    await redis.connect();

    app.decorate("cache", createRedisCache(redis));
    app.addHook("onClose", async () => {
      await redis.quit();
    });
  },
  { name: "cache" }
);
