import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import database from "../database/connection.js";
import { config } from "../config/index.js";
import { logger, response } from "../utils/index.js";

/**
 * Handle Administrator login request
 */
export const loginAdmin = async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return response(res, 400, false, "Username dan password wajib diisi");
  }

  try {
    // Find admin by username
    const rows = await database.query(
      "SELECT admin_id, admin_name, username, password FROM admin WHERE username = ?",
      [username.trim()]
    );

    if (!rows || rows.length === 0) {
      return response(res, 400, false, "Username atau password salah");
    }

    const admin = rows[0];

    // Verify hashed password
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return response(res, 400, false, "Username atau password salah");
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        admin_id: admin.admin_id,
        username: admin.username,
        admin_name: admin.admin_name,
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn || "1d" }
    );

    // Store in cookie
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production", // Secure in prod (HTTPS)
      maxAge: 24 * 60 * 60 * 1000, // 1 day
      sameSite: "strict",
    });

    logger.info({ username: admin.username }, "Admin login successful");

    return response(res, 200, true, "Login berhasil", {
      admin_id: admin.admin_id,
      username: admin.username,
      admin_name: admin.admin_name,
    });
  } catch (error) {
    logger.error(`Login error: ${error.message}`);
    return response(res, 500, false, "Terjadi kesalahan pada server saat login");
  }
};

/**
 * Handle Administrator logout request
 */
export const logoutAdmin = (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    sameSite: "strict",
  });
  return response(res, 200, true, "Logout berhasil");
};

/**
 * Get currently logged-in Admin profile
 */
export const getCurrentAdmin = (req, res) => {
  return response(res, 200, true, "Data profil berhasil diambil", req.admin);
};
