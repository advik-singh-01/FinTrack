const { z } = require("zod");
const password = z
  .string()
  .min(10)
  .refine((s) => Buffer.byteLength(s) <= 72, "Use at most 72 bytes");
const login = z.strictObject({
  email: z.string().trim().email().max(254).toLowerCase(),
  password,
});
const number = z.string().regex(/^\d{12}$/);
const label = z.strictObject({ label: z.string().trim().min(1).max(40) });
module.exports = {
  login,
  register: login.extend({ name: z.string().trim().min(2).max(70) }),
  label,
  number,
  transfer: z.strictObject({
    sender: number,
    recipient: number,
    amount: z.number().int().positive().max(100000000),
    note: z.string().trim().max(100).default(""),
    key: z.uuid().toLowerCase(),
  }),
  history: z.strictObject({
    account: number,
    page: z.coerce.number().int().min(1).max(100000).default(1),
    q: z.string().trim().max(100).default(""),
    type: z.enum(["all", "credit", "debit"]).default("all"),
  }),
};
