import path from "path";
import { app, server, io, rootDir } from "./config/app.config.js";
import { PORT, API_URL, SOCKET_URL } from "./config/env.js";
import { notFound, errorHandler } from "./middlewares/errorMiddleware.js";
import { connectRedis } from "./config/redisClient.js";
import notificationRouter from "./routes/notification.route.js";
import {
  setDriverSocket,
  getDriverIdBySocketId,
  removeDriverSocket,
} from "./services/notification.service.js";

app.get("/", (_req, res) => {
  res.status(200).json({ message: "Server is running" });
});

app.get("/public.html", (_req, res) => {
  res.sendFile(path.join(rootDir, "public.html"));
});

app.get("/env.js", (_req, res) => {
  res
    .type("application/javascript")
    .send(`window.ENV = ${JSON.stringify({ API_URL, SOCKET_URL })};`);
});

app.use("/api/notifications", notificationRouter);

io.on("connection", (socket) => {
  console.log("New Connection ", socket.id);

  socket.on("driver-login", async (data) => {
    try {
      const { driverId, role } = data ?? {};
      if (
        (typeof driverId !== "string" && typeof driverId !== "number") ||
        String(driverId).trim() === ""
      ) {
        socket.emit("login-error", {
          message: "Valid driverId is required",
        });
        return;
      }

      if (role !== undefined && String(role).trim().toLowerCase() !== "driver") {
        socket.emit("login-error", {
          message: "Only drivers can connect to dispatch",
        });
        return;
      }

      await setDriverSocket(String(driverId), socket.id);
      console.log("Driver logged in:", driverId, "->", socket.id);

      socket.emit("login-success", {
        message: "Successfully connected",
        driverId,
      });
    } catch (error) {
      console.error("Error handling driver-login:", error);
      socket.emit("login-error", {
        message: "Failed to login driver",
      });
    }
  });

  socket.on("disconnect", async () => {
    try {
      const driverId = await getDriverIdBySocketId(socket.id);
      if (!driverId) return;

      await removeDriverSocket(driverId);
      console.log("Driver disconnected:", driverId, "->", socket.id);

      io.emit("driver-disconnected", {
        message: "Driver disconnected",
        driverId,
      });
    } catch (error) {
      console.error("Error handling disconnect:", error);
    }
  });
});

app.use(notFound);
app.use(errorHandler);

server.listen(PORT, async () => {
  await connectRedis();
  console.log(`Server is running on port ${PORT}`);
});
