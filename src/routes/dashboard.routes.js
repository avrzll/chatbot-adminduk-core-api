import express from "express";
import {
  getStats,
  getCharts,
  getFilterServices,
  getSessions,
  getSessionMessages,
  manualReplyChat,
  getReports,
  exportChats,
  exportServices
} from "../controllers/dashboard.controllers.js";

const dashboard = express.Router();

dashboard.get("/stats", getStats);
dashboard.get("/charts", getCharts);
dashboard.get("/services", getFilterServices);
dashboard.get("/chats", getSessions);
dashboard.get("/chats/:id", getSessionMessages);
dashboard.post("/chats/:id/reply", manualReplyChat);
dashboard.post("/chats/reply", manualReplyChat);
dashboard.get("/reports", getReports);
dashboard.get("/export/chats", exportChats);
dashboard.get("/export/services", exportServices);

export { dashboard };
