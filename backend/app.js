const express = require("express");
const app = express();
app.use(
  require("helmet")(),
  require("cors")({ origin: require("./config/db").env.ORIGIN }),
  express.json({ limit: "8kb" }),
);
app.use(
  "/api",
  require("express-rate-limit").rateLimit({
    windowMs: 60000,
    limit: 180,
    message: { error: "Try again in a minute" },
  }),
  require("./routes"),
);
app.use(require("./middleware").errors);
module.exports = app;
