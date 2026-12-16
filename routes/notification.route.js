import { Router } from "express";
import {
  notifyDrivers,
  removeRideNotification,
} from "../controllers/notification.controller.js";

const notificationRouter = Router();

notificationRouter.post("/notify", notifyDrivers);
notificationRouter.post("/remove-notification", removeRideNotification);

export default notificationRouter;
