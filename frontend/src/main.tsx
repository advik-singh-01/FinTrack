import { useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  useLocation,
  NavLink,
  Routes,
  Route,
  Navigate,
  Link,
} from "react-router-dom";
import {
  Landmark,
  LayoutDashboard,
  ArrowRightLeft,
  History as Clock,
  Wallet,
  LogOut,
  Users,
  Send,
} from "lucide-react";
import { Dashboard, History } from "./Dashboard";
import { api, errorText, money, type Account, type Session } from "./api";
import "./style.css";
const brand = (
  <h2 className="brand">
    <Landmark /> FinTrack
  </h2>
);
function Login({ enter }: { enter: (s: Session) => void }) {
  const [register, toggle] = useState(false),
    [busy, wait] = useState(false),
    [error, problem] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    problem("");
    try {
      enter(
        (
          await api.post(
            register ? "/register" : "/login",
            Object.fromEntries(new FormData(e.currentTarget)),
          )
        ).data,
      );
    } catch (e) {
      problem(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="login">
      <form onSubmit={submit}>
        {brand}
        <h1>{register ? "Create account" : "Welcome back"}</h1>
        <small>Banking simulation · Use fictional details only</small>
        {register && (
          <label>
            Full name
            <input name="name" minLength={2} maxLength={70} required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={10}
            placeholder="At least 10 characters"
            required
          />
        </label>
        <p role="alert">{error}</p>
        <button disabled={busy}>
          {busy ? "Please wait…" : register ? "Register" : "Sign in"}
        </button>
        <button
          type="button"
          className="plain"
          disabled={busy}
          onClick={() => {
            toggle(!register);
            problem("");
          }}
        >
          {register ? "Return to sign in" : "Create a customer account"}
        </button>
      </form>
    </div>
  );
}
function Transfer({ a, refresh }: { a: Account; refresh: () => void }) {
  const [payment, set] = useState<{
    sender: string;
    recipient: string;
    amount: number;
    note: string;
    key: string;
  }>();
  const [busy, wait] = useState(false),
    [msg, say] = useState("");
  function review(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      amount = Math.round(Number(f.get("amount")) * 100),
      recipient = String(f.get("recipient"));
    if (amount > a.balance) return say("Insufficient funds");
    if (a.number === recipient) return say("Choose another account");
    say("");
    set({
      sender: a.number,
      recipient,
      amount,
      note: String(f.get("note")),
      key: crypto.randomUUID(),
    });
  }
  async function send() {
    wait(true);
    say("");
    try {
      const r = await api.post("/transfers", payment);
      document.querySelector("form")?.reset();
      set(undefined);
      say("Transfer complete · Reference #" + r.data.id);
      refresh();
    } catch (e) {
      say(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <form onSubmit={review} onChange={() => say("")}>
      <h2>Send funds</h2>
      <small>Available {money(a.balance)}</small>
      <label>
        Recipient account
        <input
          name="recipient"
          inputMode="numeric"
          pattern="[0-9]{12}"
          placeholder="12-digit account number"
          required
        />
      </label>
      <label>
        Amount (₹)
        <input
          name="amount"
          type="number"
          min="0.01"
          max="1000000"
          step="0.01"
          required
        />
      </label>
      <label>
        Note (optional)
        <input name="note" maxLength={100} />
      </label>
      <button>Review transfer</button>
      {!payment && <p role="status">{msg}</p>}
      {payment && (
        <dialog
          aria-label="Confirm transfer"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) set(undefined);
          }}
        >
          <h2>Confirm transfer</h2>
          <p>
            Send {money(payment.amount)} from {a.number} to {payment.recipient}?
          </p>
          <p>{payment.note}</p>
          <p role="alert">{msg}</p>
          <button type="button" disabled={busy} onClick={send}>
            {busy ? "Sending…" : "Confirm & send"}
          </button>
          <button
            className="plain"
            type="button"
            disabled={busy}
            onClick={() => {
              say("");
              set(undefined);
            }}
          >
            Cancel
          </button>
        </dialog>
      )}
    </form>
  );
}
function Manage({ a, refresh }: { a: Account; refresh: () => void }) {
  const [msg, say] = useState(""),
    [busy, wait] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>, create: boolean) {
    e.preventDefault();
    const form = e.currentTarget,
      body = { label: new FormData(form).get("label") };
    wait(true);
    try {
      if (create) await api.post("/accounts", body);
      else await api.patch("/accounts/" + a.number, body);
      form.reset();
      say(create ? "Account created. Select it above." : "Account updated.");
      refresh();
    } catch (e) {
      say(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <p role="status">{msg}</p>
      {[false, true].map((create) => (
        <form key={String(create)} onSubmit={(e) => save(e, create)}>
          <h2>{create ? "Open another account" : a.label}</h2>
          <small>
            {create
              ? "New accounts start at ₹0"
              : a.number + " · " + money(a.balance)}
          </small>
          <label>
            Account name
            <input required name="label" maxLength={40} />
          </label>
          <button disabled={busy}>
            {create ? "Create account" : "Rename account"}
          </button>
        </form>
      ))}
    </>
  );
}
function App() {
  const location = useLocation();
  const [session, enter] = useState<Session>(),
    [rows, set] =
      useState<
        (Account & { name?: string; email?: string; role?: string })[]
      >(),
    [selected, choose] = useState(""),
    [error, problem] = useState(""),
    [version, bump] = useState(0);
  const admin = session?.user.role === "admin";
  function exit() {
    enter(undefined);
    set(undefined);
    choose("");
    problem("");
    delete api.defaults.headers.common.Authorization;
  }
  useEffect(() => {
    if (!session) return;
    api.defaults.headers.common.Authorization = "Bearer " + session.token;
    const interceptor = api.interceptors.response.use(
      (r) => r,
      (e) => {
        if (e.response?.status === 401) exit();
        return Promise.reject(e);
      },
    );
    let active = true;
    problem("");
    api
      .get(admin ? "/admin" : "/accounts")
      .then((r) => {
        if (active) set(r.data);
      })
      .catch((e) => {
        if (active) problem(errorText(e));
      });
    return () => {
      active = false;
      api.interceptors.response.eject(interceptor);
    };
  }, [session, version]);
  if (!session) return <Login enter={enter} />;
  const links = admin
    ? [["/", "Monitoring", Users] as const]
    : ([
        ["/", "Overview", LayoutDashboard],
        ["/transfer", "Transfer", ArrowRightLeft],
        ["/history", "Transactions", Clock],
        ["/accounts", "Accounts", Wallet],
      ] as const);
  const a = rows?.find((x) => x.number === selected) || rows?.[0],
    refresh = () => bump((x) => x + 1);
  return (
    <>
      <aside>
        {brand}
        <nav>
          {links.map(([url, label, Icon]) => (
            <NavLink key={url} to={url}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        <button onClick={exit}>
          <LogOut /> Sign out
        </button>
      </aside>
      <main>
        <header className="top">
          <span>
            Digital banking　 /　 <b>Simulation</b>
          </span>
          <b>{session.user.name}</b>
        </header>
        <div className="wrap">
          <header>
            <h1>
              {links.find((l) => l[0] === location.pathname)?.[1] || "Overview"}
            </h1>
            {!admin && a && (
              <select
                aria-label="Selected account"
                value={a.number}
                onChange={(e) => choose(e.target.value)}
              >
                {rows?.map((x) => (
                  <option key={x.number} value={x.number}>
                    {x.label} · {x.number}
                  </option>
                ))}
              </select>
            )}
          </header>
          {error && (
            <p role="alert">
              {error} <button onClick={refresh}>Retry</button>
            </p>
          )}
          {!rows ? (
            !error && <p>Loading…</p>
          ) : admin ? (
            <section className="overflow-auto">
              <header>
                <h2>Users & accounts</h2>
                <button onClick={refresh}>Refresh</button>
              </header>
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Account</th>
                    <th>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.number || x.email}>
                      <td>
                        {x.name}
                        <small>{x.email}</small>
                      </td>
                      <td>{x.role}</td>
                      <td>
                        {x.number || "—"}
                        <small>{x.label}</small>
                      </td>
                      <td>{x.number ? money(x.balance) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : a ? (
            <Routes key={a.number}>
              <Route
                path="/"
                element={
                  <>
                    <Dashboard account={a} />
                    <Link className="send" to="/transfer">
                      <Send /> Send money
                    </Link>
                  </>
                }
              />
              <Route path="/history" element={<History account={a} />} />
              <Route
                path="/transfer"
                element={<Transfer a={a} refresh={refresh} />}
              />
              <Route
                path="/accounts"
                element={<Manage a={a} refresh={refresh} />}
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          ) : (
            <p>No accounts available.</p>
          )}
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
