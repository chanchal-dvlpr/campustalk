const State = require("../models/State");
const District = require("../models/District");
const College = require("../models/College");

class LocationService {
  /**
   * Fetches all active states sorted alphabetically.
   * @returns {Promise<Array>}
   */
  async getActiveStates() {
    return await State.find({ isActive: true })
      .select("name")
      .sort({ name: 1 })
      .lean();
  }

  /**
   * Fetches all active districts belonging to a specific state, sorted alphabetically.
   * @param {string} stateId
   * @returns {Promise<Array>}
   */
  async getDistrictsByState(stateId) {
    return await District.find({ state: stateId, isActive: true })
      .select("name state")
      .sort({ name: 1 })
      .lean();
  }

  /**
   * Fetches all active colleges belonging to a specific district, sorted alphabetically.
   * @param {string} districtId
   * @returns {Promise<Array>}
   */
  async getCollegesByDistrict(districtId) {
    return await College.find({ district: districtId, isActive: true })
      .select("name district state")
      .sort({ name: 1 })
      .lean();
  }
}

module.exports = new LocationService();
