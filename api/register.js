// api/register.js
const { getDb } = require("./_db");
const { setCors } = require("./_helpers");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { name, email, password, phone } = req.body;
  if (!name || !email || !password || !phone)
    return res.status(400).json({ error: "All fields are required" });

  const sql = getDb();
  try {
    const rows = await sql`
      INSERT INTO users (name, email, password, phone)
      VALUES (${name}, ${email}, ${password}, ${phone})
      RETURNING id
    `;
    res.json({ message: "User registered successfully", userId: rows[0].id });
  } catch (err) {
    if (err.message && err.message.includes("unique") || err.code === "23505")
      return res.status(400).json({ error: "Email already registered" });
    res.status(500).json({ error: err.message });
  }
};
