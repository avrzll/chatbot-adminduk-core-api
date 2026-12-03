import mysql from "mysql2";
import { config } from "../config/config.js";
import { logger, stringify } from "../utils/index.js";

class Database {
  constructor() {
    this.pool = mysql.createPool({ ...config.database });

    this.pool.getConnection((err, connection) => {
      if (err) {
        logger.error(`Database connection failed: ${stringify(err.message)}`);
        throw err;
      }
      if (connection) connection.release();
      logger.info("Database connected successfully");
    });

    this.pool.on("error", (err) => {
      logger.error(`Database pool error: ${err.message}`);
      if (err.code === "PROTOCOL_CONNECTION_LOST") {
        logger.warn("Reconnecting database...");
        this._createPool();
      }
    });
  }

  _createPool() {
    this.pool = mysql.createPool({ ...config.database });
    logger.info("Database reconnected");
  }

  query(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.pool.getConnection((err, connection) => {
        if (err) {
          logger.error(`Failed to get DB connection: ${stringify(err)}`);
          return reject(err);
        }
        connection.query(sql, params, (queryErr, results) => {
          connection.release();
          if (queryErr) {
            logger.error(`Query failed: ${stringify(queryErr)}`);
            return reject(queryErr);
          }
          resolve(results);
        });
      });
    });
  }
}

const database = new Database();
export default database;
