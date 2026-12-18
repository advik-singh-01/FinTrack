const mysql = require("mysql2/promise");
const { z } = require("zod");
const env = z
  .object({
    DB_USER: z.string().min(1),
    DB_PASSWORD: z.string().min(1),
    DB_NAME: z.string().regex(/^\w+$/),
    DB_HOST: z.string().default("127.0.0.1"),
    DB_PORT: z.coerce.number().default(3306),
    JWT_SECRET: z.string().min(32),
    ORIGIN: z.url(),
    PORT: z.coerce.number().default(4000),
  })
  .parse(process.env);
const pool = mysql.createPool({
  serverPublicKey: process.env.DB_PUBLIC_KEY
    ? require("fs").readFileSync(process.env.DB_PUBLIC_KEY)
    : undefined,
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  timezone: "Z",
  connectionLimit: 10,
});
pool.on("connection", (c) => c.query("SET time_zone='+00:00'"));
async function atomic(fn) {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const value = await fn(c);
    await c.commit();
    return value;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}
module.exports = { env, pool, atomic };
