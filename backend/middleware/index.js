const { pool, env } = require("../config/db");
const jwt = require("jsonwebtoken");
const { ZodError } = require("zod");
function fail(status, message) {
  throw Object.assign(new Error(message), { publicStatus: status });
}
async function auth(req, res, next) {
  let id;
  try {
    id = jwt.verify(
      (req.get("Authorization") || "").replace(/^Bearer /, ""),
      env.JWT_SECRET,
      { algorithms: ["HS256"] },
    ).sub;
  } catch {
    fail(401, "Please sign in again");
  }
  const [[user]] = await pool.execute(
    "SELECT id,name,email,role FROM users WHERE id=?",
    [id],
  );
  if (!user) fail(401, "Session expired");
  req.user = user;
  next();
}
const role = (value) => (req, res, next) =>
  req.user.role === value ? next() : fail(403, "Access denied");
function errors(e, req, res, next) {
  if (e instanceof ZodError)
    return res
      .status(400)
      .json({ error: e.issues[0].path.join(".") + " " + e.issues[0].message });
  if (e.publicStatus)
    return res.status(e.publicStatus).json({ error: e.message });
  if (e.code === "ER_DUP_ENTRY")
    return res.status(409).json({ error: "Record already exists" });
  if (e.type === "entity.parse.failed" || e.type === "entity.too.large")
    return res.status(400).json({ error: "Invalid request body" });
  console.error(e.code || e.name);
  res.status(500).json({ error: "Unable to complete request" });
}
module.exports = { fail, auth, role, errors };
