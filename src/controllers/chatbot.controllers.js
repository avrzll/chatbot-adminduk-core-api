import { processIncomingMessage } from "../services/index.js";
import { asyncHandler, HttpError, response } from "../utils/index.js";

export const receiveChatMessage = asyncHandler(async (req, res) => {
  if (!req.body) {
    throw new HttpError(400, "Body cannot be empty!");
  }

  const { message, metadata } = req.body;
  if (!message) {
    throw new HttpError(400, "message field is required!");
  }

  const result = await processIncomingMessage({ message, metadata });
  return response(res, 200, true, "Message analyzed successfully!", result);
}, "Internal Server Error");
