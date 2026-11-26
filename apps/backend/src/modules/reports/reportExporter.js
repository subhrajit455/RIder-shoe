/**
 * Converts an array of objects into RFC 4180 compliant CSV format.
 *
 * @param {Array<Object>} rows - Array of data objects
 * @param {Array<{ key: string, label: string, format?: Function }>} columns - Column definitions
 * @returns {string} CSV formatted string
 */
function toCsv(rows, columns) {
  if (!Array.isArray(rows)) return '';

  const headerRow = columns.map((col) => `"${(col.label || col.key).replace(/"/g, '""')}"`).join(',');

  const dataRows = rows.map((row) => {
    return columns
      .map((col) => {
        let val = row[col.key];
        if (col.format && typeof col.format === 'function') {
          val = col.format(val, row);
        }
        if (val === null || val === undefined) {
          val = '';
        }
        val = String(val);
        // Prevent CSV formula injection in spreadsheet applications
        if (/^[=+\-@\t\r]/.test(val)) {
          val = `'${val}`;
        }
        // Escape quotes
        return `"${val.replace(/"/g, '""')}"`;
      })
      .join(',');
  });

  return [headerRow, ...dataRows].join('\r\n');
}

module.exports = {
  toCsv,
};

