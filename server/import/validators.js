/**
 * Validates a state record.
 * @param {object} state
 * @returns {{isValid: boolean, error?: string}}
 */
function validateState(state) {
  if (!state || typeof state !== "object") {
    return { isValid: false, error: "Record must be an object." };
  }
  
  const name = typeof state.name === "string" ? state.name.trim() : "";
  const code = typeof state.code === "string" ? state.code.trim() : "";
  
  if (!name) {
    return { isValid: false, error: "Missing or empty state name." };
  }
  if (!code) {
    return { isValid: false, error: "Missing or empty state code." };
  }
  if (code.length < 2 || code.length > 3) {
    return { isValid: false, error: "State code must be 2-3 characters long." };
  }
  
  return { isValid: true };
}

/**
 * Validates a district record.
 * @param {object} district
 * @returns {{isValid: boolean, error?: string}}
 */
function validateDistrict(district) {
  if (!district || typeof district !== "object") {
    return { isValid: false, error: "Record must be an object." };
  }
  
  const name = typeof district.name === "string" ? district.name.trim() : "";
  const stateCode = typeof district.stateCode === "string" ? district.stateCode.trim() : "";
  
  if (!name) {
    return { isValid: false, error: "Missing or empty district name." };
  }
  if (!stateCode) {
    return { isValid: false, error: "Missing or empty stateCode reference." };
  }
  
  return { isValid: true };
}

/**
 * Validates a college record.
 * @param {object} college
 * @returns {{isValid: boolean, error?: string}}
 */
function validateCollege(college) {
  if (!college || typeof college !== "object") {
    return { isValid: false, error: "Record must be an object." };
  }
  
  const name = typeof college.name === "string" ? college.name.trim() : "";
  const districtName = typeof college.districtName === "string" ? college.districtName.trim() : "";
  const stateCode = typeof college.stateCode === "string" ? college.stateCode.trim() : "";
  
  if (!name) {
    return { isValid: false, error: "Missing or empty college name." };
  }
  if (!districtName) {
    return { isValid: false, error: "Missing or empty districtName reference." };
  }
  if (!stateCode) {
    return { isValid: false, error: "Missing or empty stateCode reference." };
  }
  
  return { isValid: true };
}

module.exports = {
  validateState,
  validateDistrict,
  validateCollege,
};
