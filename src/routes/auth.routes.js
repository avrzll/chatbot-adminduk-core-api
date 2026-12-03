import express from "express";
import { loginAdmin, logoutAdmin, getCurrentAdmin } from "../controllers/auth.controllers.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const auth = express.Router();

auth.post("/login", loginAdmin);
auth.post("/logout", logoutAdmin);
auth.get("/me", authMiddleware, getCurrentAdmin);

export { auth };
