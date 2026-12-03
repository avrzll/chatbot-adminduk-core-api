import express from "express";
import { receiveChatMessage } from "../controllers/index.js";

const chatbot = express.Router();

chatbot.post("/messages", receiveChatMessage);

export { chatbot };
