// api/admin.js — all /api/admin/* routes handled here
// Vercel route: /api/admin
// Frontend calls:  /api/admin?action=stats|revenue-chart|hall-stats|bookings|users|messages|recent-bookings|send-message|update-status|delete-booking
const { getPool } = require("./_db");
const { setCors } = require("./_helpers");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();

  const db     = getPool();
  const action = req.query.action;

  /* ── GET actions ── */
  if (req.method === "GET") {

    /* stats */
    if (action === "stats") {
      const queries = {
        totalBookings:     "SELECT COUNT(*) AS v FROM bookings",
        activeBookings:    "SELECT COUNT(*) AS v FROM bookings WHERE status IN ('confirmed','pending')",
        cancelledBookings: "SELECT COUNT(*) AS v FROM bookings WHERE status='cancelled'",
        completedBookings: "SELECT COUNT(*) AS v FROM bookings WHERE status='completed'",
        totalRevenue:      "SELECT COALESCE(SUM(advance_paid),0) AS v FROM bookings WHERE status IN ('confirmed','completed','pending')",
        totalUsers:        "SELECT COUNT(*) AS v FROM users WHERE role='user'",
        todayBookings:     "SELECT COUNT(*) AS v FROM bookings WHERE DATE(created_at)=CURDATE()",
        unreadMessages:    "SELECT COUNT(*) AS v FROM messages WHERE is_read=0",
        pendingAmount:     "SELECT COALESCE(SUM(remaining_amount),0) AS v FROM bookings WHERE status IN ('confirmed','pending')",
      };
      try {
        const result = {};
        for (const [key, sql] of Object.entries(queries)) {
          const [rows] = await db.query(sql);
          result[key] = rows[0].v;
        }
        return res.json(result);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* revenue-chart */
    if (action === "revenue-chart") {
      try {
        const [rows] = await db.query(`
          SELECT DATE_FORMAT(created_at,'%b %Y') AS month,
                 YEAR(created_at)  AS yr,
                 MONTH(created_at) AS mo,
                 COALESCE(SUM(advance_paid),0) AS revenue,
                 COUNT(*) AS bookings
          FROM bookings
          WHERE created_at >= DATE_SUB(NOW(), INTERVAL 12 MONTH)
            AND status != 'cancelled'
          GROUP BY yr, mo ORDER BY yr, mo`);

        const result = [];
        for (let i = 11; i >= 0; i--) {
          const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
          const yr = d.getFullYear(), mo = d.getMonth() + 1;
          const label = d.toLocaleString("en-IN", { month: "short", year: "numeric" });
          const found = rows.find(r => Number(r.yr) === yr && Number(r.mo) === mo);
          result.push({ month: label, yr, mo, revenue: found ? parseFloat(found.revenue)||0 : 0, bookings: found ? parseInt(found.bookings)||0 : 0 });
        }
        return res.json(result);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* hall-stats */
    if (action === "hall-stats") {
      try {
        const [rows] = await db.query(`
          SELECT hall_id, COUNT(*) AS total,
                 SUM(CASE WHEN status='confirmed' THEN 1 ELSE 0 END) AS confirmed,
                 SUM(CASE WHEN status='cancelled' THEN 1 ELSE 0 END) AS cancelled,
                 COALESCE(SUM(CASE WHEN status='confirmed' THEN advance_paid ELSE 0 END),0) AS revenue
          FROM bookings GROUP BY hall_id ORDER BY total DESC`);
        return res.json(rows);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* bookings (with filters) */
    if (action === "bookings") {
      const { status, hall_id, date_from, date_to, search, page = 1, limit = 20, id } = req.query;
      const where = ["1=1"], params = [];
      if (id)        { where.push("b.id=?");             params.push(id); }
      if (status)    { where.push("b.status=?");          params.push(status); }
      if (hall_id)   { where.push("b.hall_id=?");         params.push(hall_id); }
      if (date_from) { where.push("b.event_date>=?");     params.push(date_from); }
      if (date_to)   { where.push("b.event_date<=?");     params.push(date_to); }
      if (search)    {
        where.push("(u.name LIKE ? OR b.booking_id LIKE ? OR u.email LIKE ?)");
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
      const offset = (Number(page)-1) * Number(limit);
      try {
        const [rows] = await db.query(
          `SELECT b.*,u.name AS user_name,u.email AS user_email,u.phone AS user_phone
           FROM bookings b JOIN users u ON b.user_id=u.id
           WHERE ${where.join(" AND ")} ORDER BY b.created_at DESC LIMIT ? OFFSET ?`,
          [...params, Number(limit), offset]
        );
        const [[cnt]] = await db.query(
          `SELECT COUNT(*) AS total FROM bookings b JOIN users u ON b.user_id=u.id WHERE ${where.join(" AND ")}`,
          params
        );
        return res.json({ bookings: rows, total: cnt.total, page: Number(page), limit: Number(limit) });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* users */
    if (action === "users") {
      const { search } = req.query;
      let sql = `SELECT u.*,
        (SELECT COUNT(*) FROM bookings b WHERE b.user_id=u.id) AS booking_count,
        (SELECT COALESCE(SUM(b.advance_paid),0) FROM bookings b WHERE b.user_id=u.id AND b.status!='cancelled') AS total_spent
        FROM users u WHERE u.role='user'`;
      const params = [];
      if (search) { sql += " AND (u.name LIKE ? OR u.email LIKE ?)"; params.push(`%${search}%`, `%${search}%`); }
      sql += " ORDER BY u.created_at DESC";
      try {
        const [rows] = await db.query(sql, params);
        return res.json(rows);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* messages */
    if (action === "messages") {
      try {
        const [rows] = await db.query(
          `SELECT m.*,u.name AS user_name,u.email AS user_email
           FROM messages m JOIN users u ON m.user_id=u.id
           ORDER BY m.created_at DESC LIMIT 200`
        );
        return res.json(rows);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    /* recent-bookings */
    if (action === "recent-bookings") {
      try {
        const [rows] = await db.query(
          `SELECT b.*,u.name AS user_name,u.email AS user_email
           FROM bookings b JOIN users u ON b.user_id=u.id
           ORDER BY b.created_at DESC LIMIT 10`
        );
        return res.json(rows);
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }

    return res.status(400).json({ message: "Unknown action: " + action });
  }

  /* ── POST actions ── */
  if (req.method === "POST") {

    /* send-message */
    if (action === "send-message") {
      const { booking_id, user_id, subject, body } = req.body;
      if (!user_id || !subject || !body)
        return res.status(400).json({ message: "user_id, subject and body are required" });
      const bId = booking_id || "GENERAL";
      try {
        const [result] = await db.query(
          "INSERT INTO messages (booking_id,user_id,subject,body,sent_by) VALUES (?,?,?,?,'admin')",
          [bId, user_id, subject, body]
        );
        return res.json({ message: "Message sent", id: result.insertId });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }
  }

  /* ── PUT actions ── */
  if (req.method === "PUT") {

    /* update-status?bookingId=X */
    if (action === "update-status") {
      const { bookingId } = req.query;
      const { status } = req.body;
      if (!bookingId) return res.status(400).json({ message: "bookingId required" });
      try {
        await db.query("UPDATE bookings SET status=? WHERE id=?", [status, bookingId]);
        return res.json({ message: "Status updated" });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }
  }

  /* ── DELETE actions ── */
  if (req.method === "DELETE") {

    /* delete-booking?bookingId=X */
    if (action === "delete-booking") {
      const { bookingId } = req.query;
      if (!bookingId) return res.status(400).json({ message: "bookingId required" });
      try {
        await db.query("DELETE FROM bookings WHERE id=?", [bookingId]);
        return res.json({ message: "Booking deleted" });
      } catch (err) {
        return res.status(500).json({ message: err.message });
      }
    }
  }

  res.status(405).json({ message: "Method not allowed or unknown action" });
};
