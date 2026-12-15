import express from "express";
import cors from "cors";
import { PORT } from "./config/env.js";
import { notFound, errorHandler } from "./middlewares/errorMiddleware.js";
import { connectRedis } from "./config/redisClient.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => {
  res.status(200).json({ message: "Server is running" });
});

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, async () => {
  await connectRedis();
  console.log(`Server is running on port ${PORT}`);
});
