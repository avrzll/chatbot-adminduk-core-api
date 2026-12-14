import express from "express";
import bodyParser from "body-parser";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import path from "path";
import { fileURLToPath } from "url";

import { env } from "./config/index.js";
import { homepage, chatbot, service, dashboard, auth } from "./routes/index.js";
import { authMiddleware } from "./middleware/auth.middleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const limiter = rateLimit(env.rateLimit);

app.use(limiter);
app.use(cookieParser());
app.use(bodyParser.json({ limit: "30mb" }));

// Protect dashboard routes before static middleware so unauthenticated requests redirect cleanly
app.use("/", homepage);
app.use("/dashboard", authMiddleware);
app.get("/dashboard", (_req, res) =>
  res.sendFile(path.join(__dirname, "../public/dashboard/index.html"))
);
app.get("/dashboard/layanan", (_req, res) =>
  res.sendFile(path.join(__dirname, "../public/dashboard/kelola-layanan.html"))
);
app.get("/dashboard/chat", (_req, res) =>
  res.sendFile(path.join(__dirname, "../public/dashboard/riwayat-chat.html"))
);

app.use(express.static(path.join(__dirname, "../public")));

app.use("/chatbot", chatbot);
app.use("/api/auth", auth);
app.use("/api/services", authMiddleware, service);
app.use("/api/dashboard", authMiddleware, dashboard);

app.get("/login", (req, res) => {
  const token = req.cookies?.token;
  if (token) {
    try {
      jwt.verify(token, env.jwt.secret);
      return res.redirect("/dashboard");
    } catch {
      res.clearCookie("token");
    }
  }
  return res.sendFile(path.join(__dirname, "../public/login.html"));
});

export default app;
