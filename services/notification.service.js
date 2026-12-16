import redisClient from "../config/redisClient.js";

export async function setDriverSocket(driverId, socketId) {
  await redisClient.hSet("driver_sockets", String(driverId), socketId);
}

export async function getDriverSocket(driverId) {
  return await redisClient.hGet("driver_sockets", String(driverId));
}

export async function getDriverIdBySocketId(socketId) {
  const driverSockets = await redisClient.hGetAll("driver_sockets");
  for (const [driverId, storedSocketId] of Object.entries(driverSockets)) {
    if (storedSocketId === socketId) {
      return driverId;
    }
  }
  return null;
}

export async function removeDriverSocket(driverId) {
  if (!driverId) return 0;
  return await redisClient.hDel("driver_sockets", String(driverId));
}
