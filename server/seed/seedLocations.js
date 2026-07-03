const path = require("path");
// Ensure environment variables are loaded relative to the project root
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const { connectDB, closeDatabase } = require("../config/database");
const { importStates, importDistricts, importColleges } = require("../import/importer");
const State = require("../models/State");
const District = require("../models/District");
const College = require("../models/College");

async function seed() {
  const startTime = Date.now();
  try {
    console.log("Starting database seeding pipeline...");
    await connectDB();

    const statesPath = path.resolve(__dirname, "states.json");
    const districtsPath = path.resolve(__dirname, "districts.json");
    const collegesPath = path.resolve(__dirname, "colleges.json");

    // 1. Seed States
    const stateReport = await importStates(statesPath, "json");

    // 2. Seed Districts
    const districtReport = await importDistricts(districtsPath, "json");

    // 3. Seed Colleges
    const collegeReport = await importColleges(collegesPath, "json");

    // -------------------------------------------------------------
    // 4. Detailed Validation Analysis
    // -------------------------------------------------------------
    const totalStates = await State.countDocuments();
    const totalDistricts = await District.countDocuments();
    const totalColleges = await College.countDocuments();

    // Find districts with no colleges
    const allDistricts = await District.find({}).populate("state", "name").lean();
    const districtIdsWithColleges = await College.distinct("district");
    const districtIdsWithCollegesSet = new Set(districtIdsWithColleges.map(id => id.toString()));
    
    const districtsWithNoColleges = allDistricts.filter(
      d => !districtIdsWithCollegesSet.has(d._id.toString())
    );

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log("\n================ SEEDING & VALIDATION SUMMARY ================");
    console.log(`- Execution Time         : ${duration} seconds`);
    console.log(`- Total States in DB     : ${totalStates}`);
    console.log(`- Total Districts in DB   : ${totalDistricts}`);
    console.log(`- Total Colleges in DB    : ${totalColleges}`);
    console.log(`- Districts with 0 Colleges: ${districtsWithNoColleges.length}`);
    
    if (districtsWithNoColleges.length > 0) {
      console.log(`\nDistricts with no colleges (First 15 shown):`);
      districtsWithNoColleges.slice(0, 15).forEach((d) => {
        console.log(`  - ${d.name} (${d.state ? d.state.name : "Unknown State"})`);
      });
      if (districtsWithNoColleges.length > 15) {
        console.log(`  ... and ${districtsWithNoColleges.length - 15} more.`);
      }
    }

    console.log("\n=============================================================");
    console.log("Database seeding completed successfully!");
  } catch (error) {
    console.error("Error during database seeding pipeline:", error);
    process.exit(1);
  } finally {
    try {
      await closeDatabase();
    } catch (err) {
      console.error("Error closing database in seed cleanup:", err);
    }
    process.exit(0);
  }
}

seed();
