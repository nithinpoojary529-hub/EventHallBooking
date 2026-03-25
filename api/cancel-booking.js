// api/cancel-booking.js
const { getDb }                    = require("./_db");
const { setCors, getDeductionPct } = require("./_helpers");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed" });

  const { user_id, booking_id, reason, notes, refund_amount, deduct_pct } = req.body;
  if (!user_id || !booking_id)
    return res.status(400).json({ message: "user_id and booking_id are required" });

  const sql = getDb();
  try {
    const rows = await sql`
      SELECT * FROM bookings
      WHERE booking_id = ${booking_id} AND user_id = ${user_id}
    `;
    if (!rows.length)
      return res.status(404).json({ message: "Booking not found" });

    const booking = rows[0];
    if (booking.status === "cancelled")
      return res.status(400).json({ message: "This booking is already cancelled" });

    const deductPct   = Number(deduct_pct) || getDeductionPct(booking.event_date);
    const paid        = Number(booking.advance_paid) || 0;
    const deduction   = Math.ceil(paid * deductPct / 100);
    const finalRefund = refund_amount !== undefined
      ? Number(refund_amount) : Math.max(0, paid - deduction);
    const cancelId    = "CX-" + Date.now();

    await sql`
      UPDATE bookings
      SET status         = 'cancelled',
          cancelled_at   = NOW(),
          cancel_reason  = ${reason || "not_specified"},
          cancel_notes   = ${notes  || ""},
          refund_amount  = ${finalRefund},
          cancellation_id = ${cancelId}
      WHERE booking_id = ${booking_id} AND user_id = ${user_id}
    `;

    res.json({
      message:         "Booking cancelled successfully",
      cancellation_id: cancelId,
      refund_amount:   finalRefund,
      deduction_pct:   deductPct,
    });
  } catch (err) {
    res.status(500).json({ message: "Could not cancel: " + err.message });
  }
};
