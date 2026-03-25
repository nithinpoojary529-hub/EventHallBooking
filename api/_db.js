// api/_db.js — shared MySQL pool for all Vercel serverless functions
const mysql = require("mysql2/promise");

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host:             process.env.DB_HOST     || "localhost",
      user:             process.env.DB_USER     || "root",
      password:         process.env.DB_PASSWORD || "",
      database:         process.env.DB_NAME     || "event_hall_booking",
      port:             parseInt(process.env.DB_PORT || "3306"),
      charset:          "utf8mb4",
      waitForConnections: true,
      connectionLimit:  5,       // keep low for serverless
      queueLimit:       0,
      enableKeepAlive:  true,
      keepAliveInitialDelay: 0,
      ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}

module.exports = { getPool };
