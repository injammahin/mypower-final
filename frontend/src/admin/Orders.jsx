import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { DownloadIcon, PrinterIcon } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Busy, Empty, Facts, Filters, Page, Panel, Pick, Search, StatusBadge, act, orderTone, payTone, useCan } from "./shared";
import { Button } from "@/components/ui/button";
import { Dialog, SheetContent } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Table, Td, Th } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { nextStatuses, orderStatuses, paymentMethods, paymentStatuses, reasonNeeded } from "@/data/content";
import { sourceName } from "@/lib/analytics";
import { dayKey, downloadCsv, formatDateTime, taka } from "@/lib/utils";
import { paidOf, useStore } from "@/store";

const verbs = {
  confirmed: "Confirm order",
  processing: "Start processing",
  ready: "Ready to send",
  shipped: "Mark shipped",
  delivered: "Mark delivered",
  pickup: "Ready for pickup",
  completed: "Mark picked up",
  cancelled: "Cancel order",
  return_requested: "Start a return",
  returned: "Accept return",
};
const payWays = ["Cash", "bKash", "Nagad", "Card", "Bank transfer"].map((v) => ({ value: v, label: v }));

/** The message staff send by hand. */
const message = (o) =>
  ({
    pending: `we received your MyPower order ${o.no}. We are calling you to confirm it.`,
    confirmed: `your MyPower order ${o.no} is confirmed.`,
    shipped: `your MyPower order ${o.no} is on its way.${o.courier?.name ? ` Courier: ${[o.courier.name, o.courier.code].filter(Boolean).join(", ")}.` : ""}`,
    pickup: `your MyPower order ${o.no} is ready. You can collect it from our branch.`,
    delivered: `your MyPower order ${o.no} was delivered. Thank you.`,
  })[o.status] ?? `your MyPower order ${o.no} is now: ${orderStatuses[o.status].en}.`;

const Block = ({ title, children }) => (
  <section className="border-t pt-5">
    <h3 className="mb-3 text-base">{title}</h3>
    {children}
  </section>
);

function MoneyForm({ order, refund }) {
  const { recordPayment, refundOrder } = useStore();
  const { paid, refunded } = paidOf(order);
  const most = refund ? paid - refunded : order.totals.total - paid + refunded;
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ amount: "", method: "Cash", ref: "", reason: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (most <= 0) return null;
  if (!open)
    return (
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setF({ ...f, amount: String(most) });
          setOpen(true);
        }}
      >
        {refund ? "Refund" : "Record payment"}
      </Button>
    );
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <form
      noValidate
      className="grid w-full grid-cols-2 gap-3 rounded-lg border p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const data = { amount: Math.round(+f.amount), ref: f.ref.trim() };
        const r = await (refund ? refundOrder(order.no, { ...data, reason: f.reason }) : recordPayment(order.no, { ...data, method: f.method }));
        setBusy(false);
        if (r.error) return setError(r.error);
        toast.success(refund ? "Refund recorded" : "Payment recorded");
        setOpen(false);
      }}
    >
      <Field label="Amount (৳)">
        <Input type="number" min="1" max={most} {...bind("amount")} />
      </Field>
      {refund ? (
        <Field label="Reason">
          <Input {...bind("reason")} />
        </Field>
      ) : (
        <Field label="Paid by">
          <Select value={f.method} onValueChange={(method) => setF({ ...f, method })} options={payWays} />
        </Field>
      )}
      <Field label="Transaction number (optional)" className="col-span-2">
        <Input {...bind("ref")} />
      </Field>
      {error && (
        <p role="alert" className="col-span-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="sm" disabled={busy}>
        {refund ? "Record refund" : "Save payment"}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </form>
  );
}

function OrderPanel({ order }) {
  const { branches, staff, setOrderStatus, assignBranch, patchOrder } = useStore();
  const allowed = useCan();
  const mayUpdate = allowed("orders.update");
  const [ask, setAsk] = useState(null); // the status that still needs a reason
  const [reason, setReason] = useState("");
  const pay = order.payment;
  const { paid, refunded } = paidOf(order);
  const moves = nextStatuses(order).filter((s) => allowed(reasonNeeded.includes(s) ? "orders.cancel" : "orders.update"));
  const move = async (status, note) => {
    if (await act(setOrderStatus(order.no, status, note), ["cancelled", "returned"].includes(status) ? "Saved. The stock is back." : `Order is now: ${orderStatuses[status].en}`)) {
      setAsk(null);
      setReason("");
    }
  };
  const note = (key, props) => <Input key={order.no + key} defaultValue={order.courier?.[key] ?? ""} disabled={!mayUpdate} onBlur={(e) => e.target.value !== (order.courier?.[key] ?? "") && act(patchOrder(order.no, { courier: { ...order.courier, [key]: e.target.value.trim() } }), "Courier saved")} {...props} />;
  return (
    <div className="grid grow content-start gap-6 overflow-y-auto p-5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={orderStatuses[order.status].en} tone={orderTone(order.status)} />
        <StatusBadge status={paymentStatuses[pay.status]?.en ?? pay.status} tone={payTone(pay.status)} />
        {order.fulfilment === "pickup" && <StatusBadge status="pickup" />}
        {order.demo && <StatusBadge status="demo" />}
        <span className="ml-auto text-sm text-muted-foreground">{formatDateTime(order.createdAt)}</span>
      </div>
      {moves.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {moves.map((s) => (
            <Busy key={s} variant={reasonNeeded.includes(s) ? "destructive" : "default"} onClick={() => (reasonNeeded.includes(s) ? setAsk(s) : move(s))}>
              {order.status === "return_requested" && s !== "returned" ? "Decline return" : verbs[s]}
            </Busy>
          ))}
        </div>
      )}
      {ask && (
        <form
          className="grid gap-3 rounded-lg border p-4"
          onSubmit={(e) => e.preventDefault()}
        >
          <Field label={`Reason: ${verbs[ask].toLowerCase()}`} hint="Saved with the order and in the audit log">
            <Textarea autoFocus rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <Busy size="sm" variant="destructive" disabled={!reason.trim()} onClick={() => move(ask, reason)}>
              {verbs[ask]}
            </Busy>
            <Button size="sm" variant="ghost" onClick={() => setAsk(null)}>
              Go back
            </Button>
          </div>
        </form>
      )}

      <Block title="Customer">
        <Facts
          rows={[
            ["Name", order.customer.name],
            [
              "Mobile",
              <a key="m" href={`tel:${order.customer.mobile}`} className="text-teal underline underline-offset-4">
                {order.customer.mobile}
              </a>,
            ],
            ["Email", order.customer.email],
            ["Address", order.address ? [order.address.line, order.address.area, order.address.district].filter(Boolean).join(", ") : "Collects from a branch"],
            ["Note", order.note],
            ["Came from", sourceName(order)],
          ]}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild size="sm" variant="whatsapp">
            <a href={`https://wa.me/88${order.customer.mobile}?text=${encodeURIComponent(`Hello ${order.customer.name}, ${message(order)}`)}`} target="_blank" rel="noreferrer">
              <Icon icon={faWhatsapp} />
              Send update
            </a>
          </Button>
          {!order.demo && (
            <Button asChild size="sm" variant="outline">
              <Link to={`/order/${order.no}`} target="_blank">
                <Icon icon={PrinterIcon} />
                Invoice
              </Link>
            </Button>
          )}
        </div>
      </Block>

      <Block title="Items">
        <ul>
          {order.items.map((i) => (
            <li key={i.vid} className="flex justify-between gap-4 border-b py-2.5 first:pt-0">
              <span>
                {i.name.en}
                <span className="block text-sm text-muted-foreground">
                  {[i.sku, ...Object.values(i.options ?? {}).filter(Boolean)].join(", ")} × {i.qty}
                </span>
              </span>
              <span className="tabular-nums">{taka(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 grid gap-1.5 text-sm">
          {[
            ["Subtotal", taka(order.totals.subtotal)],
            order.totals.discount > 0 && [`Discount${order.totals.coupon ? ` (${order.totals.coupon})` : ""}`, `−${taka(order.totals.discount)}`],
            order.totals.vat > 0 && [`VAT ${order.totals.vatRate}%`, taka(order.totals.vat)],
            ["Delivery", order.totals.batteryByPhone ? `${order.totals.delivery ? `${taka(order.totals.delivery)} + ` : ""}battery by phone` : taka(order.totals.delivery ?? 0)],
            ["Total", taka(order.totals.total)],
          ]
            .filter(Boolean)
            .map(([a, b]) => (
              <div key={a} className="flex justify-between last:border-t last:pt-2 last:text-lg">
                <dt>{a}</dt>
                <dd className="tabular-nums">{b}</dd>
              </div>
            ))}
        </dl>
      </Block>

      <Block title="Payment">
        <Facts
          rows={[
            ["Method", paymentMethods[pay.method]?.en],
            ["EMI months", pay.months],
            ["Received", taka(paid)],
            ["Refunded", refunded ? taka(refunded) : ""],
            ["Advance asked", order.totals.advance ? taka(order.totals.advance) : ""],
          ]}
        />
        {pay.log?.length > 0 && (
          <ul className="mt-3 text-sm">
            {pay.log.map((x, i) => (
              <li key={i} className="flex justify-between gap-4 border-t py-2">
                <span>
                  {x.type === "refund" ? "Refund" : "Received"}: {[x.method, x.ref].filter(Boolean).join(", ")}
                  <span className="block text-muted-foreground">{[formatDateTime(x.at), x.who].filter(Boolean).join(", ")}</span>
                </span>
                <span className="tabular-nums">{x.type === "refund" ? `−${taka(x.amount)}` : taka(x.amount)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {mayUpdate && !["cancelled", "returned"].includes(order.status) && <MoneyForm order={order} />}
          {allowed("orders.cancel") && <MoneyForm order={order} refund />}
        </div>
      </Block>

      <Block title="Handling">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Supplying branch">
            <Select
              disabled={!mayUpdate}
              value={order.branch ?? ""}
              placeholder="Choose a branch"
              onValueChange={(b) => act(assignBranch(order.no, b), "Branch assigned")}
              options={branches.filter((b) => b.active).map((b) => ({ value: b.id, label: b.name.en }))}
            />
          </Field>
          <Field label="Person in charge">
            <Select
              disabled={!mayUpdate}
              value={order.assignee ?? "none"}
              onValueChange={(v) => act(patchOrder(order.no, { assignee: v === "none" ? null : v }), "Saved")}
              options={[{ value: "none", label: "Nobody yet" }, ...staff.filter((u) => u.active).map((u) => ({ value: u.id, label: u.name }))]}
            />
          </Field>
          {order.fulfilment !== "pickup" && (
            <>
              <Field label="Courier">{note("name", { placeholder: "Courier name" })}</Field>
              <Field label="Tracking number">{note("code")}</Field>
            </>
          )}
          <Field label="Staff note" className="sm:col-span-2">
            <Textarea
              key={order.no}
              rows={3}
              defaultValue={order.staffNote}
              disabled={!mayUpdate}
              placeholder="Only staff see this"
              onBlur={(e) => e.target.value !== (order.staffNote ?? "") && act(patchOrder(order.no, { staffNote: e.target.value }), "Note saved")}
            />
          </Field>
        </div>
      </Block>

      <Block title="History">
        <ul className="grid gap-3 text-sm">
          {order.history.map((h, i) => (
            <li key={i} className="flex justify-between gap-4">
              <span>
                {orderStatuses[h.status].en}
                {(h.note || h.who) && <span className="block text-muted-foreground">{[h.note, h.who].filter(Boolean).join(". ")}</span>}
              </span>
              <span className="shrink-0 text-muted-foreground">{formatDateTime(h.at)}</span>
            </li>
          ))}
        </ul>
      </Block>
    </div>
  );
}

export default function Orders() {
  const { orders, branches, staff } = useStore();
  const [params, setParams] = useSearchParams();
  const get = (k) => params.get(k) ?? "";
  const patch = (k, v) => {
    const n = new URLSearchParams(params);
    v ? n.set(k, v) : n.delete(k);
    setParams(n, { replace: true });
  };
  const list = orders.filter((o) => {
    const day = dayKey(o.createdAt);
    return (
      (!get("status") || o.status === get("status")) &&
      (!get("payment") || o.payment.status === get("payment")) &&
      (!get("branch") || (get("branch") === "none" ? !o.branch : o.branch === get("branch"))) &&
      (!get("staff") || o.assignee === get("staff")) &&
      (!get("from") || day >= get("from")) &&
      (!get("to") || day <= get("to")) &&
      [o.no, o.customer.name, o.customer.mobile, o.address?.district, ...o.items.map((i) => i.sku)].join(" ").toLowerCase().includes(get("q").toLowerCase())
    );
  });
  const order = orders.find((o) => o.no === get("open"));
  const branchName = (id) => branches.find((b) => b.id === id)?.name.en ?? "";
  const csv = () =>
    downloadCsv(
      "mypower-orders.csv",
      list.map((o) => ({
        order: o.no,
        date: o.createdAt,
        customer: o.customer.name,
        mobile: o.customer.mobile,
        district: o.address?.district ?? "",
        items: o.items.map((i) => `${i.sku} x${i.qty}`).join("; "),
        subtotal: o.totals.subtotal,
        discount: o.totals.discount,
        delivery: o.totals.delivery ?? 0,
        total: o.totals.total,
        payment: o.payment.method,
        payment_status: o.payment.status,
        status: o.status,
        branch: branchName(o.branch),
        source: sourceName(o),
        demo: !!o.demo,
      })),
    );
  const opts = (o) => Object.entries(o).map(([value, l]) => ({ value, label: l.en }));
  return (
    <Page
      title="Orders"
      actions={
        <Button variant="outline" onClick={csv} disabled={!list.length}>
          <Icon icon={DownloadIcon} />
          Export CSV
        </Button>
      }
    >
      <Filters>
        <Search value={get("q")} onChange={(v) => patch("q", v)} placeholder="Order, name, mobile, SKU or district" />
        <Pick label="Status" all="All statuses" value={get("status")} onChange={(v) => patch("status", v)} options={opts(orderStatuses)} />
        <Pick label="Payment" all="Any payment" value={get("payment")} onChange={(v) => patch("payment", v)} options={opts(paymentStatuses)} />
        <Pick label="Branch" all="Any branch" value={get("branch")} onChange={(v) => patch("branch", v)} options={[{ value: "none", label: "Not assigned" }, ...branches.map((b) => ({ value: b.id, label: b.name.en }))]} />
        <Pick label="Person in charge" all="Anyone" value={get("staff")} onChange={(v) => patch("staff", v)} options={staff.map((u) => ({ value: u.id, label: u.name }))} />
        <Input type="date" aria-label="From date" className="h-10 w-auto text-sm" value={get("from")} onChange={(e) => patch("from", e.target.value)} />
        <Input type="date" aria-label="To date" className="h-10 w-auto text-sm" value={get("to")} onChange={(e) => patch("to", e.target.value)} />
        {[...params.keys()].some((k) => k !== "open") && (
          <Button variant="ghost" size="sm" onClick={() => setParams({}, { replace: true })}>
            Clear
          </Button>
        )}
      </Filters>
      <Panel>
        {list.length ? (
          <Table>
            <thead>
              <tr>
                {["Order", "Customer", "Items", "Payment", "Branch", "Status"].map((h) => (
                  <Th key={h}>{h}</Th>
                ))}
                <Th className="text-right">Total</Th>
              </tr>
            </thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.no} className="hover:bg-muted/60">
                  <Td>
                    <button type="button" className="whitespace-nowrap text-teal underline-offset-4 hover:underline" onClick={() => patch("open", o.no)}>
                      {o.no}
                    </button>
                    <span className="block whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(o.createdAt)}</span>
                  </Td>
                  <Td className="whitespace-nowrap">
                    {o.customer.name}
                    <span className="block text-sm text-muted-foreground">{o.address?.district ?? "Pickup"}</span>
                  </Td>
                  <Td className="min-w-52 text-sm">{o.items.map((i) => `${i.name.en} × ${i.qty}`).join(", ")}</Td>
                  <Td className="whitespace-nowrap text-sm">
                    {paymentMethods[o.payment.method]?.en}
                    <span className="block text-muted-foreground">{paymentStatuses[o.payment.status]?.en}</span>
                  </Td>
                  <Td className="whitespace-nowrap text-sm">{branchName(o.branch) || <span className="text-muted-foreground">Not assigned</span>}</Td>
                  <Td>
                    <StatusBadge status={orderStatuses[o.status].en} tone={orderTone(o.status)} />
                  </Td>
                  <Td className="text-right tabular-nums">{taka(o.totals.total)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>No orders match. Change the search or filters.</Empty>
        )}
      </Panel>
      <Dialog open={!!order} onOpenChange={() => patch("open", "")}>
        {order && (
          <SheetContent title={order.no} className="w-[min(100%,38rem)]">
            <OrderPanel key={order.no} order={order} />
          </SheetContent>
        )}
      </Dialog>
    </Page>
  );
}
