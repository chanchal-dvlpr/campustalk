const mongoose = require("mongoose");
const path = require("path");

// Ensure environment variables are loaded relative to the project root
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const MONGODB_URI = process.env.MONGODB_URI;

// Set up connection event listeners for enterprise-grade logging
mongoose.connection.on("connected", () => {
  console.log(`[${new Date().toISOString()}] [INFO] MongoDB: Connected successfully.`);
});

mongoose.connection.on("error", (err) => {
  console.error(`[${new Date().toISOString()}] [ERROR] MongoDB: Connection error:`, err);
});

mongoose.connection.on("disconnected", () => {
  console.warn(`[${new Date().toISOString()}] [WARN] MongoDB: Disconnected from database.`);
});

mongoose.connection.on("reconnected", () => {
  console.log(`[${new Date().toISOString()}] [INFO] MongoDB: Reconnected successfully.`);
});

/**
 * Connects to MongoDB with retry logic on initial failure.
 * @param {number} retries Number of retry attempts.
 * @param {number} delay Delay between retries in milliseconds.
 * @returns {Promise<void>} Resolves when connection is established.
 */
async function connectDB(retries = 5, delay = 5000) {
  if (!MONGODB_URI) {
    console.error(`[${new Date().toISOString()}] [CRITICAL] MongoDB: MONGODB_URI environment variable is not defined.`);
    throw new Error("MONGODB_URI is not defined.");
  }

  const options = {
    serverSelectionTimeoutMS: 5000, // Fail fast on initial connection issues
  };

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(`[${new Date().toISOString()}] [INFO] MongoDB: Connecting to database... (Attempt ${attempt}/${retries})`);
      await mongoose.connect(MONGODB_URI, options);
      return;
    } catch (err) {
      console.error(
        `[${new Date().toISOString()}] [ERROR] MongoDB: Connection attempt ${attempt} failed: ${err.message}`
      );
      
      if (attempt === retries) {
        throw new Error(`Failed to establish MongoDB connection after ${retries} attempts.`);
      }

      console.log(`[${new Date().toISOString()}] [INFO] MongoDB: Retrying in ${delay / 1000} seconds...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/**
 * Closes the MongoDB connection cleanly.
 * @returns {Promise<void>}
 */
async function closeDatabase() {
  if (mongoose.connection.readyState !== 0) {
    try {
      console.log(`[${new Date().toISOString()}] [INFO] MongoDB: Closing database connection...`);
      await mongoose.connection.close();
      console.log(`[${new Date().toISOString()}] [INFO] MongoDB: Database connection closed successfully.`);
    } catch (err) {
      console.error(`[${new Date().toISOString()}] [ERROR] MongoDB: Error during connection close:`, err);
      throw err;
    }
  }
}

module.exports = {
  connectDB,
  closeDatabase,
};
