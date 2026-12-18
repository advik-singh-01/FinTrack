# FinTrack — Digital Banking & Transaction Management System

Portfolio simulation with fictional INR accounts. Never use real customer data or funds.

## Start locally

Use Node.js 24 with npm and MySQL 8.0.16+ with InnoDB. Run commands from the repository root.

1. Run `npm ci`. Copy backend/.env.example to backend/.env.
2. From a privileged MySQL client opened at the repository root, run the following once. Replace the password placeholder with a unique generated password.

```sql
CREATE DATABASE fintrack CHARACTER SET utf8mb4;
USE fintrack;
SOURCE database/schema.sql
SOURCE database/seed.sql
CREATE USER 'fintrack'@'localhost' IDENTIFIED BY 'REPLACE_WITH_RANDOM_PASSWORD';
GRANT SELECT, INSERT, UPDATE ON fintrack.* TO 'fintrack'@'localhost';
```

3. Set DB_PASSWORD and JWT_SECRET in backend/.env. Generate independent values with `node -p "crypto.randomBytes(48).toString('hex')"`. For caching_sha2_password set DB_PUBLIC_KEY to the absolute path of a trusted copy of the MySQL server's public_key.pem. Keep private keys on the server. Use the default ORIGIN for Vite.
4. Run `npm start` and in another terminal `npm run dev`. Visit http://localhost:5173. Vite proxies /api to port 4000. For a single server run `npm run build` then `npm start` with ORIGIN set to http://127.0.0.1:4000 and open that address.

### Demo

The optional seed is for an empty private development database only. Sign in with aarav@example.test or admin@example.test and password `DemoFunds!42`. Try sending ₹125 to Meera at 421008257902. Sign in as meera@example.test with the same password to see the credit. Registration provides ₹10,000 once per new customer. Open and rename additional accounts under Accounts. Sign out or refresh to discard the in-memory token.

## Design

- frontend/src contains React Router screens, Axios calls, a lazy Recharts graph, Tailwind utilities and responsive CSS.
- backend/routes applies rate limits and role gates. Controllers validate inputs with validators and call services or repositories. Config owns the mysql2 pool and transaction boundary. Middleware verifies JWTs, reloads roles from MySQL and translates errors.
- database contains the schema and optional fixtures. The ledger records each payment once. Account ownership determines access. The transfer service locks both accounts by ascending number, verifies ownership and replay identity, checks balances, applies both updates and inserts one ledger record before commit. Failure rolls back all writes. A unique sender and UUID pair backs up serialization.
- [API reference](API.md) and [Postman collection](FinTrack.postman_collection.json) cover the request workflow.

## Verification

Run `npm run build` for strict TypeScript checking and a production bundle. For `npm test` copy the backend environment template to backend/.env.test and use a separate empty database named fintrack_test. Provide a dedicated test user with all privileges on fintrack_test.* including TRIGGER. Set the key path, password and a separate JWT secret. The suite creates tables, loads seed data and exercises Express through Supertest. It deliberately triggers a SQL exception to test rollback. Use a fresh empty test schema on every run. The suite leaves fixtures in place for inspection. Existing shell variables override env files.

## Deployment

Use a private Linux host with Node 24 and MySQL on loopback. Provision the schema without the seed. Supply environment variables through a secret manager or a restricted backend/.env file. Set ORIGIN to the exact public HTTPS origin. Install with npm ci, run npm run build and start the process with npm start under a non-root service account. Express serves frontend/dist and the API. Proxy HTTPS to 127.0.0.1:4000 using the example Caddyfile. Replace the sample hostname and point DNS at the host. Configure Express proxy trust for your exact proxy topology before exposing it, otherwise IP throttling is shared. Use one process for the in-memory rate limiter. Keep MySQL private and back up the database.

To provision an administrator, register a dedicated fictional identity on a fresh installation and promote that verified user by ID through a privileged database session. Public registration cannot set roles. Never deploy the shared demo passwords. This simulation has no real payments, MFA, token revocation or identity verification. Admin reporting loads the complete user list and is intended for portfolio-sized datasets.

Git remote target is https://github.com/advik-singh-01/fintrack-digital-banking.git. The source archive excludes dependencies, local secrets and generated builds.
