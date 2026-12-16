import dotenv from "dotenv";

dotenv.config();

export const PORT = process.env.PORT || 4001;
export const NODE_ENV = process.env.NODE_ENV || "development";
export const REDIS_URI = process.env.REDIS_URI;
export const API_URL = process.env.API_URL || "http://localhost:4000";
export const SOCKET_URL = process.env.SOCKET_URL || `http://localhost:${PORT}`;
