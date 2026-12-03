import jwt from "jsonwebtoken";
import { config } from "../config/index.js";
import { response } from "../utils/index.js";

export const authMiddleware = (req, res, next) => {
  const token = req.cookies?.token;

  if (!token) {
    return handleUnauthorized(req, res);
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    req.admin = {
      admin_id: decoded.admin_id,
      username: decoded.username,
      admin_name: decoded.admin_name,
    };
    return next();
  } catch (error) {
    // Token expired or modified
    res.clearCookie("token");
    return handleUnauthorized(req, res);
  }
};

function handleUnauthorized(req, res) {
  // If request is an API call, return 401 Unauthorized JSON
  if (req.originalUrl.startsWith("/api/")) {
    return response(res, 401, false, "Sesi Anda telah habis. Silakan login kembali.");
  }
  
  // For views, redirect to login page
  return res.redirect("/login");
}
