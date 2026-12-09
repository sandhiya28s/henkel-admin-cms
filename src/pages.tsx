
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Bell,
  Briefcase,
  ClipboardList,
  Eye,
  Layers,
  LifeBuoy,
  Package,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  UserPlus,
} from "lucide-react";

import { api, isDemo } from "./api";
import { useAuth } from "./auth";
import { FieldInput, Thumb, sanitize, useToast } from "./ui";
import type { Column, Field, Module, Page, Row } from "./types";

// ---------------- Breadcrumbs ----------------

export const Crumbs = ({
  m,
  sub,
}: {
  m: Module;
  sub?: string;
}) => (
  <div className="head">
    <h1>{m.title}</h1>
    <nav aria-label="Breadcrumb">
      {m.group === "master" ? "Master" : "Components"} ›{" "}
      {sub ? <Link to={`/${m.path}`}>{m.title}</Link> : m.title}
      {sub && <> › {sub}</>}
    </nav>
  </div>
);

// ---------------- Login ----------------

export function Login() {
  const { session, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();

  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);

  const destination = (loc.state as { from?: string } | null)?.from || "/dashboard";

  if (session) {
    return <Navigate to={destination} replace />;
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (Date.now() < lockUntil) {
      setErr(
        `Too many attempts. Try again in ${Math.ceil(
          (lockUntil - Date.now()) / 1000
        )}s.`
      );
      return;
    }

    setBusy(true);
    setErr("");

    try {
      await login(email.trim(), pw);
      setFails(0);
      nav(destination, { replace: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to sign in.";

      const nextFails = fails + 1;
      setFails(nextFails);

      if (nextFails >= 5) {
        setLockUntil(Date.now() + 30000);
        setFails(0);
        setErr("Too many attempts. Please try again in 30 seconds.");
      } else {
        setErr(message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <div className="logo">Henkel</div>

      <form className="card login-card" onSubmit={submit} noValidate>
        <h1>Login</h1>

        <label>
          E-mail address
          <input
            className="inp"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </label>

        <label>
          Password
          <span className="pwrow">
            <input
              className="inp"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
            />

            <button
              type="button"
              className="link"
              onClick={() => setShow((value) => !value)}
            >
              {show ? "Hide" : "Show"}
            </button>
          </span>
        </label>

        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}

        <button
          type="submit"
          className="btn primary"
          disabled={busy || !email.trim() || !pw}
        >
          {busy ? "Signing in…" : "Log in"}
        </button>

        {isDemo && (
          <p className="muted small">
            Demo mode (no backend): admin@hdp-me.com / Admin@123
          </p>
        )}
      </form>
    </main>
  );
}

// ---------------- Dashboard ----------------

const Bars = ({
  rows,
  k,
  v,
}: {
  rows: any[];
  k: string;
  v: string;
}) => {
  const max = Math.max(
    ...rows.map((r) => Number(r?.[v]) || 0),
    1
  );

  return (
    <ul className="d2-bars">
      {rows.map((r, index) => (
        <li key={String(r?.[k] ?? index)}>
          <span>{r?.[k] ?? "—"}</span>

          <span className="d2-track">
            <i
              style={{
                width: `${((Number(r?.[v]) || 0) / max) * 100}%`,
              }}
            />
          </span>

          <b>{Number(r?.[v]) || 0}</b>
        </li>
      ))}
    </ul>
  );
};

export function Dashboard() {
  const [n, setN] = useState<number[]>([0, 0, 0, 0]);
  const [a, setA] = useState<any>(null);
  const [tickets, setTickets] = useState(0);
  const [offCat, setOffCat] = useState(0);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setMsg("");

    try {
      const result = await api.analytics();
      setA(result);
    } catch (error) {
      setMsg(
        error instanceof Error
          ? error.message
          : "Unable to load dashboard analytics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadSummary = async () => {
      const keys = ["products", "brands", "categories", "portfolios"];

      const results = await Promise.allSettled(
        keys.map((key) =>
          api.list(key, { page: 1, size: 1 }).then((result) => result.total)
        )
      );

      if (!cancelled) {
        setN(
          results.map((result) =>
            result.status === "fulfilled" ? result.value : 0
          )
        );

        if (results.some((result) => result.status === "rejected")) {
          setMsg("Some dashboard summary values could not be loaded.");
        }
      }
    };

    const loadTickets = async () => {
      try {
        const result = await api.list("support-forms", {
          page: 1,
          size: 1,
        });

        if (!cancelled) setTickets(result.total);
      } catch {
        if (!cancelled) setTickets(0);
      }
    };

    const loadCategories = async () => {
      try {
        const result = await api.all("categories");

        if (!cancelled) {
          setOffCat(
            result.filter((item) => item.status === "Inactive").length
          );
        }
      } catch {
        if (!cancelled) setOffCat(0);
      }
    };

    void loadSummary();
    void loadTickets();
    void loadCategories();
    void load();

    return () => {
      cancelled = true;
    };
  }, [load]);

  const search = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (from && to && from > to) {
      setMsg("The From date must be before the To date.");
      return;
    }

    // Current API analytics() does not accept date parameters.
    // Update src/api/index.ts to support { from, to } for server-side filtering.
    await load();
  };

  const reset = () => {
    setFrom("");
    setTo("");
    void load();
  };

  const usage = [...(a?.usage || [])].sort(
    (x: any, y: any) => (Number(y.minutes) || 0) - (Number(x.minutes) || 0)
  );

  const totalMin =
    usage.reduce(
      (sum: number, item: any) => sum + (Number(item.minutes) || 0),
      0
    ) || 1;

  const countries = [...(a?.byCountry || [])].sort(
    (x: any, y: any) => (Number(y.users) || 0) - (Number(x.users) || 0)
  );

  const registered = countries.reduce(
    (sum: number, item: any) => sum + (Number(item.users) || 0),
    0
  );

  const appUsers: any[] = a?.appUsers || [];
  const newUsers: any[] = a?.registered || [];

  const last = (rows: any[]) =>
    rows.length ? rows[rows.length - 1] : null;

  const stats = [
    {
      label: "Products",
      v: n[0],
      to: "/product",
      Icon: Package,
      hint: "Items shown in the app",
    },
    {
      label: "Brands",
      v: n[1],
      to: "/brand",
      Icon: Tags,
      hint: "Brands you manage",
    },
    {
      label: "Categories",
      v: n[2],
      to: "/category",
      Icon: Layers,
      hint: "Groups of products",
    },
    {
      label: "Portfolios",
      v: n[3],
      to: "/portfolio",
      Icon: Briefcase,
      hint: "Business lines",
    },
  ];

  const actions = [
    { label: "Add product", to: "/product?add=1", Icon: Package },
    { label: "Add notification", to: "/notification?add=1", Icon: Bell },
    { label: "Add planogram", to: "/planogram?add=1", Icon: ClipboardList },
    { label: "Add user", to: "/user?add=1", Icon: UserPlus },
  ];

  const attention = [
    {
      n: tickets,
      text: "support requests from app users",
      to: "/support-form",
      Icon: LifeBuoy,
    },
    {
      n: offCat,
      text: "categories are switched off",
      to: "/category",
      Icon: Layers,
    },
  ].filter((item) => item.n > 0);

  return (
    <div className="d2">
      <header>
        <h1 className="d2-title">Homepage</h1>
        <p className="muted">Admin &gt; Dashboard</p>
      </header>

      <form className="d2-filter" onSubmit={search}>
        <label>
          From
          <input
            className="inp"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>

        <label>
          To
          <input
            className="inp"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>

        <button
          type="submit"
          className="btn primary"
          style={{ cursor: "pointer" }}
          disabled={loading}
        >
          {loading ? "Loading…" : "Search"}
        </button>

        <button
          type="button"
          className="btn"
          onClick={reset}
          style={{ cursor: "pointer" }}
          disabled={loading}
        >
          Reset
        </button>

        {msg && (
          <span className="err small" role="alert">
            {msg}
          </span>
        )}
      </form>

      <div className="d2-stats">
        {stats.map(({ label, v, to, Icon, hint }) => (
          <Link key={label} to={to} className="d2-stat">
            <span className="d2-ico">
              <Icon size={20} />
            </span>
            <span className="d2-num">{v}</span>
            <b>{label}</b>
            <span className="muted small">{hint}</span>
          </Link>
        ))}
      </div>

      <div className="d2-actions">
        {actions.map(({ label, to, Icon }) => (
          <Link
            key={label}
            to={to}
            state={{ fromDashboard: true }}
            className="d2-act"
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
      </div>

      <div className="d2-cols">
        <section className="d2-box">
          <h2 className="d2-h">No. of registered users</h2>
          <p className="d2-big">{registered}</p>
          <p className="muted small">Total, by country</p>
          <Bars rows={countries} k="country" v="users" />
        </section>

        <section className="d2-box">
          <h2 className="d2-h">No. of app users</h2>
          <p className="d2-big">{last(appUsers)?.users ?? 0}</p>
          <p className="muted small">
            In {last(appUsers)?.month ?? "—"}, by month
          </p>
          <Bars rows={appUsers} k="month" v="users" />
        </section>

        <section className="d2-box">
          <h2 className="d2-h">No. of users</h2>
          <p className="d2-big">{last(newUsers)?.users ?? 0}</p>
          <p className="muted small">
            New in {last(newUsers)?.month ?? "—"}, by month
          </p>
          <Bars rows={newUsers} k="month" v="users" />
        </section>
      </div>

      <div className="d2-cols">
        <section className="d2-box">
          <h2 className="d2-h">Needs your attention</h2>

          {attention.length === 0 ? (
            <p className="muted">Everything looks good.</p>
          ) : (
            <ul className="d2-list">
              {attention.map(({ n: count, text, to, Icon }) => (
                <li key={text}>
                  <Link to={to}>
                    <Icon size={18} />
                    <span>
                      <b>{count}</b> {text}
                    </span>
                    <em>Open</em>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="d2-box">
          <h2 className="d2-h">App screen usage</h2>
          <p className="muted small">
            Share of total time spent on each screen.
          </p>

          <ul className="d2-bars">
            {usage.map((item: any, index: number) => {
              const percentage = Math.round(
                ((Number(item.minutes) || 0) / totalMin) * 100
              );

              return (
                <li key={item.page ?? index}>
                  <span>{item.page ?? "—"}</span>
                  <span className="d2-track">
                    <i style={{ width: `${percentage}%` }} />
                  </span>
                  <b>{percentage}%</b>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

// ---------------- List ----------------

function Cell({
  c,
  r,
  m,
  onToggle,
}: {
  c: Column;
  r: Row;
  m: Module;
  onToggle: (r: Row) => void;
}) {
  const value = c.get ? c.get(r) : r[c.key];

  if (c.type === "image") {
    return (
      <Thumb
        src={value}
        label={r.name || r.brandName || r.portfolioName}
      />
    );
  }

  if (c.type === "bool") {
    return <>{value ? "Yes" : "No"}</>;
  }

  if (c.type === "status") {
    const active = (value ?? "Active") === "Active";

    return m.toggle ? (
      <button
        type="button"
        role="switch"
        aria-checked={active}
        aria-label={`${active ? "Deactivate" : "Activate"} ${
          r.storeName || r.id
        }`}
        className={"switch" + (active ? " on" : "")}
        onClick={() => onToggle(r)}
      />
    ) : (
      <span className={"pill " + (active ? "on" : "off")}>
        {active ? "Active" : "Inactive"}
      </span>
    );
  }

  if (c.type === "color") {
    return (
      <span className="sw">
        <i style={{ background: String(value || "transparent") }} />
        {value ?? "—"}
      </span>
    );
  }

  if (c.type === "html") {
    return (
      <div
        className="clip"
        dangerouslySetInnerHTML={{
          __html: sanitize(value),
        }}
      />
    );
  }

  return <>{value ?? "—"}</>;
}

const pageList = (page: number, count: number) => {
  const values = new Set(
    [1, 2, page - 1, page, page + 1, count - 1, count].filter(
      (value) => value >= 1 && value <= count
    )
  );

  const output: (number | "…")[] = [];

  [...values]
    .sort((a, b) => a - b)
    .forEach((value, index, array) => {
      if (index && value - array[index - 1] > 1) {
        output.push("…");
      }
      output.push(value);
    });

  return output;
};

export function ListPage({ m }: { m: Module }) {
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [form, setForm] = useState<{
    mode: "create" | "edit";
    id?: string;
    record?: Row;
  } | null>(null);

  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);

  const [data, setData] = useState<Page>({
    rows: [],
    total: 0,
  });

  const [loading, setLoading] = useState(true);
  const [del, setDel] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Open create/edit popup from URL query parameters.
  useEffect(() => {
    const editId = sp.get("edit");
    const add = sp.get("add");

    if (add) {
      setForm({ mode: "create" });
    } else if (editId) {
      setForm({ mode: "edit", id: editId });
    }

    if (add || editId) {
      setSp({}, { replace: true });
    }
  }, [sp, setSp]);

  // Debounce search input.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDq(q.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const result = await api.list(m.key, {
        page,
        size,
        q: dq,
      });

      setData(result);
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Unable to load records.",
        "err"
      );
    } finally {
      setLoading(false);
    }
  }, [m.key, page, size, dq, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(data.total / size));

  const toggle = async (record: Row) => {
    try {
      await api.update(m.key, record.id, {
        status:
          (record.status ?? "Active") === "Active"
            ? "Inactive"
            : "Active",
      });

      toast("Status updated.");
      await load();
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Unable to update status.",
        "err"
      );
    }
  };

  const confirmDel = async () => {
    if (!del || deleting) return;

    setDeleting(true);

    try {
      await api.remove(m.key, del.id);

      toast(`${m.title} deleted.`);
      setDel(null);

      if (data.rows.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await load();
      }
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Unable to delete record.",
        "err"
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleFormCancel = () => {
    if (location.state?.fromDashboard) {
      navigate("/dashboard");
    } else {
      setForm(null);
    }
  };

  return (
    <>
      <Crumbs m={m} />

      <section className="card">
        <div className="row between wrap">
          <h2>{m.title}</h2>

          {!m.noCreate && (
            <button
              type="button"
              className="btn primary"
              onClick={() => setForm({ mode: "create" })}
            >
              <Plus size={15} />
              Add {m.title.toLowerCase()}
            </button>
          )}
        </div>

        <div className="search">
          <Search size={15} />
          <input
            aria-label={`Search ${m.title}`}
            placeholder={`Search ${m.title.toLowerCase()}…`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div className="scroll">
          <table className="tbl">
            <thead>
              <tr>
                <th>S.No.</th>

                {m.columns.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}

                {m.actions.length > 0 && <th>Activity</th>}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={
                      m.columns.length + 1 + (m.actions.length > 0 ? 1 : 0)
                    }
                    className="empty"
                  >
                    Loading…
                  </td>
                </tr>
              ) : data.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      m.columns.length + 1 + (m.actions.length > 0 ? 1 : 0)
                    }
                    className="empty"
                  >
                    {dq
                      ? `No ${m.title.toLowerCase()} matches “${dq}”.`
                      : `No ${m.title.toLowerCase()} yet.`}
                  </td>
                </tr>
              ) : (
                data.rows.map((record, index) => (
                  <tr key={record.id}>
                    <td>{(page - 1) * size + index + 1}</td>

                    {m.columns.map((column) => (
                      <td key={column.key}>
                        <Cell
                          c={column}
                          r={record}
                          m={m}
                          onToggle={toggle}
                        />
                      </td>
                    ))}

                    {m.actions.length > 0 && (
                      <td>
                        <div className="acts">
                          {m.actions.includes("view") && (
                            <Link
                              className="ib"
                              title="View"
                              aria-label="View"
                              to={`/${m.path}/${record.id}`}
                            >
                              <Eye size={14} />
                            </Link>
                          )}

                          {m.actions.includes("edit") && (
                            <button
                              type="button"
                              className="ib"
                              title="Edit"
                              aria-label="Edit"
                              onClick={() =>
                                setForm({
                                  mode: "edit",
                                  id: record.id,
                                  record,
                                })
                              }
                            >
                              <Pencil size={14} />
                            </button>
                          )}

                          {m.actions.includes("delete") && (
                            <button
                              type="button"
                              className="ib"
                              title="Delete"
                              aria-label="Delete"
                              onClick={() => setDel(record)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="row between wrap foot">
          <span>
            Showing {data.total ? (page - 1) * size + 1 : 0}–
            {Math.min(page * size, data.total)} of {data.total}
          </span>

          <div className="row">
            <label className="row small">
              Rows
              <select
                className="inp"
                value={size}
                onChange={(e) => {
                  setSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[10, 25, 50].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>

            <div className="pager">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Previous"
              >
                ‹
              </button>

              {pageList(page, pages).map((value, index) =>
                value === "…" ? (
                  <span key={`ellipsis-${index}`}>…</span>
                ) : (
                  <button
                    type="button"
                    key={value}
                    className={value === page ? "cur" : ""}
                    aria-current={value === page ? "page" : undefined}
                    onClick={() => setPage(value)}
                  >
                    {value}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={page === pages}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Next"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </section>

      {form && (
        <FormPage
          key={`${form.mode}-${form.id ?? "new"}`}
          m={m}
          mode={form.mode}
          id={form.id}
          initialRecord={form.record}
          onCancel={handleFormCancel}
          onDone={() => {
            setForm(null);
            void load();
          }}
        />
      )}

      {del && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="card dlg">
            <h2>Delete this {m.title.toLowerCase()}?</h2>
            <p className="muted">This can’t be undone.</p>

            <div className="row end">
              <button
                type="button"
                className="btn"
                onClick={() => setDel(null)}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="btn danger"
                onClick={confirmDel}
                disabled={deleting}
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------- Create / Edit ----------------

const empty = (value: any) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "") ||
  (Array.isArray(value) && value.length === 0) ||
  (typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0);

const schemaFor = (m: Module, edit: boolean) =>
  z.looseObject(
    Object.fromEntries(
      m.fields.map((field) => {
        let schema: z.ZodType = z.any();

        const required =
          field.required && !(edit && field.type === "password");

        schema = schema.refine(
          (value) => !required || !empty(value),
          `${field.label} is required`
        );

        if (field.type === "number") {
          schema = schema.refine(
            (value) =>
              empty(value) ||
              (typeof value === "number" && Number.isFinite(value)),
            `${field.label} must be a valid number`
          );
        }

        if (field.type === "matrix" && required) {
          schema = schema.refine(
            (value) =>
              !!field.rows?.length &&
              field.rows.every(([key]) =>
                ["Must", "Could", "N/A"].includes(
                  String(
                    (value as Record<string, unknown> | undefined)?.[key] ?? ""
                  )
                )
              ),
            `${field.label} must be completed for every size`
          );
        }

        if (field.type === "email") {
          schema = schema.refine(
            (value) =>
              empty(value) ||
              (typeof value === "string" &&
                /^\S+@\S+\.\S+$/.test(value)),
            "Enter a valid e-mail address"
          );
        }

        if (field.type === "color") {
          schema = schema.refine(
            (value) =>
              empty(value) ||
              (typeof value === "string" &&
                /^#[0-9a-f]{6}$/i.test(value)),
            "Use a hex colour like #0f766e"
          );
        }

        if (field.type === "password") {
          schema = schema.refine(
            (value) =>
              empty(value) ||
              (typeof value === "string" && value.length >= 8),
            "Use at least 8 characters"
          );
        }

        return [field.name, schema];
      })
    )
  );

export function FormPage({
  m,
  mode,
  id: idProp,
  initialRecord,
  onDone,
  onCancel,
}: {
  m: Module;
  mode: "create" | "edit";
  id?: string;
  initialRecord?: Row;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const params = useParams();
  const id = idProp ?? params.id;

  const nav = useNavigate();
  const toast = useToast();
  const edit = mode === "edit";

  const schema = useMemo(() => schemaFor(m, edit), [m, edit]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: zodResolver(schema as any),
    defaultValues: {},
  });

  const close = useCallback(() => {
    if (onCancel) {
      onCancel();
    } else {
      nav("/dashboard");
    }
  }, [onCancel, nav]);

  useEffect(() => {
    let cancelled = false;

    if (!edit) {
      reset({});
      return;
    }

    const applyRecord = (rawRecord: any) => {
      const record =
        rawRecord?.data?.record ??
        rawRecord?.data?.data ??
        rawRecord?.data ??
        rawRecord?.record ??
        rawRecord;

      if (
        !record ||
        typeof record !== "object" ||
        Array.isArray(record)
      ) {
        throw new Error("The selected record data is invalid.");
      }

      const values = Object.fromEntries(
        m.fields.map((field) => {
          const value = record[field.name];

          if (value !== undefined && value !== null) {
            return [field.name, value];
          }

          if (field.type === "multiselect") {
            return [field.name, []];
          }

          if (field.type === "matrix") {
            return [field.name, {}];
          }

          return [field.name, ""];
        })
      );

      reset({
        ...values,
        password: "",
      });
    };

    if (initialRecord) {
      try {
        applyRecord(initialRecord);
      } catch (error) {
        toast(
          error instanceof Error
            ? error.message
            : "Unable to load this record.",
          "err"
        );
      }

      return () => {
        cancelled = true;
      };
    }

    if (!id) {
      toast("Record ID is missing.", "err");
      close();

      return () => {
        cancelled = true;
      };
    }

    api
      .get(m.key, id)
      .then((response) => {
        if (!cancelled) {
          applyRecord(response);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          toast(
            error instanceof Error
              ? error.message
              : "Record not found.",
            "err"
          );
          close();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [edit, id, m.key, m.fields, initialRecord, reset, toast, close]);

  useEffect(() => {
    if (!onCancel) return;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCancel();
      }
    };

    window.addEventListener("keydown", handleKey);

    return () => window.removeEventListener("keydown", handleKey);
  }, [onCancel]);

  const submit = async (values: any) => {
    try {
      const payload = { ...values };

      if (edit && !payload.password) {
        delete payload.password;
      }

      if (edit) {
        if (!id) {
          throw new Error("Record ID is missing.");
        }

        await api.update(m.key, id, payload);
      } else {
        await api.create(m.key, payload);
      }

      toast(
        m.single
          ? "Saved. Sending will work once the mail API is connected."
          : `${m.title} ${edit ? "updated" : "created"}`
      );

      if (m.single) {
        reset({});
      } else if (onDone) {
        onDone();
      } else {
        nav(`/${m.path}`);
      }
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Unable to save record.",
        "err"
      );
    }
  };

  const formEl = (
    <form
      className={"card" + (onDone ? " modal" : "")}
      onSubmit={handleSubmit(submit)}
      noValidate
    >
      <h2>
        {m.single
          ? m.title
          : `${edit ? "Edit" : "Create"} ${m.title.toLowerCase()}`}
      </h2>

      <div className="fgrid">
        {m.fields.map((field: Field) => (
          <div
            key={field.name}
            className={
              "fld" +
              (field.full ||
              field.type === "rich" ||
              field.type === "matrix"
                ? " full"
                : "")
            }
          >
            <label htmlFor={"f-" + field.name}>
              {field.label}

              {field.required &&
                !(edit && field.type === "password") && (
                  <i aria-hidden="true"> *</i>
                )}
            </label>

            <div>
              <Controller
                name={field.name}
                control={control}
                render={({ field: controllerField }) => (
                  <FieldInput
                    f={field}
                    value={controllerField.value}
                    onChange={(value) =>
                      controllerField.onChange(
                        field.type === "number" && value !== ""
                          ? Number(value)
                          : value
                      )
                    }
                    invalid={!!errors[field.name]}
                  />
                )}
              />

              {errors[field.name] && (
                <p className="err small" role="alert">
                  {String(errors[field.name]?.message)}
                </p>
              )}

              {edit && field.type === "password" && (
                <p className="muted small">
                  Leave blank to keep the current password.
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="row end">
        <button
          type="button"
          className="btn"
          onClick={close}
          disabled={isSubmitting}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="btn primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );

  return onDone ? (
    <div className="overlay" role="dialog" aria-modal="true">
      {formEl}
    </div>
  ) : (
    <>
      <Crumbs
        m={m}
        sub={
          m.single
            ? undefined
            : edit
              ? "Edit"
              : "Create"
        }
      />
      {formEl}
    </>
  );
}

// ---------------- View ----------------

export function ViewPage({ m }: { m: Module }) {
  const { id } = useParams();

  const [r, setR] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;

    const loadRecord = async () => {
      setLoading(true);
      setError("");
      setR(null);

      if (!id) {
        setError("Record ID is missing.");
        setLoading(false);
        return;
      }

      try {
        const record = await api.get(m.key, id);

        if (!cancelled) {
          setR(record);
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Record not found.";

        if (!cancelled) {
          setError(message);
          toast(message, "err");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadRecord();

    return () => {
      cancelled = true;
    };
  }, [m.key, id, toast]);

  const show = (field: Field, value: any) => {
    if (field.type === "file") {
      return <Thumb src={value} label={field.label} />;
    }

    if (field.type === "rich") {
      return (
        <div
          dangerouslySetInnerHTML={{
            __html: sanitize(value),
          }}
        />
      );
    }

    if (field.type === "password") {
      return "••••••••";
    }

    if (field.type === "checkbox") {
      return value ? "Yes" : "No";
    }

    if (field.type === "multiselect") {
      return Array.isArray(value) ? value.join(", ") : "—";
    }

    if (field.type === "matrix") {
      return (field.rows || []).map(([key, label]) => (
        <div key={key}>
          {label}: {value?.[key] || "—"}
        </div>
      ));
    }

    return value ?? "—";
  };

  return (
    <>
      <Crumbs m={m} sub="View" />

      <section className="card">
        <div className="row between">
          <h2>{m.title} details</h2>

          {m.actions.includes("edit") && r && (
            <Link className="btn" to={`/${m.path}?edit=${r.id}`}>
              <Pencil size={14} />
              Edit
            </Link>
          )}
        </div>

        {loading ? (
          <p className="muted">Loading…</p>
        ) : error ? (
          <p className="err" role="alert">
            {error}
          </p>
        ) : !r ? (
          <p className="muted">Record not found.</p>
        ) : (
          <dl className="dl">
            {m.fields.map((field) => (
              <div key={field.name}>
                <dt>{field.label}</dt>
                <dd>{show(field, r[field.name])}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </>
  );
}
