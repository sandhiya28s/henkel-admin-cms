import { Fragment, useEffect, useState } from "react";
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Bell, ChevronDown, ClipboardList, Database, FileText, Globe, Layers, LayoutDashboard, LogOut, Mail, Menu, MessageSquare, Moon, Package, Store, Sun, Tags, UserRound, Users } from "lucide-react";
import { modules } from "./modules";
import { RequireAuth, useAuth } from "./auth";
import { Dashboard, FormPage, ListPage, Login, ViewPage } from "./pages";

const ICONS: Record<string, any> = { "data-setup": Database, countries: Globe, portfolios: Layers, brands: Tags, categories: Tags, subcategories: Layers, users: Users, "brand-category": Tags, products: Package, stores: Store, notifications: Bell, "support-forms": FileText, messages: MessageSquare, "direct-mailer": Mail, planograms: ClipboardList };
const groupOf = (p: string) => modules.some(x => x.group === "master" && (p === "/" + x.path || p.startsWith("/" + x.path + "/"))) ? "master" : "components";

function Shell() {
  const { session, logout } = useAuth(); const loc = useLocation();
  const [open, setOpen] = useState(false); const [openG, setOpenG] = useState<string | null>(() => groupOf(loc.pathname));
  const [dark, setDark] = useState(() => localStorage.getItem("hdp:theme") === "dark");
  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; localStorage.setItem("hdp:theme", dark ? "dark" : "light"); }, [dark]);
  useEffect(() => { setOpen(false); if (loc.pathname !== "/dashboard") setOpenG(groupOf(loc.pathname)); }, [loc.pathname]);
  const link = (to: string, label: string, Icon: any, sub = false) => <NavLink key={to} to={to} className={({ isActive }) => "nav" + (sub ? " sub" : "") + (isActive ? " active" : "")}>{!sub && <Icon size={16} />}<span>{label}</span></NavLink>;
  const grp = (id: string, label: string, Icon: any) => <button className="nav grp" aria-expanded={openG === id} onClick={() => setOpenG(openG === id ? null : id)}><Icon size={16} /><span>{label}</span><ChevronDown size={14} className={openG === id ? "" : "rot"} /></button>;
  return (
    <div className="shell">
      <aside className={"side" + (open ? " open" : "")} aria-label="Main navigation">
        <div className="logo sm">Henkel</div>
        <div className="me"><span className="avatar">hdp</span><b>{session!.user.name}</b><small>{session!.user.role}</small></div>
        {link("/dashboard", "Dashboard", LayoutDashboard)}
        {grp("master", "Master", Layers)}
        {openG === "master" && modules.filter(x => x.group === "master").map(x => link("/" + x.path, x.title, null, true))}
        {grp("components", "Components", Package)}
        {openG === "components" && modules.filter(x => x.group === "components").map(x => link("/" + x.path, x.title, ICONS[x.key] || FileText, true))}
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="main">
        <header className="top">
          <button className="ib menu" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={18} /></button><span className="grow" />
          <button className="ib" aria-label="Toggle dark mode" onClick={() => setDark(!dark)}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
          <span className="who"><UserRound size={15} /> {session!.user.name}</span>
          <button className="ib" aria-label="Log out" title="Log out" onClick={logout}><LogOut size={16} /></button>
        </header>
        <div className="content"><Outlet /></div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<Shell />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          {modules.map(m => m.single
            ? <Route key={m.key} path={m.path} element={<FormPage key={m.key} m={m} mode="create" />} />
            : <Fragment key={m.key}>
                <Route path={m.path} element={<ListPage key={m.key} m={m} />} />
                {m.actions.includes("view") && <Route path={`${m.path}/:id`} element={<ViewPage key={m.key + "v"} m={m} />} />}
              </Fragment>)}
          <Route path="*" element={<div className="card"><h2>Page not found</h2><Link to="/dashboard">Back to dashboard</Link></div>} />
        </Route>
      </Route>
    </Routes>
  );
}