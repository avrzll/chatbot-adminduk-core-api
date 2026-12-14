import database from "../database/connection.js";

export const findAdminByUsername = async (username) => {
  const rows = await database.query(
    "SELECT admin_id, admin_name, username, password FROM admin WHERE username = ? LIMIT 1",
    [username]
  );
  return rows[0] || null;
};

export const createAdmin = async ({ adminName, username, passwordHash }) => {
  const result = await database.query(
    "INSERT INTO admin (admin_name, username, password) VALUES (?, ?, ?)",
    [adminName, username, passwordHash]
  );
  return result.insertId;
};

export const updateAdminById = async (adminId, { passwordHash, adminName = null }) => {
  if (adminName) {
    await database.query(
      "UPDATE admin SET password = ?, admin_name = ? WHERE admin_id = ?",
      [passwordHash, adminName, adminId]
    );
    return;
  }

  await database.query(
    "UPDATE admin SET password = ? WHERE admin_id = ?",
    [passwordHash, adminId]
  );
};
