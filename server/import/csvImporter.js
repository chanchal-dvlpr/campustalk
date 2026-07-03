const fs = require("fs");
const readline = require("readline");

/**
 * Parses a single CSV line into an array of fields, respecting double quotes and escaped quotes.
 * @param {string} line
 * @returns {string[]}
 */
function parseCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // Escaped quote: "" -> "
        current += '"';
        i++;
      } else {
        // Toggle quotes
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

/**
 * Reads a CSV file and calls a callback function for each parsed row object.
 * @param {string} filePath
 * @param {function(object): void} onRow
 * @returns {Promise<void>}
 */
function parseCSVFile(filePath, onRow) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(filePath)) {
      return reject(new Error(`CSV File not found: ${filePath}`));
    }

    const fileStream = fs.createReadStream(filePath);
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity,
    });

    let headers = null;

    rl.on("line", (line) => {
      // Skip empty lines
      if (!line.trim()) return;

      const fields = parseCSVLine(line);

      if (!headers) {
        // First line is headers: normalize them
        headers = fields.map((h) => h.trim());
      } else {
        const row = {};
        for (let i = 0; i < headers.length; i++) {
          row[headers[i]] = fields[i] !== undefined ? fields[i].trim() : "";
        }
        onRow(row);
      }
    });

    rl.on("close", () => {
      resolve();
    });

    rl.on("error", (err) => {
      reject(err);
    });
  });
}

module.exports = {
  parseCSVFile,
};
