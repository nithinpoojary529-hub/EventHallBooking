// api/messages.js — GET messages, PUT mark-read, GET unread-count
const { getDb } = require("./_db");
const { setCors } = require("./_helpers");

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();

  const sql = getDb();

  /* PUT /api/messages?id=5&action=read */
  if (req.method === "PUT") {
    const { id } = req.query;
    if (!id) return res.status(400).json({ message: "id is required" });
    try {
      await sql`UPDATE messages SET is_read = true WHERE id = ${id}`;
      return res.json({ message: "Marked as read" });
    } catch (err) {
      return res.status(500).json({ message: err.message });
    }
  }

  /* GET /api/messages?userId=X&type=unread-count */
  if (req.method === "GET") {
    const { userId, type } = req.query;
    if (!userId) return res.status(400).json({ message: "userId is required" });

    try {
      if (type === "unread-count") {
        const rows = await sql`
          SELECT COUNT(*) AS cnt FROM messages
          WHERE user_id = ${userId} AND is_read = false
        `;
        return res.json({ count: Number(rows[0].cnt) });
      }

      const rows = await sql`
        SELECT * FROM messages
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
      `;
      return res.json(rows);
    } catch (err) {
      return res.status(500).json({ message: err.message });
    }
  }

  res.status(405).json({ message: "Method not allowed" });
};
