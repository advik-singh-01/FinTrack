const { pool } = require("../config/db");
const { randomInt } = require("crypto");
const { fail } = require("../middleware");
async function create(c, id, label, balance = 0) {
  const number = String(randomInt(100000000000, 1000000000000));
  await c.execute(
    "INSERT INTO accounts(number,user_id,label,balance) VALUES(?,?,?,?)",
    [number, id, label, balance],
  );
  return { number, label, balance };
}
async function owned(id, number) {
  const [[row]] = await pool.execute(
    "SELECT * FROM accounts WHERE user_id=? AND number=?",
    [id, number],
  );
  if (!row) fail(404, "Account unavailable");
  return row;
}
async function list(id) {
  return (
    await pool.execute(
      "SELECT number,label,balance FROM accounts WHERE user_id=? ORDER BY number",
      [id],
    )
  )[0];
}
async function rename(id, number, label) {
  await owned(id, number);
  await pool.execute(
    "UPDATE accounts SET label=? WHERE number=? AND user_id=?",
    [label, number, id],
  );
}
async function monitor() {
  return (
    await pool.query(
      "SELECT u.id,u.name,u.email,u.role,a.label,a.number,a.balance FROM users u LEFT JOIN accounts a ON u.id=a.user_id ORDER BY u.id DESC",
    )
  )[0];
}
module.exports = { create, owned, list, rename, monitor };
