const { connectDB } = require("../config/database");
const State = require("../models/State");
const District = require("../models/District");
const College = require("../models/College");
const { parseCSVFile } = require("./csvImporter");
const { parseJSONFile } = require("./jsonImporter");
const { validateState, validateDistrict, validateCollege } = require("./validators");
const { normalizeName, normalizeCode } = require("./normalizer");

const BATCH_SIZE = 1000;

/**
 * Helper to choose parsing function based on format or file extension.
 * @param {string} filePath 
 * @param {string} format 
 * @param {function(object): void} onRow 
 */
async function parseFile(filePath, format, onRow) {
  const extension = filePath.split(".").pop().toLowerCase();
  const actualFormat = format || (extension === "csv" ? "csv" : "json");
  
  if (actualFormat === "csv") {
    await parseCSVFile(filePath, onRow);
  } else {
    await parseJSONFile(filePath, onRow);
  }
}

/**
 * Imports States from a file.
 * @param {string} filePath 
 * @param {string} [format] 
 */
async function importStates(filePath, format) {
  const startTime = Date.now();
  console.log(`\n--- Importing States from: ${filePath} ---`);
  
  let totalRows = 0;
  let successCount = 0;
  let skippedCount = 0;
  let batchOps = [];
  const errors = [];

  const handleRow = (row) => {
    totalRows++;
    const validation = validateState(row);
    if (!validation.isValid) {
      skippedCount++;
      errors.push(`Row ${totalRows}: ${validation.error}`);
      return;
    }

    const name = normalizeName(row.name);
    const code = normalizeCode(row.code);

    batchOps.push({
      updateOne: {
        filter: { name },
        update: {
          $set: {
            code,
            isActive: row.isActive !== false && row.isActive !== "false",
          },
        },
        upsert: true,
      },
    });
  };

  await parseFile(filePath, format, handleRow);

  // Flush remaining batch
  let upsertedCount = 0;
  let modifiedCount = 0;
  if (batchOps.length > 0) {
    const result = await State.bulkWrite(batchOps);
    upsertedCount += result.upsertedCount + result.insertedCount;
    modifiedCount += result.modifiedCount;
    successCount += batchOps.length;
  }

  // Print Errors Summary
  if (errors.length > 0) {
    console.warn(`[WARNING] Skipped ${errors.length} malformed state rows:`);
    errors.slice(0, 10).forEach(e => console.warn(`  - ${e}`));
    if (errors.length > 10) console.warn(`  ... and ${errors.length - 10} more.`);
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`States Import Summary:`);
  console.log(`  - Total processed: ${totalRows}`);
  console.log(`  - Successfully imported/updated: ${successCount}`);
  console.log(`  - Skipped: ${skippedCount}`);
  console.log(`  - Database Upserts: ${upsertedCount}, Updates: ${modifiedCount}`);
  console.log(`  - Time taken: ${duration} seconds`);
  
  return { successCount, skippedCount };
}

/**
 * Imports Districts from a file.
 * @param {string} filePath 
 * @param {string} [format] 
 */
async function importDistricts(filePath, format) {
  const startTime = Date.now();
  console.log(`\n--- Importing Districts from: ${filePath} ---`);

  // Load States for mapping
  const allStates = await State.find({}).lean();
  const stateMap = new Map(allStates.map((s) => [s.code, s._id.toString()]));

  let totalRows = 0;
  let successCount = 0;
  let skippedCount = 0;
  let batchOps = [];
  const errors = [];

  let upsertedCount = 0;
  let modifiedCount = 0;

  const processBatch = async () => {
    if (batchOps.length === 0) return;
    const result = await District.bulkWrite(batchOps);
    upsertedCount += result.upsertedCount + result.insertedCount;
    modifiedCount += result.modifiedCount;
    successCount += batchOps.length;
    batchOps = [];
  };

  const handleRow = async (row) => {
    totalRows++;
    const validation = validateDistrict(row);
    if (!validation.isValid) {
      skippedCount++;
      errors.push(`Row ${totalRows}: ${validation.error}`);
      return;
    }

    const name = normalizeName(row.name);
    const stateCode = normalizeCode(row.stateCode);
    const stateId = stateMap.get(stateCode);

    if (!stateId) {
      skippedCount++;
      errors.push(`Row ${totalRows}: State reference code "${stateCode}" not found in database.`);
      return;
    }

    batchOps.push({
      updateOne: {
        filter: { name, state: stateId },
        update: {
          $set: {
            isActive: row.isActive !== false && row.isActive !== "false",
          },
        },
        upsert: true,
      },
    });

    if (batchOps.length >= BATCH_SIZE) {
      // Since parsing is synchronous in parseJSONFile and parseCSVFile line-by-line,
      // we must wait for bulkWrite to resolve before continuing.
      // Handled cleanly by accumulating or awaiting.
      // To keep parseFile simple, we'll await processBatch.
    }
  };

  // We accumulate all ops and run in chunks of BATCH_SIZE
  const allOps = [];
  const handleAccumulate = (row) => {
    totalRows++;
    const validation = validateDistrict(row);
    if (!validation.isValid) {
      skippedCount++;
      errors.push(`Row ${totalRows}: ${validation.error}`);
      return;
    }

    const name = normalizeName(row.name);
    const stateCode = normalizeCode(row.stateCode);
    const stateId = stateMap.get(stateCode);

    if (!stateId) {
      skippedCount++;
      errors.push(`Row ${totalRows}: State reference code "${stateCode}" not found in database.`);
      return;
    }

    allOps.push({
      updateOne: {
        filter: { name, state: stateId },
        update: {
          $set: {
            isActive: row.isActive !== false && row.isActive !== "false",
          },
        },
        upsert: true,
      },
    });
  };

  await parseFile(filePath, format, handleAccumulate);

  // Write in batches
  for (let i = 0; i < allOps.length; i += BATCH_SIZE) {
    const chunk = allOps.slice(i, i + BATCH_SIZE);
    const result = await District.bulkWrite(chunk);
    upsertedCount += result.upsertedCount + result.insertedCount;
    modifiedCount += result.modifiedCount;
    successCount += chunk.length;
  }

  // Print Errors Summary
  if (errors.length > 0) {
    console.warn(`[WARNING] Skipped ${errors.length} malformed district rows:`);
    errors.slice(0, 10).forEach(e => console.warn(`  - ${e}`));
    if (errors.length > 10) console.warn(`  ... and ${errors.length - 10} more.`);
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`Districts Import Summary:`);
  console.log(`  - Total processed: ${totalRows}`);
  console.log(`  - Successfully imported/updated: ${successCount}`);
  console.log(`  - Skipped: ${skippedCount}`);
  console.log(`  - Database Upserts: ${upsertedCount}, Updates: ${modifiedCount}`);
  console.log(`  - Time taken: ${duration} seconds`);

  return { successCount, skippedCount };
}

/**
 * Imports Colleges from a file.
 * @param {string} filePath 
 * @param {string} [format] 
 */
async function importColleges(filePath, format) {
  const startTime = Date.now();
  console.log(`\n--- Importing Colleges from: ${filePath} ---`);

  // Load States for mapping
  const allStates = await State.find({}).lean();
  const stateMap = new Map(allStates.map((s) => [s.code, s._id.toString()]));

  // Load Districts for mapping
  const allDistricts = await District.find({}).populate("state", "code").lean();
  const districtMap = new Map(
    allDistricts
      .filter((d) => d.state && d.state.code)
      .map((d) => [`${d.state.code}:${d.name}`, d._id.toString()])
  );

  let totalRows = 0;
  let successCount = 0;
  let skippedCount = 0;
  const errors = [];

  let upsertedCount = 0;
  let modifiedCount = 0;

  const allOps = [];
  const handleAccumulate = (row) => {
    totalRows++;
    const validation = validateCollege(row);
    if (!validation.isValid) {
      skippedCount++;
      errors.push(`Row ${totalRows}: ${validation.error}`);
      return;
    }

    const name = normalizeName(row.name);
    const stateCode = normalizeCode(row.stateCode);
    const districtName = normalizeName(row.districtName);

    const stateId = stateMap.get(stateCode);
    const districtId = districtMap.get(`${stateCode}:${districtName}`);

    if (!stateId) {
      skippedCount++;
      errors.push(`Row ${totalRows}: State reference code "${stateCode}" not found in database.`);
      return;
    }

    if (!districtId) {
      skippedCount++;
      errors.push(`Row ${totalRows}: District "${districtName}" not found for state code "${stateCode}" in database.`);
      return;
    }

    allOps.push({
      updateOne: {
        filter: { name, district: districtId },
        update: {
          $set: {
            state: stateId,
            isActive: row.isActive !== false && row.isActive !== "false",
          },
        },
        upsert: true,
      },
    });
  };

  await parseFile(filePath, format, handleAccumulate);

  // Write in batches
  for (let i = 0; i < allOps.length; i += BATCH_SIZE) {
    const chunk = allOps.slice(i, i + BATCH_SIZE);
    const result = await College.bulkWrite(chunk);
    upsertedCount += result.upsertedCount + result.insertedCount;
    modifiedCount += result.modifiedCount;
    successCount += chunk.length;
  }

  // Print Errors Summary
  if (errors.length > 0) {
    console.warn(`[WARNING] Skipped ${errors.length} malformed college rows:`);
    errors.slice(0, 10).forEach(e => console.warn(`  - ${e}`));
    if (errors.length > 10) console.warn(`  ... and ${errors.length - 10} more.`);
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`Colleges Import Summary:`);
  console.log(`  - Total processed: ${totalRows}`);
  console.log(`  - Successfully imported/updated: ${successCount}`);
  console.log(`  - Skipped: ${skippedCount}`);
  console.log(`  - Database Upserts: ${upsertedCount}, Updates: ${modifiedCount}`);
  console.log(`  - Time taken: ${duration} seconds`);

  return { successCount, skippedCount };
}

module.exports = {
  importStates,
  importDistricts,
  importColleges,
};
