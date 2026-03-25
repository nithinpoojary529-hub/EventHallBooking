// api/admin.js — all /api/admin/* routes (Neon PostgreSQL version)
// action= stats | revenue-chart | hall-stats | bookings | users | messages
//         recent-bookings | send-message | update-status | delete-booking
const { getDb } = require("./_db");
const { setCors } = require("./_helpers");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();

  const sql    = getDb();
  const action = req.query.action;

  /* ── GET ── */
  if (req.method === "GET") {

    /* stats */
    if (action === "stats") {
      try {
        const [
          totalB, activeB, cancelledB, completedB,
          totalRev, totalUsers, todayB, unreadMsg, pendingAmt
        ] = await Promise.all([
          sql`SELECT COUNT(*)::int AS v FROM bookings`,
          sql`SELECT COUNT(*)::int AS v FROM bookings WHERE status IN ('confirmed','pending')`,
          sql`SELECT COUNT(*)::int AS v FROM bookings WHERE status = 'cancelled'`,
          sql`SELECT COUNT(*)::int AS v FROM bookings WHERE status = 'completed'`,
          sql`SELECT COALESCE(SUM(advance_paid),0) AS v FROM bookings WHERE status IN ('confirmed','completed','pending')`,
          sql`SELECT COUNT(*)::int AS v FROM users WHERE role = 'user'`,
          sql`SELECT COUNT(*)::int AS v FROM bookings WHERE DATE(created_at) = CURRENT_DATE`,
          sql`SELECT COUNT(*)::int AS v FROM messages WHERE is_read = false`,
          sql`SELECT COALESCE(SUM(remaining_amount),0) AS v FROM bookings WHERE status IN ('confirmed','pending')`,
        ]);
        return res.json({
          totalBookings:     totalB[0].v,
          activeBookings:    activeB[0].v,
          cancelledBookings: cancelledB[0].v,
          completedBookings: completedB[0].v,
          totalRevenue:      parseFloat(totalRev[0].v),
          totalUsers:        totalUsers[0].v,
          todayBookings:     todayB[0].v,
          unreadMessages:    unreadMsg[0].v,
          pendingAmount:     parseFloat(pendingAmt[0].v),
        });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* revenue-chart */
    if (action === "revenue-chart") {
      try {
        const rows = await sql`
          SELECT
            TO_CHAR(created_at, 'Mon YYYY')       AS month,
            EXTRACT(YEAR  FROM created_at)::int   AS yr,
            EXTRACT(MONTH FROM created_at)::int   AS mo,
            COALESCE(SUM(advance_paid),0)         AS revenue,
            COUNT(*)::int                         AS bookings
          FROM bookings
          WHERE created_at >= NOW() - INTERVAL '12 months'
            AND status != 'cancelled'
          GROUP BY yr, mo
          ORDER BY yr, mo
        `;
        const result = [];
        for (let i = 11; i >= 0; i--) {
          const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
          const yr = d.getFullYear(), mo = d.getMonth() + 1;
          const label = d.toLocaleString("en-IN", { month: "short", year: "numeric" });
          const found = rows.find(r => Number(r.yr) === yr && Number(r.mo) === mo);
          result.push({
            month: label, yr, mo,
            revenue:  found ? parseFloat(found.revenue)  || 0 : 0,
            bookings: found ? parseInt(found.bookings)   || 0 : 0,
          });
        }
        return res.json(result);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* hall-stats */
    if (action === "hall-stats") {
      try {
        const rows = await sql`
          SELECT
            hall_id,
            COUNT(*)::int AS total,
            SUM(CASE WHEN status='confirmed' THEN 1 ELSE 0 END)::int AS confirmed,
            SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END)::int AS cancelled,
            COALESCE(SUM(CASE WHEN status='confirmed' THEN advance_paid ELSE 0 END),0) AS revenue
          FROM bookings
          GROUP BY hall_id
          ORDER BY total DESC
        `;
        return res.json(rows);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* bookings with filters */
    if (action === "bookings") {
      const { status, hall_id, date_from, date_to, search, page=1, limit=20, id } = req.query;
      const conds = ["1=1"];
      const vals  = [];
      let   p     = 1;
      if (id)        { conds.push(`b.id = $${p++}`);         vals.push(id); }
      if (status)    { conds.push(`b.status = $${p++}`);     vals.push(status); }
      if (hall_id)   { conds.push(`b.hall_id = $${p++}`);   vals.push(hall_id); }
      if (date_from) { conds.push(`b.event_date >= $${p++}`); vals.push(date_from); }
      if (date_to)   { conds.push(`b.event_date <= $${p++}`); vals.push(date_to); }
      if (search)    {
        conds.push(`(u.name ILIKE $${p} OR b.booking_id ILIKE $${p} OR u.email ILIKE $${p})`);
        vals.push(`%${search}%`); p++;
      }
      const where  = conds.join(" AND ");
      const offset = (Number(page)-1) * Number(limit);
      try {
        const { neon: neonRaw } = require("@neondatabase/serverless");
        const raw = neonRaw(process.env.DATABASE_URL);
        const [rows, cnt] = await Promise.all([
          raw(
            `SELECT b.*,u.name AS user_name,u.email AS user_email,u.phone AS user_phone
             FROM bookings b JOIN users u ON b.user_id=u.id
             WHERE ${where} ORDER BY b.created_at DESC LIMIT $${p} OFFSET $${p+1}`,
            [...vals, Number(limit), offset]
          ),
          raw(
            `SELECT COUNT(*)::int AS total FROM bookings b JOIN users u ON b.user_id=u.id WHERE ${where}`,
            vals
          ),
        ]);
        return res.json({ bookings: rows, total: cnt[0].total, page: Number(page), limit: Number(limit) });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* users */
    if (action === "users") {
      const { search } = req.query;
      try {
        const rows = search
          ? await sql`
              SELECT u.*,
                (SELECT COUNT(*)::int FROM bookings b WHERE b.user_id=u.id) AS booking_count,
                (SELECT COALESCE(SUM(b.advance_paid),0) FROM bookings b WHERE b.user_id=u.id AND b.status!='cancelled') AS total_spent
              FROM users u WHERE u.role='user'
                AND (u.name ILIKE ${'%'+search+'%'} OR u.email ILIKE ${'%'+search+'%'})
              ORDER BY u.created_at DESC`
          : await sql`
              SELECT u.*,
                (SELECT COUNT(*)::int FROM bookings b WHERE b.user_id=u.id) AS booking_count,
                (SELECT COALESCE(SUM(b.advance_paid),0) FROM bookings b WHERE b.user_id=u.id AND b.status!='cancelled') AS total_spent
              FROM users u WHERE u.role='user'
              ORDER BY u.created_at DESC`;
        return res.json(rows);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* messages */
    if (action === "messages") {
      try {
        const rows = await sql`
          SELECT m.*,u.name AS user_name,u.email AS user_email
          FROM messages m JOIN users u ON m.user_id=u.id
          ORDER BY m.created_at DESC LIMIT 200`;
        return res.json(rows);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* recent-bookings */
    if (action === "recent-bookings") {
      try {
        const rows = await sql`
          SELECT b.*,u.name AS user_name,u.email AS user_email
          FROM bookings b JOIN users u ON b.user_id=u.id
          ORDER BY b.created_at DESC LIMIT 10`;
        return res.json(rows);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    return res.status(400).json({ message: "Unknown action: " + action });
  }

  /* ── POST ── */
  if (req.method === "POST") {
    if (action === "send-message") {
      const { booking_id, user_id, subject, body } = req.body;
      if (!user_id || !subject || !body)
        return res.status(400).json({ message: "user_id, subject and body are required" });
      const bId = booking_id || "GENERAL";
      try {
        const rows = await sql`
          INSERT INTO messages (booking_id,user_id,subject,body,sent_by)
          VALUES (${bId},${user_id},${subject},${body},'admin')
          RETURNING id`;
        return res.json({ message: "Message sent", id: rows[0].id });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }
  }

  /* ── PUT ── */
  if (req.method === "PUT") {
    if (action === "update-status") {
      const { bookingId } = req.query;
      const { status }    = req.body;
      if (!bookingId) return res.status(400).json({ message: "bookingId required" });
      try {
        await sql`UPDATE bookings SET status=${status} WHERE id=${bookingId}`;
        return res.json({ message: "Status updated" });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }
  }

  /* ── DELETE ── */
  if (req.method === "DELETE") {
    if (action === "delete-booking") {
      const { bookingId } = req.query;
      if (!bookingId) return res.status(400).json({ message: "bookingId required" });
      try {
        await sql`DELETE FROM bookings WHERE id=${bookingId}`;
        return res.json({ message: "Booking deleted" });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }
  }

  res.status(405).json({ message: "Method not allowed or unknown action" });
};
