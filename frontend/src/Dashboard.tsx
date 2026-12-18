import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { lazy, Suspense } from "react";
const Chart = lazy(() => import("./Chart"));
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  Wallet,
  Search,
} from "lucide-react";
import { api, money, date, errorText, type Account, type Entry } from "./api";
export function Dashboard({ account: a }: { account: Account }) {
  const [stats, set] =
    useState<{ day: string; credits: string; debits: string }[]>();
  const [error, problem] = useState("");
  useEffect(() => {
    api
      .get("/accounts/" + a.number + "/summary")
      .then((r) => set(r.data))
      .catch((e) => problem(errorText(e)));
  }, [a.number]);
  if (!stats) return <p role="status">{error || "Loading overview…"}</p>;
  const days = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(Date.now() - (29 - i) * 86400000)
      .toISOString()
      .slice(0, 10);
    const s = stats.find((x) => x.day === day);
    return {
      day: date(day).slice(0, 6),
      Credits: Number(s?.credits || 0),
      Debits: Number(s?.debits || 0),
    };
  });
  return (
    <>
      <div className="cards">
        <article className="primary">
          <Wallet /> Available balance<strong>{money(a.balance)}</strong>
          <small>•••• &nbsp; {a.number.slice(-4)} &nbsp; · &nbsp; INR</small>
        </article>
        <article>
          <ArrowDownLeft className="green" />
          Total credits
          <strong>{money(days.reduce((n, x) => n + x.Credits, 0))}</strong>
          <small>Last 30 days</small>
        </article>
        <article>
          <ArrowUpRight className="blue" />
          Total debits
          <strong>{money(days.reduce((n, x) => n + x.Debits, 0))}</strong>
          <small>Last 30 days</small>
        </article>
      </div>
      <section>
        <header>
          <h2>Cash flow</h2>
          <small>
            <b className="green">●</b> Credits　<b className="blue">●</b> Debits
          </small>
        </header>
        {stats.length ? (
          <Suspense fallback={<p>Loading chart?</p>}>
            <Chart days={days} />
          </Suspense>
        ) : (
          <p>No transfers in the last 30 days.</p>
        )}
      </section>
      <History account={a} recent />
    </>
  );
}
export function History({
  account,
  recent = false,
}: {
  account: Account;
  recent?: boolean;
}) {
  const [q, query] = useState(""),
    [type, filter] = useState("all"),
    [page, go] = useState(1);
  const [data, set] = useState<{ items: Entry[]; total: number }>(),
    [error, problem] = useState("");
  useEffect(() => {
    let active = true;
    set(undefined);
    problem("");
    const timer = setTimeout(
      () =>
        api
          .get("/transactions", {
            params: { account: account.number, q, type, page },
          })
          .then((r) => active && set(r.data))
          .catch((e) => active && problem(errorText(e))),
      180,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [account.number, q, type, page]);
  return (
    <section>
      <header>
        <h2>{recent ? "Recent transactions" : "Activity"}</h2>
        {recent ? (
          <Link to="/history">
            View all <ArrowRight />
          </Link>
        ) : (
          <small>{data?.total ?? "…"} results</small>
        )}
      </header>
      {!recent && (
        <div className="flex gap-2 my-4 items-center">
          <Search />
          <input
            aria-label="Search transactions"
            placeholder="Name, note, account or ID"
            value={q}
            onChange={(e) => {
              query(e.target.value);
              go(1);
            }}
          />
          <select
            aria-label="Direction"
            value={type}
            onChange={(e) => {
              filter(e.target.value);
              go(1);
            }}
          >
            <option value="all">All types</option>
            <option value="credit">Credits</option>
            <option value="debit">Debits</option>
          </select>
        </div>
      )}
      {!data ? (
        <p role="status">{error || "Loading activity…"}</p>
      ) : !data.total ? (
        <p>No matching transactions.</p>
      ) : (
        <>
          <div className="overflow-auto">
            <table>
              <thead>
                <tr>
                  <th>Counterparty</th>
                  <th>Date (UTC)</th>
                  <th>Type</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.items.slice(0, recent ? 5 : 10).map((t) => {
                  const out = t.sender === account.number;
                  return (
                    <tr key={t.id}>
                      <td>
                        <b>{t.name}</b>
                        <small>
                          #{t.id} · {t.number} {t.note}
                        </small>
                      </td>
                      <td>{date(t.created_at)}</td>
                      <td>{out ? "Debit" : "Credit"}</td>
                      <td className={out ? "" : "green"}>
                        {out ? "−" : "+"}
                        {money(t.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!recent && (
            <header>
              <button disabled={page === 1} onClick={() => go(page - 1)}>
                Previous
              </button>
              Page {page}
              <button
                disabled={page * 10 >= data.total}
                onClick={() => go(page + 1)}
              >
                Next
              </button>
            </header>
          )}
        </>
      )}
    </section>
  );
}
