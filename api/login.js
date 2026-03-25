// api/login.js
const { getDb } = require("./_db");
const { setCors } = require("./_helpers");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ message: "Email and password are required" });

  const sql = getDb();
  try {
    const rows = await sql`
      SELECT * FROM users WHERE email = ${email} AND password = ${password}
    `;
    if (!rows.length)
      return res.status(401).json({ message: "Invalid email or password" });
    const { password: _pw, ...safeUser } = rows[0];
    res.json({ message: "Login successful", user: safeUser });
  } catch (err) {
    res.status(500).json({ message: "Server error: " + err.message });
  }
};
