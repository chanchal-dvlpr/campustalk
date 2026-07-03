const mongoose = require("mongoose");
const locationService = require("../services/locationService");

class LocationController {
  /**
   * GET /api/states
   */
  async getStates(req, res, next) {
    try {
      const states = await locationService.getActiveStates();
      return res.status(200).json(states);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/states/:stateId/districts
   */
  async getDistricts(req, res, next) {
    try {
      const { stateId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(stateId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid state ID format",
        });
      }

      const districts = await locationService.getDistrictsByState(stateId);
      return res.status(200).json(districts);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/districts/:districtId/colleges
   */
  async getColleges(req, res, next) {
    try {
      const { districtId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(districtId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid district ID format",
        });
      }

      const colleges = await locationService.getCollegesByDistrict(districtId);
      return res.status(200).json(colleges);
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new LocationController();
