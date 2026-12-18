const fs = require("fs");
const path = require("path");
const request = require("supertest");
const app = require("./app");
const { pool, env } = require("./config/db");
jest.setTimeout(30000);
const sender = "421008257901",
  recipient = "421008257902";
const password = "DemoFunds!42";
let token, admin;
const get = (url, t = token) =>
  request(app)
    .get("/api/" + url)
    .auth(t, { type: "bearer" });
const post = (url, body) =>
  request(app)
    .post("/api/" + url)
    .send(body);
const send = (body) =>
  request(app)
    .post("/api/transfers")
    .auth(token, { type: "bearer" })
    .send(body);
const payment = () => ({
  sender,
  recipient,
  key: crypto.randomUUID(),
  amount: 125,
});
async function balances() {
  return (
    await pool.query("SELECT balance FROM accounts ORDER BY number")
  )[0].map((x) => x.balance);
}
beforeAll(async () => {
  if (env.DB_NAME !== "fintrack_test")
    throw Error("Use a fresh fintrack_test database");
  for (const file of ["schema", "seed"]) {
    const sql = fs.readFileSync(
      path.join(__dirname, "../database/" + file + ".sql"),
      "utf8",
    );
    for (const statement of sql.split(";").filter((x) => x.trim()))
      await pool.query(statement);
  }
  token = (
    await post("login", { email: "aarav@example.test", password }).expect(200)
  ).body.token;
  admin = (
    await post("login", { email: "admin@example.test", password }).expect(200)
  ).body.token;
});
afterAll(() => pool.end());
test("rejects forged roles, invalid login and unauthorized access", async () => {
  await post("register", {
    name: "Demo",
    email: "demo@example.test",
    password,
    role: "admin",
  }).expect(400);
  await post("login", {
    email: "aarav@example.test",
    password: "wrongpass123",
  }).expect(401);
  await get("accounts", "invalid").expect(401);
  await get("admin").expect(403);
  await get("admin", admin).expect(200);
  await get("accounts", admin).expect(403);
  await get("transactions?account=" + recipient).expect(404);
  await send({ ...payment(), sender: recipient, recipient: sender }).expect(
    403,
  );
});
test("customer signup, account creation and rename", async () => {
  const t = (
    await post("register", {
      name: "Demo",
      email: "demo@example.test",
      password,
    }).expect(200)
  ).body.token;
  expect((await get("accounts", t)).body[0].balance).toBe(1000000);
  const a = (
    await request(app)
      .post("/api/accounts")
      .auth(t, { type: "bearer" })
      .send({ label: "Travel" })
      .expect(200)
  ).body;
  await request(app)
    .patch("/api/accounts/" + a.number)
    .auth(t, { type: "bearer" })
    .send({ label: "Trip" })
    .expect(200);
  expect((await get("accounts", t)).body.map((x) => x.label)).toContain("Trip");
});
test("concurrent duplicate transfers post once", async () => {
  const p = payment(),
    before = await balances();
  const results = await Promise.all([send(p), send(p)]);
  expect(results.map((x) => x.body.replayed).sort()).toEqual([false, true]);
  expect(results[0].body.id).toBe(results[1].body.id);
  await send({ ...p, amount: 1 }).expect(409);
  const after = await balances();
  expect(after.reduce((a, b) => a + b)).toBe(before.reduce((a, b) => a + b));
  const [[row]] = await pool.execute(
    "SELECT balance FROM accounts WHERE number=?",
    [sender],
  );
  expect(row.balance).toBe(
    before[
      (
        await pool.query("SELECT number FROM accounts ORDER BY number")
      )[0].findIndex((x) => x.number === sender)
    ] - 125,
  );
});
test("rejects invalid amounts and self payments", async () => {
  await send({ ...payment(), amount: 0.1 }).expect(400);
  await send({ ...payment(), recipient: sender }).expect(400);
});
test("search, pagination, direction and totals", async () => {
  const url = "transactions?account=" + sender;
  expect((await get(url + "&page=2").expect(200)).body.items).toHaveLength(10);
  const { items } = (await get(url + "&type=debit&q=Lunch").expect(200)).body;
  expect(items.length).toBeGreaterThan(0);
  expect(items.every((x) => x.sender === sender && x.note === "Lunch")).toBe(
    true,
  );
  expect(
    (await get("accounts/" + sender + "/summary").expect(200)).body.length,
  ).toBeGreaterThan(1);
});
test("ledger insert failure rolls back both updates", async () => {
  const before = await balances();
  await pool.query(
    "CREATE TRIGGER reject_insert BEFORE INSERT ON transactions FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test'",
  );
  try {
    await send(payment()).expect(500);
    expect(await balances()).toEqual(before);
  } finally {
    await pool.query("DROP TRIGGER reject_insert");
  }
});
test("competing withdrawals cannot overdraw", async () => {
  const amount = (await get("accounts")).body[0].balance;
  const results = await Promise.all([
    send({ ...payment(), amount }),
    send({ ...payment(), amount }),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
  expect((await get("accounts")).body[0].balance).toBe(0);
});
