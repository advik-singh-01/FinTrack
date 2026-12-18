const v = require("../validators");
const a = require("../repositories/accounts");
const s = require("../services/session");
const l = require("../services/ledger");
const { pool } = require("../config/db");
module.exports = {
  login: (r) => s.login(v.login.parse(r.body)),
  register: (r) => s.register(v.register.parse(r.body)),
  accounts: (r) => a.list(r.user.id),
  create: (r) => a.create(pool, r.user.id, v.label.parse(r.body).label),
  rename: async (r) => {
    await a.rename(
      r.user.id,
      v.number.parse(r.params.number),
      v.label.parse(r.body).label,
    );
    return { ok: true };
  },
  transfer: (r) => l.transfer(r.user.id, v.transfer.parse(r.body)),
  history: (r) => l.history(r.user.id, v.history.parse(r.query)),
  summary: (r) => l.summary(r.user.id, v.number.parse(r.params.number)),
  admin: () => a.monitor(),
};
