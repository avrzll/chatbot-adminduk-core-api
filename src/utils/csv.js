export const jsonToCsv = (data) => {
  if (!data || data.length === 0) return "";

  const headers = Object.keys(data[0]);
  const rows = [headers.join(",")];

  for (const row of data) {
    const values = headers.map((header) => {
      const value = String(row[header] ?? "");
      const escaped = value.replace(/"/g, '""');
      const needsQuoting = /[",\n\r]/.test(escaped);

      return needsQuoting ? `"${escaped}"` : escaped;
    });
    rows.push(values.join(","));
  }

  return rows.join("\r\n");
};
