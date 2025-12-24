import { createClient } from "redis";

let redisClient;

const connectRedis = async () => {
  if (!redisClient) {
    redisClient = await createClient({
      url: process.env.REDIS_URL || "redis://localhost:6379",
    });

    redisClient.on("error", (err) => console.error("Redis Client Error", err));
    redisClient.on("connect", () => console.log("Redis connected"));
    await redisClient.connect();
  }
  return redisClient;
};

export const getRedisClient = async () => {
  if (!redisClient) {
    return await connectRedis();
  }
  return redisClient;
};
