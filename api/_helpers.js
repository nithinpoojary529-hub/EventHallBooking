// api/_helpers.js — shared utility functions

function getDeductionPct(eventDate) {
  const today    = new Date(); today.setHours(0,0,0,0);
  const evDate   = new Date(eventDate);
  const daysLeft = Math.ceil((evDate - today) / (1000*60*60*24));
  if (daysLeft > 30) return 10;
  if (daysLeft > 14) return 20;
  if (daysLeft > 7)  return 35;
  if (daysLeft > 0)  return 50;
  return 100;
}

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin",  "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

module.exports = { getDeductionPct, setCors };
