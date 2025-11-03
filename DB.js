// DB.js (MySQL version)

const mysql = require("mysql2/promise");
require("dotenv").config();


// UPDATE THIS with your real password before running
const DB_HOST = process.env.DB_HOST;              // we'll talk about this below
const DB_USER = process.env.DB_USER;
const DB_PASSWORD = process.env.DB_PASSWORD;
const DB_NAME = process.env.DB_NAME;

let pool;


/**
 * Initialize the MySQL connection pool.
 * Call this once before starting the server.
 */
async function initDb() {
  if (pool) {
    return pool;
  }

  pool = await mysql.createPool({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  console.log("MySQL pool created.");

  return pool;
}

/**
 * Get the pool after initDb() has been called.
 */
function getDb() {
  if (!pool) {
    throw new Error("Database pool not initialized. Call initDb() first.");
  }
  return pool;
}

module.exports = {
  initDb,
  getDb,
};
