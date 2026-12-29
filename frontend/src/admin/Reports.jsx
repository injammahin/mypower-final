import { DownloadIcon } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Bars, TrendChart, perDay } from "./charts";
import { DataTable, Page, Panel } from "./shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { counts, orderStatuses, paymentStatuses } from "@/data/content";
import { sourceName } from "@/lib/analytics";
import { dayKey, downloadCsv, taka } from "@/lib/utils";
import { paidOf, reservedUnits, useStore } from "@/store";
import { useCatalog } from "@/store/catalog";

const DAY = 864e5;
const presets = [
  [7, "Last 7 days"],
  [30, "Last 30 days"],
  [90, "Last 90 days"],
];
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
/** Adds up `list` by key. `add` changes the running row. */
function group(list, key, start, add) {
  const map = new Map();
  for (const x of list) {
    const k = key(x);
    if (!map.has(k)) map.set(k, { id: k, ...start(x) });
    add(map.get(k), x);
  }
  return [...map.values()];
}

/** cols: [heading, value for the file, how to show it?, align right?] */
function Report({ title, file, rows, cols, chart }) {
  return (
    <Panel
      title={title}
      action={
        <Button variant="outline" size="sm" disabled={!rows.length} onClick={() => downloadCsv(`mypower-${file}.csv`, rows.map((r) => Object.fromEntries(cols.map(([h, v]) => [h, v(r)]))))}>
          <Icon icon={DownloadIcon} />
          CSV
        </Button>
      }
    >
      {rows.length > 0 && chart}
      <DataTable rows={rows} cols={cols.map(([h, v, show, right]) => [h, (r) => (show ? show(v(r), r) : v(r)), right])} />
    </Panel>
  );
}

export default function Reports() {
  const { orders, products, requests, branches, movements, settings } = useStore();
  const catalog = useCatalog();
  const [params, setParams] = useSearchParams();
  const today = dayKey();
  const from = params.get("from") || dayKey(Date.now() - 29 * DAY);
  const to = params.get("to") || today;
  const tab = params.get("tab") ?? "sales";
  const go = (patch) => setParams({ tab, from, to, ...patch }, { replace: true });
  const within = (iso) => dayKey(iso) >= from && dayKey(iso) <= to;

  const all = orders.filter((o) => within(o.createdAt));
  const live = all.filter(counts);
  const items = live.flatMap((o) => o.items);
  const gross = sum(live, (o) => o.totals.subtotal);
  const discounts = sum(live, (o) => o.totals.discount);
  const refunds = sum(all, (o) => paidOf(o).refunded);
  const byItem = (key, start) =>
    group(items, key, (i) => ({ ...start(i), units: 0, value: 0 }), (r, i) => {
      r.units += i.qty;
      r.value += i.price * i.qty;
    }).sort((a, b) => b.value - a.value);
  const topCategory = (slug) => catalog.category(catalog.category(slug)?.parent) ?? catalog.category(slug);

  const productRows = byItem((i) => i.pid, (i) => ({ name: i.name.en, left: sum(products.find((p) => p.id === i.pid)?.variants ?? [], (v) => v.stock) }));
  const categoryRows = byItem((i) => topCategory(i.category)?.slug ?? i.category, (i) => ({ name: topCategory(i.category)?.name.en ?? i.category }));
  const brandRows = byItem((i) => i.brand, (i) => ({ name: catalog.brand(i.brand)?.name ?? i.brand }));
  const lastMove = (sku) => movements.find((m) => m.sku === sku)?.at;
  const stockRows = products
    .filter((p) => p.status !== "archived")
    .flatMap((p) =>
      p.variants.map((v) => {
        const sold = sum(items.filter((i) => i.vid === v.id), (i) => i.qty);
        const last = lastMove(v.sku);
        return { id: v.id, sku: v.sku, name: p.name.en, free: v.stock, held: reservedUnits(orders, v.id), sold, value: v.stock * (v.sale ?? v.price), age: last ? Math.floor((Date.now() - new Date(last)) / DAY) : null };
      }),
    )
    .sort((a, b) => a.free - b.free);
  const branchRows = [...branches.map((b) => ({ id: b.id, name: b.name.en })), { id: null, name: "Not assigned" }]
    .map((b) => {
      const own = live.filter((o) => (o.branch ?? null) === b.id);
      return { ...b, orders: own.length, done: own.filter((o) => ["delivered", "completed"].includes(o.status)).length, value: sum(own, (o) => o.totals.total), stock: b.id ? sum(products.flatMap((p) => p.variants), (v) => v.at[b.id] ?? 0) : "" };
    })
    .filter((b) => b.id || b.orders);
  const firstOrder = new Map(orders.map((o) => [o.customer.mobile, o.createdAt])); // newest first, so the oldest wins
  const customerRows = group(live, (o) => o.customer.mobile, (o) => ({ name: o.customer.name, mobile: o.customer.mobile, orders: 0, value: 0 }), (r, o) => {
    r.orders += 1;
    r.value += o.totals.total;
  })
    .map((c) => ({ ...c, type: within(firstOrder.get(c.mobile)) && c.orders === 1 ? "New" : within(firstOrder.get(c.mobile)) ? "New, came back" : "Returning" }))
    .sort((a, b) => b.value - a.value);
  const leads = requests.filter((r) => ["enquiry", "emi"].includes(r.kind) && within(r.createdAt));
  const leadRows = group(leads, (r) => [r.source ? sourceName(r) : (r.channel ?? "Website"), r.source?.last?.campaign].filter(Boolean).join(" / "), () => ({ leads: 0, won: 0, orders: 0 }), (r, x) => {
    r.leads += 1;
    if (["converted", "completed"].includes(x.status)) r.won += 1;
  });
  for (const o of live.filter((x) => x.source)) {
    const id = [sourceName(o), o.source.last?.campaign].filter(Boolean).join(" / ");
    let row = leadRows.find((r) => r.id === id);
    if (!row) leadRows.push((row = { id, leads: 0, won: 0, orders: 0 }));
    row.orders += 1;
  }
  leadRows.sort((a, b) => b.leads + b.orders - a.leads - a.orders);
  const statusRows = Object.entries(orderStatuses).flatMap(([id, l]) => {
    const own = all.filter((o) => o.status === id);
    return own.length ? [{ id, name: l.en, orders: own.length, value: sum(own, (o) => o.totals.total) }] : [];
  });
  const payRows = Object.entries(paymentStatuses).flatMap(([id, l]) => {
    const own = all.filter((o) => o.payment.status === id);
    return own.length ? [{ id, name: l.en, orders: own.length, value: sum(own, (o) => paidOf(o).paid - paidOf(o).refunded) }] : [];
  });
  const money = (v) => taka(v);
  const sales = [
    ["Product", (r) => r.name],
    ["Units", (r) => r.units, null, true],
    ["Order value", (r) => r.value, money, true],
  ];
  return (
    <Page title="Reports" intro="Order value leaves out cancelled and returned orders. Days follow Bangladesh time.">
      <div className="mb-6 flex flex-wrap items-center gap-2.5">
        {presets.map(([n, l]) => {
          const start = dayKey(Date.now() - (n - 1) * DAY);
          const on = from === start && to === today;
          return (
            <Button key={n} size="sm" variant={on ? "default" : "outline"} aria-pressed={on} onClick={() => go({ from: start, to: today })}>
              {l}
            </Button>
          );
        })}
        <Input type="date" aria-label="From date" className="h-9 w-auto text-sm" value={from} max={to} onChange={(e) => e.target.value && go({ from: e.target.value })} />
        <span className="text-sm text-muted-foreground">to</span>
        <Input type="date" aria-label="To date" className="h-9 w-auto text-sm" value={to} min={from} max={today} onChange={(e) => e.target.value && go({ to: e.target.value })} />
      </div>
      <Tabs value={tab} onValueChange={(v) => go({ tab: v })}>
        <TabsList>
          {[
            ["sales", "Sales"],
            ["products", "Products"],
            ["groups", "Categories & brands"],
            ["stock", "Stock"],
            ["branches", "Branches"],
            ["customers", "Customers"],
            ["leads", "Marketing"],
          ].map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="sales" className="grid gap-5">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border lg:grid-cols-6">
            {[
              ["Orders", live.length],
              ["Products sold for", taka(gross)],
              ["Discounts", taka(discounts)],
              ["Delivery charges", taka(sum(live, (o) => o.totals.delivery ?? 0))],
              ["Refunds", taka(refunds)],
              ["Average order", taka(live.length ? sum(live, (o) => o.totals.total) / live.length : 0)],
            ].map(([a, b]) => (
              <div key={a} className="bg-card p-5">
                <dt className="text-sm text-muted-foreground">{a}</dt>
                <dd className="mt-1 text-xl tracking-tight">{b}</dd>
              </div>
            ))}
          </dl>
          <Panel title={(new Date(to) - new Date(from)) / DAY > 30 ? "Order value per week" : "Order value per day"}>
            <TrendChart days={perDay(live, from, to)} />
          </Panel>
          <div className="grid gap-5 xl:grid-cols-2">
            <Report title="By order status" file="orders-by-status" rows={statusRows} cols={[["Status", (r) => r.name], ["Orders", (r) => r.orders, null, true], ["Order value", (r) => r.value, money, true]]} />
            <Report title="By payment status" file="orders-by-payment" rows={payRows} cols={[["Payment", (r) => r.name], ["Orders", (r) => r.orders, null, true], ["Money received", (r) => r.value, money, true]]} />
          </div>
        </TabsContent>
        <TabsContent value="products">
          <Report title="Products sold" file="products" rows={productRows} chart={<Bars rows={productRows.slice(0, 6)} />} cols={[...sales, ["In stock now", (r) => r.left, null, true]]} />
        </TabsContent>
        <TabsContent value="groups" className="grid gap-5 xl:grid-cols-2">
          <Report title="Categories" file="categories" rows={categoryRows} chart={<Bars rows={categoryRows} />} cols={[["Category", (r) => r.name], ...sales.slice(1)]} />
          <Report title="Brands" file="brands" rows={brandRows} chart={<Bars rows={brandRows} />} cols={[["Brand", (r) => r.name], ...sales.slice(1)]} />
        </TabsContent>
        <TabsContent value="stock">
          <Report
            title={`Stock on hand. Low means ${settings.lowStock} or fewer.`}
            file="stock-report"
            rows={stockRows}
            cols={[
              ["SKU", (r) => r.sku, (v) => <span className="whitespace-nowrap text-sm">{v}</span>],
              ["Product", (r) => r.name],
              ["Available", (r) => r.free, (v) => <span className={v <= settings.lowStock ? "text-destructive" : ""}>{v}</span>, true],
              ["Reserved", (r) => r.held, null, true],
              ["Sold in period", (r) => r.sold, null, true],
              ["Days since last change", (r) => r.age ?? "", (v) => (v === "" ? "–" : v), true],
              ["Value at selling price", (r) => r.value, money, true],
            ]}
          />
        </TabsContent>
        <TabsContent value="branches">
          <Report
            title="Branches"
            file="branches"
            rows={branchRows}
            cols={[
              ["Branch", (r) => r.name],
              ["Orders", (r) => r.orders, null, true],
              ["Delivered or picked up", (r) => r.done, null, true],
              ["Units in stock", (r) => r.stock, null, true],
              ["Order value", (r) => r.value, money, true],
            ]}
          />
        </TabsContent>
        <TabsContent value="customers">
          <Report
            title={`${customerRows.length} customers, ${customerRows.filter((c) => c.type === "New").length} new`}
            file="customer-report"
            rows={customerRows}
            cols={[
              ["Customer", (r) => r.name],
              ["Mobile", (r) => r.mobile],
              ["Type", (r) => r.type],
              ["Orders", (r) => r.orders, null, true],
              ["Order value", (r) => r.value, money, true],
            ]}
          />
        </TabsContent>
        <TabsContent value="leads">
          <Report
            title="Messages, EMI requests and orders by source"
            file="marketing"
            rows={leadRows}
            cols={[
              ["Source / campaign", (r) => r.id],
              ["Messages and EMI", (r) => r.leads, null, true],
              ["Turned into a sale", (r) => r.won, null, true],
              ["Orders from this source", (r) => r.orders, null, true],
            ]}
          />
          <p className="mt-4 max-w-[70ch] text-sm text-muted-foreground">Sources come from links with utm_source and utm_campaign. A campaign is remembered for 30 days in the visitor's browser.</p>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
