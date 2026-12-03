import pino from "pino";
import { config } from "../config/index.js";

/**
 * Application logger using Pino with pretty-print transport for development.
 * Log level is controlled via config (mapped from environment).
 */
export const logger = pino({
  level: config.logger?.level || "info",
  transport: {
    target: "pino-pretty",
    options: {
      colorize: true,
      ignore: "pid,hostname",
      translateTime: "SYS:HH:MM:ss",
    },
  },
});
