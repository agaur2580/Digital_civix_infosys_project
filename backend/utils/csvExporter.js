// backend/utils/csvExporter.js
const escapeCSV = (v) => {
  const s = String(v ?? "");
  if (/[,"\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

exports.rowsToCSV = (rows) => {
  const safeRows = Array.isArray(rows) ? rows : [];
  return safeRows.map((row) => (Array.isArray(row) ? row : [row]).map(escapeCSV).join(",")).join("\n");
};
