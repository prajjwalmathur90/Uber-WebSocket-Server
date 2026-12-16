import { io } from "../config/app.config.js";
import {
  getDriverSocket,
  removeDriverSocket,
} from "../services/notification.service.js";

/**
 * Emits a Socket.IO event to each driver with an active socket,
 * cleaning up stale Redis entries for disconnected sockets.
 */
async function emitToDrivers(driverIds, eventName, payload, skipDriverId = null) {
  const succeeded = [];
  const failed = [];

  for (const id of driverIds) {
    const driverId = String(id);
    if (skipDriverId && driverId === skipDriverId) {
      continue;
    }

    const socketId = await getDriverSocket(driverId);
    if (socketId && io.sockets.sockets.has(socketId)) {
      io.to(socketId).emit(eventName, payload);
      succeeded.push(driverId);
    } else {
      if (socketId) {
        await removeDriverSocket(driverId);
      }
      failed.push(driverId);
    }
  }

  return { succeeded, failed };
}

export async function notifyDrivers(req, res) {
  try {
    const { rideId, rideInfo, driverIds } = req.body ?? {};
    if (!rideId || !Array.isArray(driverIds)) {
      return res.status(400).json({
        data: null,
        success: false,
        message: "rideId and driverIds array are required",
      });
    }

    const notificationData = {
      rideId,
      rideInfo,
      timeStamp: new Date().toISOString(),
    };

    const { succeeded: notifiedDrivers, failed: failedDrivers } =
      await emitToDrivers(driverIds, "new-ride-notification", notificationData);

    console.log(
      `Notify ride ${rideId}: notified=${notifiedDrivers.length}, failed=${failedDrivers.length}`,
    );

    return res.status(200).json({
      data: {
        rideId,
        notifiedDrivers,
        failedDrivers,
      },
      success: true,
      message: "Notification sent successfully",
    });
  } catch (error) {
    console.log("Error in notifying drivers:", error);

    return res.status(500).json({
      data: null,
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
}

export async function removeRideNotification(req, res) {
  try {
    const { rideId, driverIds, acceptedBy, acceptedDriverId, driverId } =
      req.body ?? {};

    if (!rideId) {
      return res.status(400).json({
        data: null,
        success: false,
        message: "rideId is required",
      });
    }

    const winnerDriverId = acceptedBy ?? acceptedDriverId ?? driverId ?? null;
    const winnerIdStr =
      winnerDriverId !== null ? String(winnerDriverId) : null;

    const payload = {
      rideId: String(rideId),
      acceptedBy: winnerIdStr,
      timeStamp: new Date().toISOString(),
    };

    let winnerSocketId = null;
    if (winnerIdStr) {
      const socketId = await getDriverSocket(winnerIdStr);
      if (socketId && io.sockets.sockets.has(socketId)) {
        winnerSocketId = socketId;
        io.to(winnerSocketId).emit("ride-accepted", payload);
      }
    }

    let removedDrivers = [];
    let failedDrivers = [];

    if (Array.isArray(driverIds)) {
      const result = await emitToDrivers(
        driverIds,
        "remove-ride-notification",
        payload,
        winnerIdStr,
      );
      removedDrivers = result.succeeded;
      failedDrivers = result.failed;
    } else if (winnerSocketId) {
      io.except(winnerSocketId).emit("remove-ride-notification", payload);
    } else {
      io.emit("remove-ride-notification", payload);
    }

    console.log(
      `Remove ride notification ${rideId}: acceptedBy=${winnerIdStr ?? "unknown"}, removed=${removedDrivers.length}, failed=${failedDrivers.length}`,
    );

    return res.status(200).json({
      data: {
        rideId: String(rideId),
        acceptedBy: winnerIdStr,
        removedDrivers,
        failedDrivers,
      },
      success: true,
      message: "Ride notification removed successfully",
    });
  } catch (error) {
    console.log("Error in removing ride notification:", error);

    return res.status(500).json({
      data: null,
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
}
