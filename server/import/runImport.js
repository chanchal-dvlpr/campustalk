const path = require("path");
// Ensure environment variables are loaded relative to the project root
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const { connectDB, closeDatabase } = require("../config/database");
const { importStates, importDistricts, importColleges } = require("./importer");

function printUsage() {
  console.log(`
Usage:
  node server/import/runImport.js [options]

Options:
  --states <path>       Path to States CSV/JSON file to import
  --districts <path>    Path to Districts CSV/JSON file to import
  --colleges <path>     Path to Colleges CSV/JSON file to import
  --help                Show this help screen
  `);
}

async function run() {
  const args = process.argv.slice(2);
  
  if (args.includes("--help") || args.includes("-h") || args.length === 0) {
    printUsage();
    process.exit(0);
  }

  let statesPath = null;
  let districtsPath = null;
  let collegesPath = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--states") {
      statesPath = args[i + 1];
    } else if (args[i] === "--districts") {
      districtsPath = args[i + 1];
    } else if (args[i] === "--colleges") {
      collegesPath = args[i + 1];
    }
  }

  try {
    await connectDB();

    if (statesPath) {
      await importStates(path.resolve(process.cwd(), statesPath));
    }
    if (districtsPath) {
      await importDistricts(path.resolve(process.cwd(), districtsPath));
    }
    if (collegesPath) {
      await importColleges(path.resolve(process.cwd(), collegesPath));
    }

    console.log("\nImport process completed successfully!");
  } catch (err) {
    console.error("Error during import execution:", err);
    process.exit(1);
  } finally {
    try {
      await closeDatabase();
    } catch (err) {
      console.error("Error closing database connection:", err);
    }
    process.exit(0);
  }
}

run();
