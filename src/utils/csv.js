/**
 * Convert an array of objects to CSV format string.
 * Handles commas, double quotes, and newlines in field values via RFC 4180 escaping.
 *
 * @param {Object[]} data - Array of plain objects with uniform keys
 * @returns {string} CSV-formatted string, or empty string if data is empty
 */
export const jsonToCsv = (data) => {
  if (!data || data.length === 0) return "";

  const headers = Object.keys(data[0]);
  const rows = [headers.join(",")];

  for (const row of data) {
    const values = headers.map((header) => {
      const raw = row[header] ?? "";
      const value = String(raw);
      const escaped = value.replace(/"/g, '""');

      const needsQuoting =
        escaped.includes(",") ||
        escaped.includes('"') ||
        escaped.includes("\n") ||
        escaped.includes("\r");

      return needsQuoting ? `"${escaped}"` : escaped;
    });
    rows.push(values.join(","));
  }

  return rows.join("\r\n");
};
