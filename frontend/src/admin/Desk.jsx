import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { DownloadIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Ask, Busy, DataTable, DeleteIcon, Empty, Facts, Filters, Page, Panel, Pick, RecordForm, Search, StatusBadge, act, orderTone, requestTone, useCan } from "./shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, SheetContent } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { counts, orderStatuses, requestStatuses } from "@/data/content";
import { sourceName } from "@/lib/analytics";
import { cn, dayKey, downloadCsv, formatDate, formatDateTime, normalizeMobile, taka } from "@/lib/utils";
import { useStore } from "@/store";

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const kindName = { enquiry: "Message", emi: "EMI request", warranty: "Registration", claim: "Claim" };
const channels = ["Website", "Phone", "WhatsApp", "Facebook", "Walk-in"].map((v) => ({ value: v, label: v }));
const priorities = ["low", "normal", "high"].map((v) => ({ value: v, label: cap(v) }));
const outcomes = ["Repair", "Replacement", "Refund", "No fault found"].map((v) => ({ value: v, label: v }));

function useParamState() {
  const [params, setParams] = useSearchParams();
  const get = (k) => params.get(k) ?? "";
  const patch = (k, v) => {
    const n = new URLSearchParams(params);
    v ? n.set(k, v) : n.delete(k);
    setParams(n, { replace: true });
  };
  const reset = (next = {}) => setParams(next, { replace: true });
  return [get, patch, reset];
}

function RequestPanel({ r, onClose }) {
  const { staff, branches, patchRequest, deleteRequest } = useStore();
  const own = (k) => r[k] ?? "";
  const [f, setF] = useState({
    status: r.status,
    assignee: own("assignee"),
    priority: r.priority ?? "normal",
    followUp: own("followUp"),
    partner: own("partner"),
    outcome: own("outcome"),
    decision: own("decision"),
    staffNote: own("staffNote"),
    reply: own("reply"),
  });
  const [error, setError] = useState("");
  const set = (k, v) => {
    setError("");
    setF({ ...f, [k]: v });
  };
  const bind = (k) => ({ value: f[k], onChange: (e) => set(k, e.target.value) });
  const team = staff.filter((u) => u.active);
  const module = ["warranty", "claim"].includes(r.kind) ? "warranty" : "requests";
  const allowed = useCan();
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    const patch = Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== (k === "priority" ? (r.priority ?? "normal") : own(k))));
    if (!Object.keys(patch).length) return onClose();
    setBusy(true);
    const result = await patchRequest(r.id, patch);
    setBusy(false);
    if (result.error) return setError(result.error);
    act(result, `${r.id} saved`);
    onClose();
  };
  return (
    <form noValidate onSubmit={save} className="grid grow content-start gap-6 overflow-y-auto p-5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={r.status} tone={requestTone(r.status)} />
        {r.demo && <StatusBadge status="demo" />}
        <span className="ml-auto text-sm text-muted-foreground">{formatDateTime(r.createdAt)}</span>
      </div>
      {(r.message || r.text || r.notes) && <p className="whitespace-pre-line rounded-lg bg-muted p-4">{r.message || r.text || r.notes}</p>}
      <Facts
        rows={[
          ["Name", r.name],
          [
            "Mobile",
            <a key="m" href={`tel:${r.mobile}`} className="text-teal underline underline-offset-4">
              {r.mobile}
            </a>,
          ],
          ["Product", r.product],
          ["Price", r.price ? taka(r.price) : ""],
          ["Down payment", r.down != null ? taka(r.down) : ""],
          ["Months", r.tenure],
          ["Problem", r.issue],
          ["Reference", r.ref],
          ["Serial number", r.serial],
          ["Invoice", r.invoice],
          ["Bought on", r.date ? formatDate(r.date) : ""],
          ["Branch", branches.find((b) => b.id === r.branch)?.name.en],
          ["Reached us by", r.channel],
          ["Campaign", r.source ? [sourceName(r), r.source.last?.campaign].filter(Boolean).join(", ") : ""],
          ["Resolved on", r.resolvedAt ? formatDate(r.resolvedAt) : ""],
        ]}
      />
      {r.file?.src && (
        <a href={r.file.src} download={r.file.name} className="w-fit">
          <img src={r.file.src} alt={`Photo from the customer: ${r.file.name}`} className="max-h-64 rounded-lg border object-contain" />
        </a>
      )}
      <Button asChild size="sm" variant="whatsapp" className="justify-self-start">
        <a href={`https://wa.me/88${r.mobile}?text=${encodeURIComponent(`Hello ${r.name}, this is MyPower about your request ${r.id}.`)}`} target="_blank" rel="noreferrer">
          <Icon icon={faWhatsapp} />
          Write on WhatsApp
        </a>
      </Button>
      <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        <Field label="Status">
          <Select value={f.status} onValueChange={(v) => set("status", v)} options={requestStatuses[r.kind].map((s) => ({ value: s, label: cap(s) }))} />
        </Field>
        <Field label="Person in charge">
          <Select value={f.assignee || "none"} onValueChange={(v) => set("assignee", v === "none" ? "" : v)} options={[{ value: "none", label: "Nobody yet" }, ...team.map((u) => ({ value: u.id, label: u.name }))]} />
        </Field>
        <Field label="Priority">
          <Select value={f.priority} onValueChange={(v) => set("priority", v)} options={priorities} />
        </Field>
        <Field label="Follow up on">
          <Input type="date" {...bind("followUp")} />
        </Field>
        {r.kind === "emi" && (
          <Field label="Financing partner" className="sm:col-span-2">
            <Input {...bind("partner")} />
          </Field>
        )}
        {r.kind === "claim" && (
          <Field label="Outcome" className="sm:col-span-2">
            <Select value={f.outcome || "none"} onValueChange={(v) => set("outcome", v === "none" ? "" : v)} options={[{ value: "none", label: "Not decided" }, ...outcomes]} />
          </Field>
        )}
        {r.kind !== "enquiry" && (
          <Field label="Decision and reason" hint={r.kind === "emi" ? "Mark a request approved only after the partner confirms it" : "Needed before you approve, reject or resolve"} className="sm:col-span-2">
            <Textarea rows={2} {...bind("decision")} />
          </Field>
        )}
        <Field label="Message to the customer" hint="They see this in their account" className="sm:col-span-2">
          <Textarea rows={2} {...bind("reply")} />
        </Field>
        <Field label="Staff note" hint="Only staff see this" className="sm:col-span-2">
          <Textarea rows={2} {...bind("staffNote")} />
        </Field>
        {error && (
          <p role="alert" className="text-destructive sm:col-span-2">
            {error}
          </p>
        )}
        {allowed(`${module}.update`) && (
          <Button type="submit" size="lg" className="sm:col-span-2" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        )}
        {allowed(`${module}.delete`) && (
          <Ask title={`Delete ${r.id}?`} onYes={async () => (await act(deleteRequest(r.id), `${r.id} deleted`)) && onClose()}>
            <Button variant="ghost" size="sm" className="justify-self-start text-destructive">
              Delete this request
            </Button>
          </Ask>
        )}
      </div>
    </form>
  );
}

/** One inbox with a tab per kind. Messages and EMI share a page, registrations and claims share another. */
function Inbox({ title, intro, kinds, actions }) {
  const { requests, staff } = useStore();
  const [get, patch, reset] = useParamState();
  const open = requests.find((r) => r.id === get("open") && kinds.includes(r.kind));
  const tab = kinds.includes(get("tab")) ? get("tab") : (open?.kind ?? kinds[0]);
  const today = dayKey();
  const list = requests.filter(
    (r) =>
      r.kind === tab &&
      (!get("status") || r.status === get("status")) &&
      (!get("staff") || r.assignee === get("staff")) &&
      [r.id, r.name, r.mobile, r.product, r.serial, r.invoice, r.ref, r.message, r.text].join(" ").toLowerCase().includes(get("q").toLowerCase()),
  );
  const csv = () =>
    downloadCsv(
      `mypower-${tab}.csv`,
      list.map((r) => ({
        id: r.id,
        date: r.createdAt,
        name: r.name,
        mobile: r.mobile,
        product: r.product ?? "",
        details: r.message ?? r.text ?? r.notes ?? "",
        serial: r.serial ?? "",
        status: r.status,
        decision: r.decision ?? "",
        channel: r.channel ?? "",
        source: sourceName(r),
        demo: !!r.demo,
      })),
    );
  return (
    <Page
      title={title}
      intro={intro}
      actions={
        <>
          <Button variant="outline" onClick={csv} disabled={!list.length}>
            <Icon icon={DownloadIcon} />
            Export CSV
          </Button>
          {actions}
        </>
      }
    >
      <Tabs
        value={tab}
        onValueChange={(v) => reset({ tab: v })}
      >
        <TabsList>
          {kinds.map((k) => (
            <TabsTrigger key={k} value={k}>
              {{ enquiry: "Messages", emi: "EMI requests", warranty: "Registrations", claim: "Claims" }[k]} ({requests.filter((r) => r.kind === k).length})
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={tab}>
          <Filters>
            <Search value={get("q")} onChange={(v) => patch("q", v)} placeholder={tab === "warranty" || tab === "claim" ? "Serial, mobile, product or invoice" : "Name, mobile, product or text"} />
            <Pick label="Status" all="All statuses" value={get("status")} onChange={(v) => patch("status", v)} options={requestStatuses[tab].map((s) => ({ value: s, label: cap(s) }))} />
            <Pick label="Person in charge" all="Anyone" value={get("staff")} onChange={(v) => patch("staff", v)} options={staff.map((u) => ({ value: u.id, label: u.name }))} />
          </Filters>
          <Panel>
            <DataTable
              rows={list}
              empty="Nothing here. New requests from the shop land on this page."
              cols={[
                [
                  "Reference",
                  (r) => (
                    <>
                      <button type="button" onClick={() => patch("open", r.id)} className="whitespace-nowrap text-teal underline-offset-4 hover:underline">
                        {r.id}
                      </button>
                      <span className="block whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(r.createdAt)}</span>
                    </>
                  ),
                ],
                [
                  "Customer",
                  (r) => (
                    <span className="whitespace-nowrap">
                      {r.name}
                      <span className="block text-sm text-muted-foreground">{r.mobile}</span>
                    </span>
                  ),
                ],
                [
                  "Details",
                  (r) => (
                    <span className="block min-w-60 max-w-[52ch] text-sm">
                      {r.product && <span className="block text-base">{r.product}</span>}
                      <span className="text-muted-foreground">
                        {r.kind === "emi" ? `${r.tenure} months, ${taka(r.down)} down` : r.kind === "warranty" ? `Serial ${r.serial}` : r.kind === "claim" ? `${r.issue}. ${r.text}` : r.message}
                      </span>
                    </span>
                  ),
                ],
                [
                  "Follow up",
                  (r) => <span className={cn("whitespace-nowrap text-sm", r.followUp && r.followUp <= today && !["closed", "converted", "resolved"].includes(r.status) && "text-destructive")}>{r.followUp ? formatDate(r.followUp) : "–"}</span>,
                ],
                ["Priority", (r) => <span className={cn("text-sm", r.priority === "high" && "text-destructive")}>{cap(r.priority ?? "normal")}</span>],
                ["Status", (r) => <StatusBadge status={r.status} tone={requestTone(r.status)} />],
              ]}
            />
          </Panel>
        </TabsContent>
      </Tabs>
      <Dialog open={!!open} onOpenChange={() => patch("open", "")}>
        {open && (
          <SheetContent title={`${kindName[open.kind]} ${open.id}`} className="w-[min(100%,36rem)]">
            <RequestPanel key={open.id} r={open} onClose={() => patch("open", "")} />
          </SheetContent>
        )}
      </Dialog>
    </Page>
  );
}

export function Requests() {
  const addRequest = useStore((s) => s.addRequest);
  const allowed = useCan();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Inbox
        title="Messages & EMI"
        intro="An EMI request is not an approval. Only the financing partner can approve it."
        kinds={["enquiry", "emi"]}
        actions={
          allowed("requests.update") && (
            <Button onClick={() => setAdding(true)}>
              <Icon icon={PlusIcon} />
              Add message
            </Button>
          )
        }
      />
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent title="Add a message" description="For people who called, visited or wrote on WhatsApp or Facebook.">
          <RecordForm
            initial={{ name: "", mobile: "", channel: "Phone", product: "", message: "" }}
            label="Save message"
            fields={[
              { key: "name", label: "Name" },
              { key: "mobile", label: "Mobile number" },
              { key: "channel", label: "Reached us by", options: channels },
              { key: "product", label: "Product (optional)" },
              { key: "message", label: "What they asked", type: "area", wide: true },
            ]}
            check={(r) => (!r.name.trim() || !r.message.trim() ? "Add a name and what they asked" : !normalizeMobile(r.mobile) ? "Enter an 11-digit mobile number" : null)}
            onSave={async (r) => {
              const saved = await addRequest("enquiry", { ...r, mobile: normalizeMobile(r.mobile), source: null });
              if (await act(saved, `Saved as ${saved.id}`)) setAdding(false);
              return saved;
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

export const Warranty = () => <Inbox title="Warranty" intro="Check the serial number and invoice before you approve a registration or a claim." kinds={["warranty", "claim"]} />;

export function Customers() {
  const { orders, requests, customers, patchCustomer } = useStore();
  const [password, setPassword] = useState("");
  const allowed = useCan();
  const [get, patch] = useParamState();
  const map = new Map();
  const at = (mobile, c) => map.get(mobile) ?? map.set(mobile, { mobile, name: "", email: "", district: "", orders: [], requests: [], ...c }).get(mobile);
  for (const o of orders) {
    const c = at(o.customer.mobile, { name: o.customer.name, email: o.customer.email, demo: o.demo });
    c.district ||= o.address?.district ?? "";
    c.orders.push(o);
  }
  for (const r of requests) at(r.mobile, { name: r.name, demo: r.demo }).requests.push(r);
  for (const p of customers) Object.assign(at(p.mobile), { account: p, consent: p.consent, last: p.joined, ...(p.name ? { name: p.name } : {}), ...(p.email ? { email: p.email } : {}) });
  const all = [...map.values()].map((c) => ({ ...c, id: c.mobile, value: c.orders.filter(counts).reduce((n, o) => n + o.totals.total, 0), last: c.orders[0]?.createdAt ?? c.requests[0]?.createdAt ?? c.last }));
  const list = all.filter((c) => [c.name, c.mobile, c.district].join(" ").toLowerCase().includes(get("q").toLowerCase())).sort((a, b) => b.value - a.value);
  const open = all.find((c) => c.mobile === get("open"));
  const csv = () => downloadCsv("mypower-customers.csv", list.map((c) => ({ name: c.name, mobile: c.mobile, email: c.email, district: c.district, orders: c.orders.length, order_value: c.value, agreed_to_offers: !!c.consent, last_activity: c.last ?? "", demo: !!c.demo })));
  return (
    <Page
      title="Customers"
      intro="Everyone who ordered, wrote to us or made an account."
      actions={
        <Button variant="outline" onClick={csv} disabled={!list.length}>
          <Icon icon={DownloadIcon} />
          Export CSV
        </Button>
      }
    >
      <Filters>
        <Search value={get("q")} onChange={(v) => patch("q", v)} placeholder="Name, mobile or district" />
      </Filters>
      <Panel>
        <DataTable
          rows={list}
          empty="No customers match."
          cols={[
            [
              "Name",
              (c) => (
                <button type="button" onClick={() => patch("open", c.mobile)} className="whitespace-nowrap text-teal underline-offset-4 hover:underline">
                  {c.name || "No name yet"}
                </button>
              ),
            ],
            ["Mobile", (c) => c.mobile],
            ["District", (c) => c.district || "–"],
            ["Offers by message", (c) => <span className="text-sm">{c.consent ? "Agreed" : "Not agreed"}</span>],
            ["Last activity", (c) => <span className="whitespace-nowrap text-sm">{c.last ? formatDateTime(c.last) : "–"}</span>],
            ["Requests", (c) => c.requests.length, true],
            ["Orders", (c) => c.orders.length, true],
            ["Order value", (c) => taka(c.value), true],
          ]}
        />
      </Panel>
      <Dialog open={!!open} onOpenChange={() => patch("open", "")}>
        {open && (
          <SheetContent title={open.name || open.mobile} className="w-[min(100%,36rem)]">
            <div className="grid grow content-start gap-6 overflow-y-auto p-5">
              <Facts
                rows={[
                  ["Mobile", <a key="m" href={`tel:${open.mobile}`} className="text-teal underline underline-offset-4">{open.mobile}</a>],
                  ["Email", open.email],
                  ["District", open.district],
                  ["Account", open.account ? (open.account.active ? "Yes" : "Blocked") : "No, orders as a guest"],
                  ["Offers by message", open.consent ? "Agreed" : "Not agreed. Do not send offers."],
                  ["Order value", taka(open.value)],
                ]}
              />
              {open.account && allowed("customers.update") && (
                <section className="grid gap-3 rounded-xl border bg-muted/50 p-4">
                  <h3 className="text-base">Help with their account</h3>
                  <Field label="New password" hint="If they forgot it: set one here, then tell them by phone. At least 6 characters.">
                    <Input autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Busy size="sm" disabled={password.length < 6} onClick={async () => (await act(patchCustomer(open.account.id, { password }), "New password set")) && setPassword("")}>
                      Set password
                    </Busy>
                    <Busy size="sm" variant={open.account.active ? "destructive" : "outline"} onClick={() => act(patchCustomer(open.account.id, { active: !open.account.active }), open.account.active ? "They can no longer sign in" : "They can sign in again")}>
                      {open.account.active ? "Block sign-in" : "Allow sign-in again"}
                    </Busy>
                  </div>
                </section>
              )}
              <section className="border-t pt-5">
                <h3 className="mb-2 text-base">Orders</h3>
                {open.orders.length ? (
                  <ul>
                    {open.orders.map((o) => (
                      <li key={o.no} className="flex items-center justify-between gap-3 border-b py-2.5">
                        <span>
                          {allowed("orders.view") ? (
                            <Link to={`/admin/orders?open=${o.no}`} className="text-teal underline-offset-4 hover:underline">
                              {o.no}
                            </Link>
                          ) : (
                            o.no
                          )}
                          <span className="block text-sm text-muted-foreground">{formatDate(o.createdAt)}</span>
                        </span>
                        <StatusBadge status={orderStatuses[o.status].en} tone={orderTone(o.status)} className="ml-auto" />
                        <span className="tabular-nums">{taka(o.totals.total)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No orders yet.</p>
                )}
              </section>
              <section className="border-t pt-5">
                <h3 className="mb-2 text-base">Messages and warranty</h3>
                {open.requests.length ? (
                  <ul>
                    {open.requests.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-3 border-b py-2.5">
                        <span>
                          {kindName[r.kind]} {r.id}
                          <span className="block text-sm text-muted-foreground">{[formatDate(r.createdAt), r.product].filter(Boolean).join(", ")}</span>
                        </span>
                        <StatusBadge status={r.status} tone={requestTone(r.status)} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">Nothing yet.</p>
                )}
              </section>
            </div>
          </SheetContent>
        )}
      </Dialog>
    </Page>
  );
}

export function Reviews() {
  const { reviews, products, setReview, deleteReview } = useStore();
  const allowed = useCan();
  const [get, patch] = useParamState();
  const list = reviews.filter((r) => !get("status") || r.status === get("status"));
  return (
    <Page title="Reviews" intro="A review appears in the shop only after you approve it. Reject spam and private details, not honest criticism.">
      <Filters>
        <Pick label="Status" all="All reviews" value={get("status")} onChange={(v) => patch("status", v)} options={["pending", "approved", "rejected"].map((s) => ({ value: s, label: cap(s) }))} />
      </Filters>
      <Panel>
        {list.length ? (
          <ul>
            {list.map((r) => (
              <li key={r.id} className="grid gap-4 border-b p-5 last:border-0 sm:grid-cols-[1fr_auto]">
                <div>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-gold" aria-label={`${r.stars} of 5 stars`}>
                      {"★".repeat(r.stars)}
                      {"☆".repeat(5 - r.stars)}
                    </span>
                    {r.name}
                    <StatusBadge status={r.status} tone={r.status === "approved" ? "good" : r.status === "rejected" ? "bad" : "pending"} />
                  </p>
                  <p className="mt-2 max-w-[70ch]">{r.text}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {products.find((p) => p.id === r.pid)?.name.en ?? "Deleted product"}, {formatDate(r.at)}
                  </p>
                </div>
                <div className="flex gap-2 self-start">
                  {allowed("reviews.update") && r.status !== "approved" && (
                    <Busy size="sm" onClick={() => act(setReview(r.id, "approved"), "Now visible in the shop")}>
                      Approve
                    </Busy>
                  )}
                  {allowed("reviews.update") && r.status !== "rejected" && (
                    <Busy size="sm" variant="outline" onClick={() => act(setReview(r.id, "rejected"), "Not shown in the shop")}>
                      Reject
                    </Busy>
                  )}
                  {allowed("reviews.delete") && <DeleteIcon label="Delete review" title="Delete this review?" onYes={() => act(deleteReview(r.id), "Review deleted")} />}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No reviews here.</Empty>
        )}
      </Panel>
    </Page>
  );
}
