// api/check-availability.js
const { getDb } = require("./_db");
const { setCors } = require("./_helpers");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });

  const { hall_id, event_date, time_slot } = req.body;

  const today  = new Date(); today.setHours(0,0,0,0);
  const evDate = new Date(event_date);
  if (evDate <= today)
    return res.json({ available: false, reason: "past_date" });

  const sql = getDb();
  try {
    const rows = await sql`
      SELECT id FROM bookings
      WHERE hall_id = ${hall_id}
        AND event_date = ${event_date}
        AND time_slot  = ${time_slot}
        AND (status IS NULL OR status != 'cancelled')
      LIMIT 1
    `;
    res.json({ available: rows.length === 0 });
  } catch (err) {
    res.status(500).json({ message: "Server error: " + err.message });
  }
};
