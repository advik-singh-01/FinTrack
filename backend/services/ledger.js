const { atomic, pool } = require("../config/db");
const { owned } = require("../repositories/accounts");
const { fail } = require("../middleware");
async function transfer(user, { sender, recipient, amount, key, note }) {
  if (sender === recipient) fail(400, "Choose another account");
  return atomic(async (c) => {
    // Every writer locks both primary keys in the same order.
    const rows = new Map();
    for (const n of [sender, recipient].sort()) {
      const [[row]] = await c.execute(
        "SELECT * FROM accounts WHERE number=? FOR UPDATE",
        [n],
      );
      rows.set(n, row);
    }
    if (rows.get(sender)?.user_id !== user) fail(403, "Invalid source account");
    if (!rows.get(recipient)) fail(404, "Recipient not found");
    const [[old]] = await c.execute(
      "SELECT id,recipient,amount,note FROM transactions WHERE sender=? AND request_key=?",
      [sender, key],
    );
    if (old) {
      if (
        old.recipient !== recipient ||
        old.amount !== amount ||
        old.note !== note
      )
        fail(409, "Request key already used for a different payment");
      return { id: old.id, replayed: true };
    }
    if (rows.get(sender).balance < amount) fail(422, "Insufficient funds");
    if (rows.get(recipient).balance + amount > 9000000000000)
      fail(422, "Recipient balance limit reached");
    await c.execute("UPDATE accounts SET balance=balance-? WHERE number=?", [
      amount,
      sender,
    ]);
    await c.execute("UPDATE accounts SET balance=balance+? WHERE number=?", [
      amount,
      recipient,
    ]);
    const [result] = await c.execute(
      "INSERT INTO transactions(sender,recipient,amount,note,request_key) VALUES(?,?,?,?,?)",
      [sender, recipient, amount, note, key],
    );
    return { id: result.insertId, replayed: false };
  });
}
async function history(user, { account, page, q, type }) {
  await owned(user, account);
  const where = ` FROM transactions t JOIN accounts a ON a.number=IF(t.sender=?,t.recipient,t.sender)
 JOIN users u ON u.id=a.user_id WHERE (t.sender=? OR t.recipient=?)
 AND (?='all' OR IF(t.sender=?,'debit','credit')=?)
 AND LOCATE(?,CONCAT_WS(' ',u.name,t.note,a.number,t.id))>0`;
  const args = [account, account, account, type, account, type, q];
  const [[{ total }]] = await pool.execute(
    "SELECT COUNT(*) total" + where,
    args,
  );
  const [items] = await pool.execute(
    "SELECT t.id,t.sender,t.recipient,t.amount,t.note,t.created_at,u.name,a.number" +
      where +
      " ORDER BY t.created_at DESC,t.id DESC LIMIT 10 OFFSET ?",
    [...args, String((page - 1) * 10)],
  );
  return { items, total };
}
async function summary(user, n) {
  await owned(user, n);
  return (
    await pool.execute(
      `SELECT DATE_FORMAT(created_at,'%Y-%m-%d') day,
 SUM(IF(recipient=?,amount,0)) credits,SUM(IF(sender=?,amount,0)) debits
 FROM transactions WHERE (recipient=? OR sender=?) AND created_at>=UTC_DATE()-INTERVAL 29 DAY GROUP BY day ORDER BY day`,
      [n, n, n, n],
    )
  )[0];
}
module.exports = { transfer, history, summary };
