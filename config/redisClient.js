import redis from "redis";
import { REDIS_URI } from "./env.js";

export const redisClient = redis.createClient({ url: REDIS_URI });

redisClient.on("ready", () => {
  console.log("Redis connected");
});

redisClient.on("error", (err) => {
  console.error("Redis connection error:", err.message);
});

export async function connectRedis() {
  if (!redisClient.isOpen) {
    await redisClient.connect();
  }
  return redisClient;
}

export default redisClient;
