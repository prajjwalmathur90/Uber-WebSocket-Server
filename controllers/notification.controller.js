import { io } from "../config/app.config.js";
import {
  getDriverSocket,
  removeDriverSocket,
} from "../services/notification.service.js";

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

    const notifiedDrivers = [];
    const failedDrivers = [];

    for (const driverId of driverIds) {
      const socketId = await getDriverSocket(driverId);

      if (socketId && io.sockets.sockets.has(socketId)) {
        io.to(socketId).emit("new-ride-notification", notificationData);
        notifiedDrivers.push(driverId);
      } else {
        if (socketId) {
          await removeDriverSocket(driverId);
        }
        failedDrivers.push(driverId);
      }
    }

    console.log(
      `Notify ride ${rideId}: notified=${notifiedDrivers.length}, failed=${failedDrivers.length}`
    );

    const result = { notifiedDrivers, failedDrivers };
    return res.status(200).json({
      data: {
        rideId,
        ...result,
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
