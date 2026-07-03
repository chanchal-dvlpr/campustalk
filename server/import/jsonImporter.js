const fs = require("fs");

/**
 * Reads a JSON file containing an array of objects and invokes onRow for each.
 * @param {string} filePath
 * @param {function(object): void} onRow
 * @returns {Promise<void>}
 */
function parseJSONFile(filePath, onRow) {
  return new Promise((resolve, reject) => {
    try {
      if (!fs.existsSync(filePath)) {
        return reject(new Error(`JSON File not found: ${filePath}`));
      }

      const content = fs.readFileSync(filePath, "utf8");
      const data = JSON.parse(content);

      if (!Array.isArray(data)) {
        return reject(new Error("JSON content must be an array of objects."));
      }

      for (const row of data) {
        onRow(row);
      }

      resolve();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  parseJSONFile,
};
