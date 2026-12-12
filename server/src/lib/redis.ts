import { Redis, type RedisOptions } from "ioredis";
import { config } from "../config";

/**
 * Every Redis connection is created here so each one gets an error listener:
 * without it, a dropped connection is an unhandled "error" event that crashes the process.
 */
export function createRedis(options: RedisOptions = {}): Redis {
  const redis = new Redis(config.REDIS_URL, options);
  redis.on("error", (error) => console.error(`Redis connection error: ${error.message}`));
  return redis;
}
