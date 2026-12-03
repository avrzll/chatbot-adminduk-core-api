import bcrypt from "bcryptjs";
import database from "../database/connection.js";

/**
 * Create a new admin account or update the password of an existing admin account.
 *
 * @param {{ username?: string, password: string, adminName?: string|null }} options
 * @returns {Promise<{ action: "created"|"updated", adminId: number, username: string, adminName: string }>}
 */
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

  const hashedPassword = await bcrypt.hash(password, 10);

  const existingRows = await database.query(
    "SELECT admin_id, admin_name, username FROM admin WHERE username = ? LIMIT 1",
    [cleanUsername]
  );

  if (existingRows && existingRows.length > 0) {
    const existing = existingRows[0];
    if (cleanName) {
      await database.query(
        "UPDATE admin SET password = ?, admin_name = ? WHERE admin_id = ?",
        [hashedPassword, cleanName, existing.admin_id]
      );
    } else {
      await database.query(
        "UPDATE admin SET password = ? WHERE admin_id = ?",
        [hashedPassword, existing.admin_id]
      );
    }

    return {
      action: "updated",
      adminId: existing.admin_id,
      username: cleanUsername,
      adminName: cleanName || existing.admin_name,
    };
  }

  const displayName = cleanName || (cleanUsername === "admin" ? "Admin SICAKEP" : cleanUsername);
  const result = await database.query(
    "INSERT INTO admin (admin_name, username, password) VALUES (?, ?, ?)",
    [displayName, cleanUsername, hashedPassword]
  );

  return {
    action: "created",
    adminId: result.insertId,
    username: cleanUsername,
    adminName: displayName,
  };
};
