import { logger } from "./logger.js";
import { response } from "./response.js";

export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const asyncHandler = (handler, fallbackMessage, { asText = false } = {}) => {
  return async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (error) {
      logger.error(`${fallbackMessage}: ${error.message}`);
      const isHttpError = error instanceof HttpError;
      const statusCode = isHttpError ? error.statusCode : 500;
      const message = isHttpError ? error.message : fallbackMessage;

      if (asText) {
        return res.status(statusCode).send(message);
      }
      return response(res, statusCode, false, message);
    }
  };
};
