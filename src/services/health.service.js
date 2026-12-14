import database from "../database/connection.js";
import { logger } from "../utils/index.js";

export const getSystemHealth = async () => {
  const payload = {
    status: "ok",
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    checks: {
      server: "up",
      database: "up",
    },
  };

  try {
    await database.ping();
    return { healthy: true, payload };
  } catch (error) {
    logger.error(`Health check database error: ${error.message}`);
    payload.status = "degraded";
    payload.checks.database = "down";
    return { healthy: false, payload };
  }
};
