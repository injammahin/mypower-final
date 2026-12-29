import { BellIcon, ChevronDownIcon, ExternalLinkIcon, KeyRoundIcon, LogOutIcon, MenuIcon, MoonIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, SearchIcon, SunIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import "./admin.css";
import { Brands, Categories } from "./Catalogue";
import { Audit, Avatar, Roles, Settings, Staff } from "./Company";
import Dashboard from "./Dashboard";
import { Customers, Requests, Reviews, Warranty } from "./Desk";
import Inventory from "./Inventory";
import { BranchesAdmin, Coupons } from "./Lists";
import { menuIcons } from "./menu";
import Orders from "./Orders";
import Photos from "./Photos";
import Products from "./Products";
import Reports from "./Reports";
import { Empty, Page, RecordForm, useCan } from "./shared";
import { BannersAdmin, FaqsAdmin, HomeAdmin, MenusAdmin, PagesAdmin, SeoAdmin, TextsAdmin } from "./Website";
import { Logo, LogoMark } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, SheetContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { useSeo } from "@/lib/i18n";
import { searchProducts } from "@/lib/search";
import { cn } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";

const screens = {
  orders: Orders,
  requests: Requests,
  warranty: Warranty,
  customers: Customers,
  reviews: Reviews,
  products: Products,
  categories: Categories,
  brands: Brands,
  inventory: Inventory,
  home: HomeAdmin,
  banners: BannersAdmin,
  pages: PagesAdmin,
  faqs: FaqsAdmin,
  texts: TextsAdmin,
  menus: MenusAdmin,
  media: Photos,
  seo: SeoAdmin,
  coupons: Coupons,
  reports: Reports,
  branches: BranchesAdmin,
  staff: Staff,
  roles: Roles,
  settings: Settings,
  audit: Audit,
};

/** What needs someone's attention now, limited to what this person may open. */
export function useAlerts() {
  const { orders, requests, products, reviews, settings } = useStore();
  const allowed = useCan();
  const fresh = (kinds) => requests.filter((r) => kinds.includes(r.kind) && ["new", "submitted"].includes(r.status)).length;
  const low = products.flatMap((p) => p.variants).filter((v) => v.stock <= settings.lowStock).length;
  return [
    ["orders", "orders.view", orders.filter((o) => o.status === "pending").length, "new orders", "/admin/orders?status=pending"],
    ["returns", "orders.cancel", orders.filter((o) => o.status === "return_requested").length, "return requests", "/admin/orders?status=return_requested"],
    ["requests", "requests.view", fresh(["enquiry", "emi"]), "new messages and EMI requests", "/admin/requests"],
    ["warranty", "warranty.view", fresh(["warranty", "claim"]), "new warranty requests", "/admin/warranty"],
    ["reviews", "reviews.view", reviews.filter((r) => r.status === "pending").length, "reviews to approve", "/admin/reviews"],
    ["inventory", "inventory.view", low, "options low on stock", "/admin/inventory?state=low"],
  ].flatMap(([id, permission, n, label, to]) => (n && allowed(permission) ? [{ id, n, label, to }] : []));
}

/** The menu shows only what this person's role may open. `slim` shows icons only. Nothing moves when it changes: the words fade and the edge slides over them. */
const fade = "transition-opacity duration-200 motion-reduce:transition-none";
function Nav({ slim }) {
  const access = useStore((s) => s.access) ?? {};
  const allowed = useCan();
  const alerts = useAlerts();
  // The name beside an icon of the small menu. It waits a moment before it goes, so the mouse can reach and press it.
  const [tip, setTip] = useState(null);
  const wait = useRef();
  const show = (e, to, label) => {
    clearTimeout(wait.current);
    if (!slim) return;
    const box = e.currentTarget.getBoundingClientRect();
    setTip({ to, label, left: box.right, top: box.top + box.height / 2 });
  };
  const hide = () => {
    clearTimeout(wait.current);
    wait.current = setTimeout(() => setTip(null), 150);
  };
  useEffect(() => () => clearTimeout(wait.current), []);
  const badge = (to) => alerts.find((a) => a.id === to && a.id !== "inventory")?.n;
  const groups = [["", [["", "Dashboard", "dashboard"]]], ...Object.entries(access).map(([g, list]) => [g, Object.entries(list).filter(([m]) => allowed(`${m}.view`)).map(([m, [label]]) => [m, label, m])])];
  return (
    <nav className={cn("grow overflow-y-auto overflow-x-hidden px-2.5 pb-6", slim ? "[scrollbar-width:none]" : "[scrollbar-width:thin]")} onScroll={() => setTip(null)} aria-label="Admin">
      {groups.map(([title, links]) =>
        links.length ? (
          <div key={title} className="pt-4">
            {title && (
              <div className="relative mb-1.5 h-4">
                <hr className={cn("absolute inset-x-2 top-2", fade, !slim && "opacity-0")} />
                <p className={cn("whitespace-nowrap px-3 text-xs font-medium text-muted-foreground", fade, slim && "opacity-0")}>{title}</p>
              </div>
            )}
            {links.map(([to, label, icon]) => (
              <NavLink
                key={to}
                to={to ? `/admin/${to}` : "/admin"}
                end={!to}
                onMouseEnter={(e) => show(e, to, label)}
                onMouseLeave={hide}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && show(e, to, label)}
                onBlur={hide}
                aria-label={label}
                className={({ isActive }) =>
                  cn(
                    "relative mb-0.5 flex h-10 items-center gap-3 overflow-hidden whitespace-nowrap rounded-lg pl-[1.15rem] pr-3 text-sm transition-colors",
                    isActive ? "tint font-semibold" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )
                }
              >
                <Icon icon={menuIcons[icon]} className="shrink-0 text-[1.1rem]" />
                <span className={cn(fade, slim && "opacity-0")}>{label}</span>
                {badge(to) > 0 && (
                  <>
                    <span className={cn("absolute left-8 top-2 size-2 rounded-full bg-[var(--c-rose)]", fade, !slim && "opacity-0")} />
                    <span className={cn("ml-auto rounded-full bg-primary px-2 py-px text-xs font-medium tabular-nums text-primary-foreground", fade, slim && "opacity-0")}>{badge(to)}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ) : null,
      )}
      {slim &&
        tip &&
        createPortal(
          <Link
            to={tip.to ? `/admin/${tip.to}` : "/admin"}
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => setTip(null)}
            onMouseEnter={() => clearTimeout(wait.current)}
            onMouseLeave={hide}
            style={{ left: tip.left, top: tip.top }}
            className="menu-tip fixed z-50 hidden -translate-y-1/2 py-1 pl-3 lg:block"
          >
            <span className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0a1b2e] px-3.5 py-2 text-sm font-medium text-white shadow-lg transition-colors hover:bg-[#0b7285] dark:border dark:border-input dark:bg-popover">
              {tip.label}
              {badge(tip.to) > 0 && <span className="rounded-full bg-white/20 px-2 text-xs tabular-nums">{badge(tip.to)}</span>}
            </span>
          </Link>,
          document.body,
        )}
    </nav>
  );
}

/** Finds menus, orders, products, customers and requests in one place. */
function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const allowed = useCan();
  const { orders, products, requests, access } = useStore();
  const catalog = useCatalog();
  const { pathname, search } = useLocation();
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const term = q.trim().toLowerCase();
  const hit = (...x) => x.join(" ").toLowerCase().includes(term);
  const people = [...new Map(orders.map((o) => [o.customer.mobile, o.customer])).values()];
  const menus = Object.values(access ?? {}).flatMap((g) => Object.entries(g)).filter(([m]) => allowed(`${m}.view`));
  const found = term
    ? [
        ["Menus", true, menus.filter(([, [label, about]]) => hit(label, about)).map(([m, [label, about]]) => [label, about, `/admin/${m}`])],
        ["Orders", allowed("orders.view"), orders.filter((o) => hit(o.no, o.customer.name, o.customer.mobile)).map((o) => [o.no, o.customer.name, `/admin/orders?open=${o.no}`])],
        ["Products", allowed("products.view"), searchProducts(products.map((p) => ({ ...p, status: "published" })), q, catalog).map((p) => [p.name.en, p.variants[0].sku, `/admin/products?q=${encodeURIComponent(p.variants[0].sku)}`])],
        ["Customers", allowed("customers.view"), people.filter((c) => hit(c.name, c.mobile)).map((c) => [c.name, c.mobile, `/admin/customers?open=${c.mobile}`])],
        [
          "Requests",
          true,
          requests
            .map((r) => [r, ["warranty", "claim"].includes(r.kind) ? "warranty" : "requests"])
            .filter(([r, m]) => allowed(`${m}.view`) && hit(r.id, r.name, r.mobile, r.serial ?? ""))
            .map(([r, m]) => [r.id, r.name, `/admin/${m}?open=${r.id}`]),
        ],
      ].filter(([, ok, list]) => ok && list.length)
    : [];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 min-w-0 grow items-center gap-3 rounded-lg border bg-muted/60 px-3.5 text-left text-sm text-muted-foreground transition-colors hover:border-input sm:max-w-md"
      >
        <Icon icon={SearchIcon} />
        <span className="truncate">Find anything</span>
        <kbd className="ml-auto hidden rounded border bg-card px-1.5 text-xs lg:block">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Find anything" className="top-20 max-w-2xl translate-y-0">
          <input
            autoFocus
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search the admin panel"
            placeholder="A menu, order number, product, name or mobile"
            className="h-12 w-full rounded-lg border border-input bg-background px-4"
          />
          {found.map(([title, , list]) => (
            <div key={title}>
              <p className="mb-1 text-xs font-medium text-muted-foreground">{title}</p>
              {list.slice(0, 5).map(([a, b, to]) => (
                <Link key={to} to={to} onClick={() => setOpen(false)} className="flex justify-between gap-4 rounded-lg px-3 py-2.5 hover:bg-muted">
                  <span className="truncate">{a}</span>
                  <span className="truncate text-sm text-muted-foreground">{b}</span>
                </Link>
              ))}
            </div>
          ))}
          {term && !found.length && <p className="text-muted-foreground">Nothing matches.</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TopBar({ openMenu, slim, setSlim }) {
  const navigate = useNavigate();
  const { me, roles, signOut, changePassword, adminTheme, setAdminTheme } = useStore();
  const [password, setPassword] = useState(false);
  const night = adminTheme === "dark";
  const alerts = useAlerts();
  const total = alerts.reduce((n, a) => n + a.n, 0);
  const color = roles.find((r) => r.id === me.role.id)?.color;
  return (
    <header className="no-print sticky top-0 z-40 flex h-16 items-center gap-2 border-b bg-card/90 px-3 backdrop-blur-md sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="-ml-1 lg:hidden" aria-label="Open menu" onClick={openMenu}>
        <Icon icon={MenuIcon} className="text-xl" />
      </Button>
      <Button variant="ghost" size="icon" className="-ml-3 hidden text-muted-foreground lg:inline-flex" title={slim ? "Wide menu" : "Small menu"} aria-label={slim ? "Make the menu wide" : "Make the menu small"} onClick={() => setSlim(!slim)}>
        <Icon icon={slim ? PanelLeftOpenIcon : PanelLeftCloseIcon} className="text-lg" />
      </Button>
      <GlobalSearch />
      <span className="ml-auto" />
      <Button asChild variant="ghost" className="hidden px-3 sm:inline-flex">
        <Link to="/" target="_blank">
          <Icon icon={ExternalLinkIcon} />
          View website
        </Link>
      </Button>
      <Button variant="ghost" size="icon" title={night ? "Light" : "Dark"} aria-label={night ? "Switch to light" : "Switch to dark"} onClick={() => setAdminTheme(night ? "light" : "dark")}>
        <Icon icon={night ? SunIcon : MoonIcon} className="text-lg" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications, ${total} waiting`}>
            <Icon icon={BellIcon} className="text-lg" />
            {total > 0 && <span className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-card bg-[var(--c-rose)]" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-80">
          <p className="px-3 py-2 font-medium">Waiting for you</p>
          {alerts.length ? (
            alerts.map((a) => (
              <DropdownMenuItem key={a.id} onSelect={() => navigate(a.to)}>
                <span className="tint grid size-8 place-items-center rounded-lg">
                  <Icon icon={menuIcons[a.id] ?? menuIcons.orders} />
                </span>
                <span>
                  <strong className="tabular-nums">{a.n}</strong> {a.label}
                </span>
              </DropdownMenuItem>
            ))
          ) : (
            <p className="px-3 pb-4 text-muted-foreground">Nothing is waiting. Well done!</p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-12 px-2" aria-label="Your account">
            <Avatar name={me.name} color={color} />
            <span className="hidden max-w-40 text-left leading-tight md:block">
              <span className="block truncate">{me.name}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">{me.role.name}</span>
            </span>
            <Icon icon={ChevronDownIcon} className="text-xs" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64">
          <p className="px-3 py-2">
            {me.name}
            <span className="block text-xs text-muted-foreground">{me.email || me.mobile}</span>
          </p>
          <DropdownMenuItem onSelect={() => setPassword(true)}>
            <Icon icon={KeyRoundIcon} />
            Change password
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={signOut}>
            <Icon icon={LogOutIcon} />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={password} onOpenChange={setPassword}>
        <DialogContent title="Change your password" className="max-w-md">
          <RecordForm
            initial={{ old: "", password: "" }}
            label="Change password"
            fields={[
              { key: "old", label: "Password now", type: "password", wide: true },
              { key: "password", label: "New password", type: "password", wide: true, hint: "At least 8 characters. Mix letters and numbers." },
            ]}
            check={(v) => (v.password.length < 8 ? "Use at least 8 characters" : null)}
            onSave={async (v) => {
              const r = await changePassword(v.old, v.password);
              if (!r.error) {
                toast.success("Password changed");
                setPassword(false);
              }
              return r;
            }}
          />
        </DialogContent>
      </Dialog>
    </header>
  );
}

const NoAccess = ({ missing }) => (
  <Page title={missing ? "Page not found" : "Not part of your role"}>
    <Empty>{missing ? "This admin page does not exist." : "Your role cannot open this page. Ask a Super Admin if you need it."}</Empty>
  </Page>
);

/** Fetches new orders and messages while the panel is open, and says so when an order comes in. */
function useLive() {
  const navigate = useNavigate();
  useEffect(() => {
    let round = 0;
    const look = async () => {
      if (document.hidden) return;
      const known = new Set(useStore.getState().orders.map((o) => o.no));
      const r = await useStore.getState().refresh(++round % 12 === 0); // now and then everything, so deleted records go away too
      if (r.error) return;
      const fresh = useStore.getState().orders.filter((o) => !known.has(o.no));
      if (fresh.length && useStore.getState().me?.role)
        toast.success(fresh.length === 1 ? `New order ${fresh[0].no}` : `${fresh.length} new orders`, { duration: 10000, action: { label: "Open", onClick: () => navigate(fresh.length === 1 ? `/admin/orders?open=${fresh[0].no}` : "/admin/orders?status=pending") } });
    };
    const timer = setInterval(look, 45000);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

function Panel() {
  const { access, adminSlim: slim, setAdminSlim: setSlim, images } = useStore();
  const ownLogo = images.logo;
  const allowed = useCan();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  useLive();
  useEffect(() => {
    setMenu(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return (
    <div className={cn("transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none lg:grid", slim ? "lg:grid-cols-[4.75rem_minmax(0,1fr)]" : "lg:grid-cols-[16.5rem_minmax(0,1fr)]")}>
      <aside className="no-print sticky top-0 hidden h-dvh flex-col overflow-hidden border-r bg-card lg:flex">
        <Link to="/admin" className="relative flex h-16 shrink-0 items-center pl-4" aria-label="Admin dashboard">
          {/* The drawn logo keeps its mark in place. An uploaded one makes way for the mark. */}
          <span className={cn("shrink-0 whitespace-nowrap [&_.font-logo]:transition-opacity [&_.font-logo]:duration-200", fade, slim && (ownLogo ? "opacity-0" : "[&_.font-logo]:opacity-0"))}>
            <Logo />
          </span>
          {ownLogo && <LogoMark className={cn("absolute left-4", fade, !slim && "opacity-0")} />}
        </Link>
        <Nav slim={slim} />
      </aside>
      <Dialog open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" title="Menu">
          <Nav />
        </SheetContent>
      </Dialog>
      <div className="min-w-0">
        <TopBar openMenu={() => setMenu(true)} slim={slim} setSlim={setSlim} />
        <main className="min-h-[calc(100dvh-4rem)]">
          <Routes>
            <Route index element={<Dashboard />} />
            {Object.values(access ?? {})
              .flatMap((g) => Object.keys(g))
              .filter((m) => screens[m])
              .map((m) => {
                const Screen = screens[m];
                return <Route key={m} path={m} element={allowed(`${m}.view`) ? <Screen /> : <NoAccess />} />;
              })}
            <Route path="*" element={<NoAccess missing />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function Admin() {
  const me = useStore((s) => s.me);
  const { pathname, search } = useLocation();
  useSeo("Admin", undefined, { noindex: true });
  if (!me) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  if (!me.role) return <Navigate to="/account" replace />;
  return <Panel />;
}
