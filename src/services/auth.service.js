import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/index.js";
import { HttpError } from "../utils/index.js";
import { findAdminByUsername, createAdmin, updateAdminById } from "../repositories/index.js";

const authCookieOptions = {
  httpOnly: true,
  secure: env.server.isProduction,
  maxAge: env.jwt.cookieMaxAgeMs,
  sameSite: "strict",
};

export const authenticateAdmin = async ({ username, password }) => {
  const admin = await findAdminByUsername(username.trim());
  if (!admin) {
    throw new HttpError(401, "Username atau password salah");
  }

  const isMatch = await bcrypt.compare(password, admin.password);
  if (!isMatch) {
    throw new HttpError(401, "Username atau password salah");
  }

  const token = jwt.sign(
    {
      admin_id: admin.admin_id,
      username: admin.username,
      admin_name: admin.admin_name,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );

  return {
    token,
    cookieOptions: authCookieOptions,
    admin: {
      admin_id: admin.admin_id,
      admin_name: admin.admin_name,
      username: admin.username,
    },
  };
};

export const upsertAdminAccount = async ({ username = "admin", password, adminName = null }) => {
  const cleanUsername = String(username || "admin").trim();
  if (!cleanUsername) {
    throw new Error("Username tidak boleh kosong.");
  }
  if (cleanUsername.length > 50) {
    throw new Error("Username maksimal 50 karakter.");
  }
  if (!password) {
    throw new Error("Password tidak boleh kosong.");
  }

  const cleanName = adminName !== null && adminName !== undefined ? String(adminName).trim() : null;
  if (cleanName && cleanName.length > 100) {
    throw new Error("Nama admin maksimal 100 karakter.");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await findAdminByUsername(cleanUsername);

  if (existing) {
    await updateAdminById(existing.admin_id, { passwordHash, adminName: cleanName });
    return {
      action: "updated",
      adminId: existing.admin_id,
      username: cleanUsername,
      adminName: cleanName || existing.admin_name,
    };
  }

  const displayName = cleanName || (cleanUsername === "admin" ? "Admin SICAKEP" : cleanUsername);
  const adminId = await createAdmin({ adminName: displayName, username: cleanUsername, passwordHash });

  return {
    action: "created",
    adminId,
    username: cleanUsername,
    adminName: displayName,
  };
};
