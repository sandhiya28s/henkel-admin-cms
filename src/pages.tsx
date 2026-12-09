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

  if (session) {
    return (
      <Navigate
        to={(loc.state as any)?.from || "/dashboard"}
        replace
      />
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (Date.now() < lockUntil) {
      return setErr(
        `Too many attempts. Try again in ${Math.ceil(
          (lockUntil - Date.now()) / 1000
        )}s.`
      );
    }

    setBusy(true);
    setErr("");

    try {
      await login(email, pw);
      nav((loc.state as any)?.from || "/dashboard", {
        replace: true,
      });
    } catch (x: any) {
      const n = fails + 1;
      setFails(n);

      if (n >= 5) {
        setLockUntil(Date.now() + 30000);
        setFails(0);
      }

      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <div className="logo">Henkel</div>

      <form
        className="card login-card"
        onSubmit={submit}
        noValidate
      >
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
              onClick={() => setShow(!show)}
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
          className="btn primary"
          disabled={busy || !email || !pw}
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
      {rows.map((r) => (
        <li key={r[k]}>
          <span>{r[k]}</span>

          <span className="d2-track">
            <i
              style={{
                width: ((Number(r?.[v]) || 0) / max) * 100 + "%",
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

  const load = (f: string, t: string) =>
    api.analytics()
      .then(setA)
      .catch((e) => setMsg(e instanceof Error ? e.message : "Unable to load dashboard analytics."));

  useEffect(() => {
    Promise.all(
      ["products", "brands", "categories", "portfolios"].map(
        (k) =>
          api
            .list(k, { page: 1, size: 1 })
            .then((p) => p.total)
      )
    )
      .then(setN)
      .catch(() => setMsg("Unable to load dashboard summary."));

    api
      .list("support-forms", { page: 1, size: 1 })
      .then((p) => setTickets(p.total))
      .catch(() => setMsg("Unable to load support requests."));

    api
      .all("categories")
      .then((r) =>
        setOffCat(
          r.filter((x) => x.status === "Inactive").length
        )
      )
      .catch(() => setMsg("Unable to load category status."));

    load("", "");
  }, []); // eslint-disable-line

  const search = (e: React.FormEvent) => {
    e.preventDefault();

    if (from && to && from > to) {
      return setMsg(
        "The From date must be before the To date."
      );
    }

    setMsg("");
    load(from, to);
  };

  const reset = () => {
    setFrom("");
    setTo("");
    setMsg("");
    load("", "");
  };

 

  const usage = [...(a?.usage || [])].sort(
    (x: any, y: any) => y.minutes - x.minutes
  );

  const totalMin =
    usage.reduce(
      (s: number, x: any) => s + x.minutes,
      0
    ) || 1;

  const countries = [...(a?.byCountry || [])].sort(
    (x: any, y: any) => y.users - x.users
  );

  const registered = countries.reduce(
    (s: number, x: any) => s + x.users,
    0
  );

  const appUsers: any[] = a?.appUsers || [];
  const newUsers: any[] = a?.registered || [];

  const last = (r: any[]) =>
    r.length ? r[r.length - 1] : null;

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
    {
      label: "Add product",
      to: "/product?add=1",
      Icon: Package,
    },
    {
      label: "Add notification",
      to: "/notification?add=1",
      Icon: Bell,
    },
    {
      label: "Add planogram",
      to: "/planogram?add=1",
      Icon: ClipboardList,
    },
    {
      label: "Add user",
      to: "/user?add=1",
      Icon: UserPlus,
    },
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
  ].filter((x) => x.n > 0);

  return (
    <div className="d2">
      <header>
        <h1 className="d2-title">Homepage</h1>
        <p className="muted">
          Admin &gt; Dashboard
        </p>
      </header>

      <form className="d2-filter" onSubmit={search}>
        <label>
          From
          <input
            className="inp"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>

        <label>
          To
          <input
            className="inp"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>

        <button className="btn primary"  style={{ cursor: "pointer" }}>Search</button>

        <button
          type="button"
          className="btn"
          onClick={reset}
           style={{ cursor: "pointer" }}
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
          <Link
            key={label}
            to={to}
            className="d2-stat"
          >
            <span className="d2-ico">
              <Icon size={20} />
            </span>

            <span className="d2-num">{v}</span>
            <b>{label}</b>
            <span className="muted small">{hint}</span>
          </Link>
        ))}
      </div>

      {/* Dashboard quick actions */}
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
          <h2 className="d2-h">
            No. of registered users
          </h2>

          <p className="d2-big">{registered}</p>
          <p className="muted small">Total, by country</p>

          <Bars
            rows={countries}
            k="country"
            v="users"
          />
        </section>

        <section className="d2-box">
          <h2 className="d2-h">No. of app users</h2>

          <p className="d2-big">
            {last(appUsers)?.users ?? 0}
          </p>

          <p className="muted small">
            In {last(appUsers)?.month ?? "—"}, by month
          </p>

          <Bars
            rows={appUsers}
            k="month"
            v="users"
          />
        </section>

        <section className="d2-box">
          <h2 className="d2-h">No. of users</h2>

          <p className="d2-big">
            {last(newUsers)?.users ?? 0}
          </p>

          <p className="muted small">
            New in {last(newUsers)?.month ?? "—"}, by month
          </p>

          <Bars
            rows={newUsers}
            k="month"
            v="users"
          />
        </section>
      </div>

      <div className="d2-cols">
        <section className="d2-box">
          <h2 className="d2-h">Needs your attention</h2>

          {attention.length === 0 ? (
            <p className="muted">
              Everything looks good.
            </p>
          ) : (
            <ul className="d2-list">
              {attention.map(
                ({ n: c, text, to, Icon }) => (
                  <li key={text}>
                    <Link to={to}>
                      <Icon size={18} />

                      <span>
                        <b>{c}</b> {text}
                      </span>

                      <em>Open</em>
                    </Link>
                  </li>
                )
              )}
            </ul>
          )}
        </section>

        <section className="d2-box">
          <h2 className="d2-h">App screen usage</h2>

          <p className="muted small">
            Share of total time spent on each screen.
          </p>

          <ul className="d2-bars">
            {usage.map((u: any) => {
              const p = Math.round(
                (u.minutes / totalMin) * 100
              );

              return (
                <li key={u.page}>
                  <span>{u.page}</span>

                  <span className="d2-track">
                    <i style={{ width: p + "%" }} />
                  </span>

                  <b>{p}%</b>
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
  const v = c.get ? c.get(r) : r[c.key];

  if (c.type === "image") {
    return (
      <Thumb
        src={v}
        label={r.name || r.brandName || r.portfolioName}
      />
    );
  }

  if (c.type === "bool") {
    return <>{v ? "Yes" : "No"}</>;
  }

  if (c.type === "status") {
    const on = (v ?? "Active") === "Active";

    return m.toggle ? (
      <button
        role="switch"
        aria-checked={on}
        aria-label={`${on ? "Deactivate" : "Activate"} ${r.storeName}`}
        className={"switch" + (on ? " on" : "")}
        onClick={() => onToggle(r)}
      />
    ) : (
      <span className={"pill " + (on ? "on" : "off")}>
        {on ? "Active" : "Inactive"}
      </span>
    );
  }

  if (c.type === "color") {
    return (
      <span className="sw">
        <i style={{ background: v }} />
        {v}
      </span>
    );
  }

  if (c.type === "html") {
    return (
      <div
        className="clip"
        dangerouslySetInnerHTML={{
          __html: sanitize(v),
        }}
      />
    );
  }

  return <>{v ?? "—"}</>;
}

const pageList = (p: number, n: number) => {
  const s = new Set(
    [1, 2, p - 1, p, p + 1, n - 1, n].filter(
      (x) => x >= 1 && x <= n
    )
  );

  const o: (number | "…")[] = [];

  [...s]
    .sort((a, b) => a - b)
    .forEach((x, i, arr) => {
      if (i && x - arr[i - 1] > 1) {
        o.push("…");
      }

      o.push(x);
    });

  return o;
};

export function ListPage({ m }: { m: Module }) {
  const toast = useToast();

  const [sp, setSp] = useSearchParams();

  // Read where the form was opened from.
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

  // Open form when URL contains ?add=1 or ?edit=id.
  useEffect(() => {
    const ed = sp.get("edit");

    if (sp.get("add")) {
      setForm({ mode: "create" });
    } else if (ed) {
      setForm({ mode: "edit", id: ed });
    }

    if (sp.get("add") || ed) {
      setSp({}, { replace: true });
    }
  }, [sp, setSp]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDq(q);
      setPage(1);
    }, 300);

    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(() => {
    setLoading(true);

    api
      .list(m.key, {
        page,
        size,
        q: dq,
      })
      .then(setData)
      .catch((e) => toast(e.message, "err"))
      .finally(() => setLoading(false));
  }, [m.key, page, size, dq, toast]);

  useEffect(load, [load]);

  const pages = Math.max(
    1,
    Math.ceil(data.total / size)
  );

  const toggle = async (r: Row) => {
    try {
      await api.update(m.key, r.id, {
        status:
          (r.status ?? "Active") === "Active"
            ? "Inactive"
            : "Active",
      });

      load();
    } catch (e: any) {
      toast(e.message, "err");
    }
  };

  const confirmDel = async () => {
    try {
      await api.remove(m.key, del!.id);

      toast(`${m.title} deleted`);
      setDel(null);

      if (data.rows.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        load();
      }
    } catch (e: any) {
      toast(e.message, "err");
    }
  };

  // Cancel behaviour:
  // Dashboard quick action -> Dashboard.
  // Module list action -> Same module list.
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
              className="btn primary"
              onClick={() =>
                setForm({ mode: "create" })
              }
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

                {m.columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}

                {m.actions.length > 0 && (
                  <th>Activity</th>
                )}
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
                data.rows.map((r, i) => (
                  <tr key={r.id}>
                    <td>
                      {(page - 1) * size + i + 1}
                    </td>

                    {m.columns.map((c) => (
                      <td key={c.key}>
                        <Cell
                          c={c}
                          r={r}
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
                              to={`/${m.path}/${r.id}`}
                            >
                              <Eye size={14} />
                            </Link>
                          )}

                          {m.actions.includes("edit") && (
                            <button
                              className="ib"
                              title="Edit"
                              aria-label="Edit"
                              onClick={() =>
                                setForm({
                                  mode: "edit",
                                  id: r.id,
                                  record: r,
                                })
                              }
                            >
                              <Pencil size={14} />
                            </button>
                          )}

                          {m.actions.includes("delete") && (
                            <button
                              className="ib"
                              title="Delete"
                              aria-label="Delete"
                              onClick={() => setDel(r)}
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
            Showing{" "}
            {data.total
              ? (page - 1) * size + 1
              : 0}
            –{Math.min(page * size, data.total)} of{" "}
            {data.total}
          </span>

          <div className="row">
            <label className="row small">
              Rows

              <select
                className="inp"
                value={size}
                onChange={(e) => {
                  setSize(+e.target.value);
                  setPage(1);
                }}
              >
                {[10, 25, 50].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>

            <div className="pager">
              <button
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
                aria-label="Previous"
              >
                ‹
              </button>

              {pageList(page, pages).map((p, i) =>
                p === "…" ? (
                  <span key={"e" + i}>…</span>
                ) : (
                  <button
                    key={p}
                    className={p === page ? "cur" : ""}
                    aria-current={p === page}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                )
              )}

              <button
                disabled={page === pages}
                onClick={() => setPage(page + 1)}
                aria-label="Next"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Create / Edit popup */}
      {form && (
        <FormPage
          key={form.mode + form.id}
          m={m}
          mode={form.mode}
          id={form.id}
          initialRecord={form.record}
          onCancel={handleFormCancel}
          onDone={() => {
            setForm(null);
            load();
          }}
        />
      )}

      {/* Delete confirmation */}
      {del && (
        <div
          className="overlay"
          role="dialog"
          aria-modal
        >
          <div className="card dlg">
            <h2>
              Delete this {m.title.toLowerCase()}?
            </h2>

            <p className="muted">
              This can’t be undone.
            </p>

            <div className="row end">
              <button
                className="btn"
                onClick={() => setDel(null)}
              >
                Cancel
              </button>

              <button
                className="btn danger"
                onClick={confirmDel}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------- Create / Edit ----------------

const empty = (v: any) =>
  v === undefined ||
  v === null ||
  (typeof v === "string" && v.trim() === "") ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" &&
    !Array.isArray(v) &&
    Object.keys(v).length === 0);

const schemaFor = (m: Module, edit: boolean) =>
  z.looseObject(
    Object.fromEntries(
      m.fields.map((f) => {
        let s: z.ZodType = z.any();

        const req =
          f.required &&
          !(edit && f.type === "password");

        s = s.refine(
          (v) => !req || !empty(v),
          `${f.label} is required`
        );

        if (f.type === "number") {
          s = s.refine(
            (v) =>
              empty(v) ||
              (typeof v === "number" && Number.isFinite(v)),
            `${f.label} must be a valid number`
          );
        }

        if (f.type === "matrix" && req) {
          s = s.refine(
            (v) =>
              !!f.rows?.length &&
              f.rows.every(([key]) =>
                ["Must", "Could", "N/A"].includes(String((v as Record<string, unknown> | undefined)?.[key] ?? ""))
              ),
            `${f.label} must be completed for every size`
          );
        }

        if (f.type === "email") {
          s = s.refine(
            (v) =>
              empty(v) ||
              (typeof v === "string" && /^\S+@\S+\.\S+$/.test(v)),
            "Enter a valid e-mail address"
          );
        }

        if (f.type === "color") {
          s = s.refine(
            (v) =>
              empty(v) ||
              (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)),
            "Use a hex colour like #0f766e"
          );
        }

        if (f.type === "password") {
          s = s.refine(
            (v) =>
              empty(v) ||
              (typeof v === "string" && v.length >= 8),
            "Use at least 8 characters"
          );
        }

        return [f.name, s];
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

  const schema = useMemo(
    () => schemaFor(m, edit),
    [m, edit]
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<any>({
    resolver: zodResolver(schema as any),
    defaultValues: {},
  });

  // Cancel button behaviour.
  const close = () => {
    if (onCancel) {
      onCancel();
    } else {
      nav("/dashboard");
    }
  };

  useEffect(() => {
    let cancelled = false;

    if (!edit) {
      reset({});
      return;
    }

    // When Edit is clicked in the table, use the complete row already
    // loaded by ListPage. This avoids losing fields if the GET endpoint
    // returns a different response shape from the list endpoint.
    const applyRecord = (rawRecord: any) => {
      const record =
        rawRecord?.data?.record ??
        rawRecord?.data?.data ??
        rawRecord?.data ??
        rawRecord?.record ??
        rawRecord;

      if (!record || typeof record !== "object" || Array.isArray(record)) {
        throw new Error("The selected record data is invalid.");
      }

      // Build values from the module field definitions so every input
      // receives a controlled value, including files and dropdowns.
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
      return;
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
  }, [edit, id, m.key, m.fields, initialRecord, reset]);

  useEffect(() => {
    if (!onCancel) return;

    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
      }
    };

    window.addEventListener("keydown", k);

    return () =>
      window.removeEventListener("keydown", k);
  }, [onCancel]);

  const submit = async (d: any) => {
    try {
      const payload = { ...d };

      if (edit && !payload.password) {
        delete payload.password;
      }

      if (edit) {
        await api.update(m.key, id!, payload);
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
    } catch (e: any) {
      toast(e.message, "err");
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
        {m.fields.map((f: Field) => (
          <div
            key={f.name}
            className={
              "fld" +
              (f.full ||
              f.type === "rich" ||
              f.type === "matrix"
                ? " full"
                : "")
            }
          >
            <label htmlFor={"f-" + f.name}>
              {f.label}

              {f.required &&
                !(edit && f.type === "password") && (
                  <i aria-hidden> *</i>
                )}
            </label>

            <div>
              <Controller
                name={f.name}
                control={control}
                render={({ field }) => (
                  <FieldInput
                    f={f}
                    value={field.value}
                    onChange={(value) =>
                      field.onChange(
                        f.type === "number" && value !== ""
                          ? Number(value)
                          : value
                      )
                    }
                    invalid={!!errors[f.name]}
                  />
                )}
              />

              {errors[f.name] && (
                <p className="err small" role="alert">
                  {String(errors[f.name]?.message)}
                </p>
              )}

              {edit && f.type === "password" && (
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
        >
          Cancel
        </button>

        <button
          className="btn primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );

  return onDone ? (
    <div
      className="overlay"
      role="dialog"
      aria-modal
    >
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

    setLoading(true);
    setError("");
    setR(null);

    if (!id) {
      setError("Record ID is missing.");
      setLoading(false);
      return;
    }

    api
      .get(m.key, id)
      .then((record) => {
        if (!cancelled) setR(record);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Record not found.");
          toast(e instanceof Error ? e.message : "Record not found.", "err");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [m.key, id, toast]);

  const show = (f: Field, v: any) =>
    f.type === "file" ? (
      <Thumb src={v} label={f.label} />
    ) : f.type === "rich" ? (
      <div
        dangerouslySetInnerHTML={{
          __html: sanitize(v),
        }}
      />
    ) : f.type === "password" ? (
      "••••••••"
    ) : f.type === "checkbox" ? (
      v ? "Yes" : "No"
    ) : f.type === "multiselect" ? (
      (v || []).join(", ")
    ) : f.type === "matrix" ? (
      (f.rows || []).map(([k, l]) => (
        <div key={k}>
          {l}: {v?.[k] || "—"}
        </div>
      ))
    ) : (
      v ?? "—"
    );

  return (
    <>
      <Crumbs m={m} sub="View" />

      <section className="card">
        <div className="row between">
          <h2>{m.title} details</h2>

          {m.actions.includes("edit") && r && (
            <Link
              className="btn"
              to={`/${m.path}?edit=${r.id}`}
            >
              <Pencil size={14} />
              Edit
            </Link>
          )}
        </div>

        {loading ? (
          <p className="muted">Loading…</p>
        ) : error ? (
          <p className="err" role="alert">{error}</p>
        ) : !r ? (
          <p className="muted">Record not found.</p>
        ) : (
          <dl className="dl">
            {m.fields.map((f) => (
              <div key={f.name}>
                <dt>{f.label}</dt>
                <dd>{show(f, r[f.name])}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </>
  );
}
