import pino from "pino";
import { env } from "../config/index.js";

export const logger = pino({
  level: env.logger.level,
  transport: {
    target: "pino-pretty",
    options: {
      colorize: true,
      ignore: "pid,hostname",
      translateTime: "SYS:HH:MM:ss",
    },
  },
});
