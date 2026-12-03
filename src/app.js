import express from "express";
import bodyParser from "body-parser";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";

import { config } from "./config/index.js";
import { homepage, chatbot, service, dashboard, auth } from "./routes/index.js";
import { authMiddleware } from "./middleware/auth.middleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const limiter = rateLimit(config.rateLimit);

app.use(limiter);
app.use(cookieParser());
app.use(bodyParser.json({ limit: "30mb" }));
app.use(express.static(path.join(__dirname, "../public")));

// API routes
app.use("/", homepage);
app.use("/chatbot", chatbot);
app.use("/api/auth", auth);
app.use("/api/services", authMiddleware, service);
app.use("/api/dashboard", authMiddleware, dashboard);

// Dashboard view routes (require authentication)
app.use("/dashboard", authMiddleware);
app.get("/login", (_req, res) => res.sendFile(path.join(__dirname, "../public/login.html")));
app.get("/dashboard", authMiddleware, (_req, res) =>
  res.sendFile(path.join(__dirname, "../public/dashboard/index.html"))
);
app.get("/dashboard/layanan", authMiddleware, (_req, res) =>
  res.sendFile(path.join(__dirname, "../public/dashboard/kelola-layanan.html"))
);
app.get("/dashboard/chat", authMiddleware, (_req, res) =>
  res.sendFile(path.join(__dirname, "../public/dashboard/riwayat-chat.html"))
);

export default app;
