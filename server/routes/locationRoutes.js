const express = require("express");
const router = express.Router();
const locationController = require("../controllers/locationController");

// GET /api/states
router.get("/states", locationController.getStates);

// GET /api/states/:stateId/districts
router.get("/states/:stateId/districts", locationController.getDistricts);

// GET /api/districts/:districtId/colleges
router.get("/districts/:districtId/colleges", locationController.getColleges);

module.exports = router;
