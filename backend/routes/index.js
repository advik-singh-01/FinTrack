const router = require("express").Router();
const { rateLimit } = require("express-rate-limit");
const { auth, role } = require("../middleware");
const c = require("../controllers");
const handle = (fn) => async (req, res) => res.json(await fn(req));
const limit = rateLimit({
  windowMs: 900000,
  limit: 20,
  message: { error: "Too many attempts. Try again in 15 minutes." },
});
router.post("/login", limit, handle(c.login));
router.post("/register", limit, handle(c.register));
router.use(auth);
router.get("/admin", role("admin"), handle(c.admin));
router.use(role("customer"));
router.get("/accounts", handle(c.accounts));
router.post("/accounts", handle(c.create));
router.patch("/accounts/:number", handle(c.rename));
router.get("/accounts/:number/summary", handle(c.summary));
router.post("/transfers", handle(c.transfer));
router.get("/transactions", handle(c.history));
module.exports = router;
