const KNOWN_ACRONYMS = new Set([
  "IIT", "NIT", "IIIT", "AIIMS", "BITS", "MIT", "BHU", "JNU", "DU", "AMU",
  "IIEST", "COEP", "VJTI", "DTU", "NSUT", "SRM", "VIT", "RVCE", "PESU",
  "PSG", "GEC", "GECT", "MSU", "OU", "AU", "LPU", "UPES", "KIIT", "TIET",
  "ICT", "VJTI", "SPIT", "VESIT", "YCCE", "VNIT", "MANIT", "SVNIT", "MNNIT",
  "NITT", "NITW", "NITS", "NITK", "IIITD", "IIITH", "IIITA", "IIITM",
  "UT", "USA", "UK", "HEI", "UGC", "AICTE", "NBA", "NAAC", "MHRD", "GOVT"
]);

/**
 * Normalizes a name string: trims whitespace, replaces multiple spaces,
 * and capitalizes words correctly (honoring known acronyms).
 * @param {string} name
 * @returns {string}
 */
function normalizeName(name) {
  if (typeof name !== "string") return "";
  
  return name
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .split(" ")
    .map((word) => {
      const upperWord = word.toUpperCase();
      if (KNOWN_ACRONYMS.has(upperWord)) {
        return upperWord;
      }
      // Standard Title Case
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

/**
 * Normalizes a State or UT code: trims and converts to uppercase.
 * @param {string} code
 * @returns {string}
 */
function normalizeCode(code) {
  if (typeof code !== "string") return "";
  return code.trim().toUpperCase();
}

module.exports = {
  normalizeName,
  normalizeCode,
};
