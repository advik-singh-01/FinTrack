# FinTrack REST API

Use JSON and the /api prefix. Success returns HTTP 200. Send Authorization with a Bearer JWT except for registration and login. Amounts and balances are integer paise. Account numbers are 12-digit strings. Dates use UTC.

| Method | Path | Request and response |
|---|---|---|
| POST | /register | name (2–70), email, password (10+ characters, at most 72 bytes). Returns user and token. Creates a customer with ₹10,000 simulated opening balance. |
| POST | /login | email, password. Returns user and token valid for 30 minutes. |
| GET | /accounts | Customer's array of number, label and balance |
| POST | /accounts | label (1–40). Returns new zero-balance account |
| PATCH | /accounts/:number | label. Returns ok |
| GET | /accounts/:number/summary | Last 30 calendar days with activity. Returns day, credits and debits. SUM values are decimal strings. |
| GET | /transactions | Required account. Optional page (1-based), type (all, credit, debit), q (substring of name, note, account or reference). Returns total and items, newest first, ten per page. |
| POST | /transfers | Example below. Returns id and replayed |
| GET | /admin | Admin only. All users with one row per account including users without accounts |

```json
{"sender":"421008257901","recipient":"421008257902","amount":12500,"note":"Lunch","key":"4a770558-a37c-4591-b7ad-02fba07d87fa"}
```

Use a new UUID per intended payment. Retry an uncertain outcome with the identical body and key. Keys are unique per sender account. Note is optional, up to 100 characters. Amount must be 1 through 100000000. Only successful payments enter the ledger. Opening balances are excluded from cash flow.

Errors return an error string. HTTP 400 indicates invalid input, 401 missing or expired credentials, 403 forbidden access, 404 unavailable account, 409 conflict, 422 balance constraint, 429 throttling and 500 unexpected failure. Login and registration share 20 attempts per IP per 15 minutes. All API endpoints share 180 requests per IP per minute.

Import FinTrack.postman_collection.json and run in order on a fresh seeded database. Login requests set the collection token. The transfer moves ₹125 once. Repeating with its original key returns the same reference. The final login switches the collection to admin.
