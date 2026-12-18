const app = require("./app");
const { pool, env } = require("./config/db");
const path = require("path");
const dir = path.resolve(__dirname, "../frontend/dist");
app.use(require("express").static(dir));
app.get("/{*path}", (req, res) => res.sendFile(path.join(dir, "index.html")));
pool
  .query("SELECT 1 FROM accounts LIMIT 1")
  .then(() =>
    app.listen(env.PORT, "127.0.0.1", () =>
      console.log("FinTrack on " + env.PORT),
    ),
  );
