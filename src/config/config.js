import "dotenv/config";
import { createRequire } from "module";

if (!process.env.JWT_SECRET) {
  console.warn(
    "[config] WARNING: JWT_SECRET is not set. Using insecure default — set this in production!"
  );
}

export const config = {
  server: {
    port: process.env.PORT,
  },
  logger: {
    level: process.env.LOG_LEVEL,
  },
  database: {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    allowPublicKeyRetrieval: true,
    connectionLimit: 10,
    waitForConnections: true,
    queueLimit: 0,
    timezone: "Z",
  },
  rateLimit: {
    windowMs: 60 * 1000,
    max: 100,
    message: "Too Many Requests! :(",
    standardHeaders: true,
    legacyHeaders: false,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: "1d",
  },
  ninerouter: {
    url: process.env.NINEROUTER_URL,
    apiKey: process.env.NINEROUTER_API_KEY,
    model: process.env.NINEROUTER_MODEL,
  },
};
