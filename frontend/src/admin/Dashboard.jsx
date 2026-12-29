import { ArrowRightIcon, CheckIcon, CircleIcon, ImagePlusIcon, PackagePlusIcon, PhoneCallIcon, ShieldAlertIcon, TicketPlusIcon, UserPlusIcon, WalletIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { actionText } from "./Company";
import { Bars, TrendChart, perDay } from "./charts";
import { menuIcons } from "./menu";
import { DataTable, Page, Panel, StatusBadge, orderTone, requestTone, useCan } from "./shared";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { counts, orderStatuses } from "@/data/content";
import { cn, dayKey, formatDateTime, taka } from "@/lib/utils";
import { paidOf, useStore } from "@/store";
import { useCatalog } from "@/store/catalog";

const kinds = { enquiry: "Message", emi: "EMI", warranty: "Registration", claim: "Claim" };
const All = ({ to, children }) => (
  <Link to={to} className="flex items-center gap-1.5 text-sm font-medium text-teal hover:underline">
    {children}
    <Icon icon={ArrowRightIcon} className="text-xs" />
  </Link>
);

/** Things to finish before the shop opens. Each one disappears from the list when it is done. */
function Checklist() {
  const { weak, images, gateway, pages, products, staff } = useStore();
  const allowed = useCan();
  const [open, setOpen] = useState(true);
  const samples = products.filter((p) => p.sample).length;
  const drafts = pages.filter((p) => p.status === "review").length;
  const steps = [
    [true, !weak, "Choose a stronger password", "Press your name at the top right, then “Change password”.", null],
    [allowed("media.create"), !!images.logo, "Upload your logo", "The website uses a drawn logo until then.", "/admin/media"],
    [allowed("products.update"), !samples, `Check ${samples} sample ${samples === 1 ? "product" : "products"}`, "Their names, photos and prices are examples.", "/admin/products"],
    [allowed("pages.update"), !drafts, `Approve ${drafts} ${drafts === 1 ? "page" : "pages"}`, "Terms and policies still say “Draft text for review”.", "/admin/pages"],
    [allowed("settings.update"), gateway?.working === "live", "Connect SSLCommerz", "Payments are for practice until you add your store ID.", "/admin/settings"],
    [allowed("staff.create"), staff.length > 1, "Add your team", "Give each person their own sign-in and role.", "/admin/staff"],
  ].filter(([mine]) => mine);
  const done = steps.filter(([, ok]) => ok).length;
  if (!open || done === steps.length) return null;
  return (
    <Panel
      className="mb-5"
      title="Get the shop ready"
      action={
        <span className="flex items-center gap-3 text-sm text-muted-foreground">
          {done} of {steps.length} done
          <Button variant="ghost" size="icon" className="size-8" aria-label="Hide for now" onClick={() => setOpen(false)}>
            <Icon icon={XIcon} />
          </Button>
        </span>
      }
    >
      <ul className="grid gap-x-6 p-3 md:grid-cols-2 xl:grid-cols-3">
        {steps.map(([, ok, title, text, to]) => {
          const body = (
            <>
              <Icon icon={ok ? CheckIcon : title.includes("password") ? ShieldAlertIcon : CircleIcon} className={cn("mt-1 shrink-0", ok ? "text-success" : title.includes("password") ? "text-destructive" : "text-muted-foreground")} />
              <span>
                <span className={cn("block font-medium", ok && "text-muted-foreground line-through")}>{ok ? title.replace(/ 0 /, " ") : title}</span>
                {!ok && <span className="block text-sm text-muted-foreground">{text}</span>}
              </span>
            </>
          );
          return <li key={title}>{to && !ok ? <Link to={to} className="flex gap-3 rounded-lg px-3 py-2.5 hover:bg-muted">{body}</Link> : <div className="flex gap-3 px-3 py-2.5">{body}</div>}</li>;
        })}
      </ul>
    </Panel>
  );
}

export default function Dashboard() {
  const { me, orders, products, requests, settings, audit, branches } = useStore();
  const catalog = useCatalog();
  const allowed = useCan();
  const live = orders.filter(counts);
  const today = dayKey();
  const yesterday = dayKey(Date.now() - 864e5);
  const from = dayKey(Date.now() - 29 * 864e5);
  const recent = live.filter((o) => dayKey(o.createdAt) >= from);
  const received = recent.reduce((n, o) => n + paidOf(o).paid - paidOf(o).refunded, 0);
  const isNew = (r) => ["new", "submitted"].includes(r.status);
  const low = products
    .filter((p) => p.status === "published")
    .flatMap((p) => p.variants.filter((v) => v.stock <= settings.lowStock).map((v) => ({ id: v.id, p, v })))
    .sort((a, b) => a.v.stock - b.v.stock);
  const openClaims = requests.filter((r) => r.kind === "claim" && !["resolved", "rejected", "closed"].includes(r.status));
  const byCategory = catalog.all
    .filter((c) => !c.parent)
    .map((c) => ({ name: c.name.en, value: recent.flatMap((o) => o.items).filter((i) => i.category === c.slug || catalog.category(i.category)?.parent === c.slug).reduce((n, i) => n + i.price * i.qty, 0) }))
    .sort((a, b) => b.value - a.value);
  const onDay = (day) => orders.filter((o) => dayKey(o.createdAt) === day).length;
  const waiting = orders.filter((o) => o.status === "pending").length;
  const kpis = [
    ["orders.view", "Orders today", onDay(today), `${onDay(yesterday)} yesterday`, `/admin/orders?from=${today}`, menuIcons.orders, "teal"],
    ["orders.view", "Waiting for a call", waiting, waiting ? "Call to confirm them" : "All called", "/admin/orders?status=pending", PhoneCallIcon, "amber"],
    ["orders.view", "Money received", taka(received), "Last 30 days", "/admin/orders?payment=paid", WalletIcon, "green"],
    ["requests.view", "New messages", requests.filter((r) => ["enquiry", "emi"].includes(r.kind) && isNew(r)).length, "Questions and EMI", "/admin/requests", menuIcons.requests, "blue"],
    ["inventory.view", "Low stock", low.length, `${settings.lowStock} or fewer left`, "/admin/inventory?state=low", menuIcons.inventory, "rose"],
    ["warranty.view", "Open claims", openClaims.length, "Warranty", "/admin/warranty", menuIcons.warranty, "purple"],
  ].filter(([permission]) => allowed(permission));
  const quick = [
    ["products.create", "Add a product", "/admin/products?new=1", PackagePlusIcon],
    ["coupons.create", "Make a coupon", "/admin/coupons", TicketPlusIcon],
    ["home.update", "Change the home page", "/admin/home", menuIcons.home],
    ["texts.update", "Change words", "/admin/texts", menuIcons.texts],
    ["media.create", "Upload photos", "/admin/media", ImagePlusIcon],
    ["staff.create", "Add a person", "/admin/staff", UserPlusIcon],
  ].filter(([permission]) => allowed(permission));
  const inbox = requests.filter((r) => allowed(["warranty", "claim"].includes(r.kind) ? "warranty.view" : "requests.view"));
  const seesSales = allowed("orders.view") || allowed("reports.view");
  const hour = +new Date().toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Dhaka" });
  const greeting = hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <Page>
      <section className="hello lifted relative mb-5 overflow-hidden rounded-xl p-6 sm:p-8">
        <p className="text-sm text-white/75">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Dhaka" })}</p>
        <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
          {greeting}, {me.name.split(" ")[0]}
        </h1>
        <p className="mt-1.5 max-w-[56ch] text-white/80">
          {allowed("orders.view") ? (waiting ? `${waiting} ${waiting === 1 ? "order is" : "orders are"} waiting for a call.` : "No orders are waiting. You are up to date.") : `You are signed in as ${me.role.name}.`}
        </p>
        {quick.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
            {quick.map(([, label, to, icon]) => (
              <Link key={label} to={to} className="flex items-center gap-2.5 rounded-lg border border-white/20 bg-white/10 px-3 py-2.5 sm:px-4 text-sm font-medium transition-colors hover:bg-white/20">
                <Icon icon={icon} className="text-base" />
                {label}
              </Link>
            ))}
          </div>
        )}
      </section>
      <Checklist />
      {kpis.length > 0 && (
        <div className={cn("mb-5 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3", kpis.length > 3 && "2xl:grid-cols-6")}>
          {kpis.map(([, label, value, note, to, icon, color]) => (
            <Link key={label} to={to} className="lifted group rounded-xl border bg-card p-4 transition-colors hover:border-teal/60 sm:p-5">
              <span className="flex items-center justify-between">
                <span className="tint grid size-10 place-items-center rounded-lg" style={{ "--c": `var(--c-${color})` }}>
                  <Icon icon={icon} className="text-lg" />
                </span>
                <Icon icon={ArrowRightIcon} className="text-sm text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
              <span className="mt-4 block text-2xl font-semibold tracking-tight">{value}</span>
              <span className="mt-0.5 block text-sm font-medium">{label}</span>
              <span className="block text-sm text-muted-foreground">{note}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        {seesSales && (
          <>
            <Panel title="Order value per day, last 30 days">
              <TrendChart days={perDay(recent, from, today)} />
            </Panel>
            <Panel title="Order value by category, last 30 days">
              <Bars rows={byCategory} />
            </Panel>
          </>
        )}
        {allowed("orders.view") && (
          <Panel title="Latest orders" action={<All to="/admin/orders">All orders</All>}>
            <DataTable
              rows={orders.slice(0, 7)}
              empty="Orders placed in the shop show up here."
              cols={[
                [
                  "Order",
                  (o) => (
                    <>
                      <Link to={`/admin/orders?open=${o.no}`} className="whitespace-nowrap font-medium text-teal underline-offset-4 hover:underline">
                        {o.no}
                      </Link>
                      <span className="block whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(o.createdAt)}</span>
                    </>
                  ),
                ],
                ["Customer", (o) => <span className="whitespace-nowrap">{o.customer.name}</span>],
                ["Status", (o) => <StatusBadge status={orderStatuses[o.status].en} tone={orderTone(o.status)} />],
                ["Total", (o) => taka(o.totals.total), true],
              ]}
            />
          </Panel>
        )}
        {allowed("inventory.view") && (
          <Panel title="Low stock" action={<All to="/admin/inventory?state=low">All low stock</All>}>
            <DataTable
              rows={low.slice(0, 7)}
              empty={`Every option has more than ${settings.lowStock} units.`}
              cols={[
                [
                  "Option",
                  ({ p, v }) => (
                    <>
                      <span className="text-sm">{p.name.en}</span>
                      <span className="block text-sm text-muted-foreground">{v.sku}</span>
                    </>
                  ),
                ],
                ["Branch", ({ v }) => <span className="whitespace-nowrap text-sm text-muted-foreground">{branches.filter((b) => v.at[b.id]).map((b) => b.name.en).join(", ") || "None"}</span>],
                ["Left", ({ v }) => <span className={cn("font-medium", !v.stock && "text-destructive")}>{v.stock}</span>, true],
              ]}
            />
          </Panel>
        )}
        {inbox.length > 0 && (
          <Panel title="Latest messages and requests" action={allowed("requests.view") && <All to="/admin/requests">All messages</All>}>
            <DataTable
              rows={inbox.slice(0, 6)}
              cols={[
                [
                  "Request",
                  (r) => (
                    <>
                      <Link to={`/admin/${["warranty", "claim"].includes(r.kind) ? "warranty" : "requests"}?open=${r.id}`} className="whitespace-nowrap font-medium text-teal underline-offset-4 hover:underline">
                        {r.id}
                      </Link>
                      <span className="block text-sm text-muted-foreground">{kinds[r.kind]}</span>
                    </>
                  ),
                ],
                ["From", (r) => <span className="whitespace-nowrap">{r.name}</span>],
                ["About", (r) => <span className="line-clamp-2 min-w-40 text-sm">{r.message || r.text || r.product}</span>],
                ["Status", (r) => <StatusBadge status={r.status} tone={requestTone(r.status)} />],
              ]}
            />
          </Panel>
        )}
        {allowed("audit.view") && (
          <Panel title="Recent activity" action={<All to="/admin/audit">All activity</All>}>
            <DataTable
              rows={audit.slice(0, 6)}
              empty="Every change made here is written down."
              cols={[
                [
                  "What",
                  (a) => (
                    <>
                      <span className="text-sm">{actionText(a.action)}</span>
                      <span className="block text-sm text-muted-foreground">{a.target}</span>
                    </>
                  ),
                ],
                [
                  "By",
                  (a) => (
                    <span className="text-sm">
                      {a.who}
                      <span className="block text-muted-foreground">{formatDateTime(a.at)}</span>
                    </span>
                  ),
                ],
              ]}
            />
          </Panel>
        )}
      </div>
      {seesSales && (
        <p className="mt-5 max-w-[80ch] text-sm text-muted-foreground">
          Order value leaves out cancelled and returned orders. Money received is what customers paid for orders of the last 30 days, minus refunds. Days follow Bangladesh time.
        </p>
      )}
    </Page>
  );
}
