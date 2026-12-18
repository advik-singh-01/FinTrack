const { pool, atomic, env } = require("../config/db");
const accounts = require("../repositories/accounts");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { fail } = require("../middleware");
function session({ id, name, email, role }) {
  return {
    user: { id, name, email, role },
    token: jwt.sign({}, env.JWT_SECRET, {
      subject: String(id),
      expiresIn: "30m",
    }),
  };
}
async function register({ name, email, password }) {
  const hash = await bcrypt.hash(password, 12);
  return atomic(async (c) => {
    const [{ insertId: id }] = await c.execute(
      "INSERT INTO users(name,email,password_hash) VALUES(?,?,?)",
      [name, email, hash],
    );
    await accounts.create(c, id, "Everyday savings", 1000000);
    return session({ id, name, email, role: "customer" });
  });
}
const dummy = bcrypt.hashSync("invalid credentials", 12);
async function login({ email, password }) {
  const [[row]] = await pool.execute("SELECT * FROM users WHERE email=?", [
    email,
  ]);
  if (!(await bcrypt.compare(password, row?.password_hash || dummy)) || !row)
    fail(401, "Incorrect email or password");
  return session(row);
}
module.exports = { login, register };
