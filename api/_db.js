// api/_db.js — Neon serverless PostgreSQL client
const { neon } = require("@neondatabase/serverless");

let _sql;

function getDb() {
  if (!_sql) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL environment variable is not set. Add it in Vercel dashboard.");
    }
    _sql = neon(process.env.DATABASE_URL);
  }
  return _sql;
}

module.exports = { getDb };
