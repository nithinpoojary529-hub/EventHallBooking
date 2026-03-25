// api/bookings.js  — POST create booking + GET /bookings?userId=X
const { getDb } = require("./_db");
const { setCors } = require("./_helpers");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();

  const sql = getDb();

  /* ── GET /api/bookings?userId=123 ── */
  if (req.method === "GET") {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ message: "userId is required" });
    try {
      const rows = await sql`
        SELECT * FROM bookings
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
      `;
      return res.json(rows);
    } catch (err) {
      return res.status(500).json({ message: "Could not fetch bookings: " + err.message });
    }
  }

  /* ── POST /api/bookings ── */
  if (req.method === "POST") {
    const {
      user_id, hall_id, event_type, event_date, time_slot,
      participants, hall_cost, food_items, food_cost,
      design_cost, stage_design, total_amount, payment_method,
    } = req.body;

    const today  = new Date(); today.setHours(0,0,0,0);
    const evDate = new Date(event_date);
    if (evDate <= today)
      return res.status(400).json({ message: "Please select a future date for your event" });

    const booking_id = "BK" + Date.now();
    const advance    = Math.ceil(total_amount * 0.25);
    const remaining  = total_amount - advance;

    // Serialize food_items to string if it's an object
    const foodItemsStr = food_items && typeof food_items === "object"
      ? JSON.stringify(food_items) : food_items;

    try {
      await sql`
        INSERT INTO bookings
          (booking_id, user_id, hall_id, event_type, event_date, time_slot,
           participants, hall_cost, food_items, food_cost, design_cost,
           total_amount, advance_paid, remaining_amount, stage_design,
           payment_method, status)
        VALUES
          (${booking_id}, ${user_id}, ${hall_id}, ${event_type}, ${event_date},
           ${time_slot}, ${participants}, ${hall_cost}, ${foodItemsStr},
           ${food_cost}, ${design_cost}, ${total_amount}, ${advance},
           ${remaining}, ${stage_design}, ${payment_method}, 'confirmed')
      `;
      return res.json({ message: "Booking successful", booking_id });
    } catch (err) {
      if (err.message && err.message.includes("unique") || err.code === "23505")
        return res.status(400).json({ message: "Hall already booked for this date and time" });
      return res.status(500).json({ message: "Booking failed: " + err.message });
    }
  }

  res.status(405).json({ message: "Method not allowed" });
};
