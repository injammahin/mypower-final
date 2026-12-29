import { DownloadIcon } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { DataTable, Empty, Filters, Page, Panel, Pick, Search, act, useCan } from "./shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Table, Td, Th } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, downloadCsv, formatDateTime } from "@/lib/utils";
import { mayTouch, reservedUnits, useStore } from "@/store";

const reasons = ["Stock received", "Damaged", "Count correction", "Customer return"];
const optionText = (v) => Object.values(v.options).filter(Boolean).join(", ");

function StockForm({ row, onClose }) {
  const store = useStore();
  const { branches, adjustStock, transferStock } = store;
  const own = branches.filter((b) => mayTouch(store, b.id));
  const [mode, setMode] = useState("receive");
  const [f, setF] = useState({ branch: own.some((b) => b.id === row.branch.id) ? row.branch.id : (own[0]?.id ?? ""), to: "", qty: "", reason: "Count correction", note: "" });
  const [error, setError] = useState("");
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const have = row.v.at[f.branch] ?? 0;
  const qty = Math.trunc(+f.qty) || 0;
  const after = mode === "receive" ? have + qty : mode === "transfer" ? have - qty : have + qty;
  const names = (list) => list.map((b) => ({ value: b.id, label: b.name.en }));
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (mode === "receive" && !(qty > 0)) return setError("Enter how many units arrived");
    setBusy(true);
    const result = await (mode === "transfer"
        ? transferStock(row.v.id, f.branch, f.to, qty)
        : adjustStock(row.v.id, f.branch, qty, mode === "receive" ? "Stock received" : f.reason, f.note.trim()));
    setBusy(false);
    if (result.error) return setError(result.error);
    act(result, "Stock updated");
    onClose();
  };
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <Tabs
        value={mode}
        onValueChange={(m) => {
          setMode(m);
          setError("");
        }}
      >
        <TabsList>
          <TabsTrigger value="receive">Receive</TabsTrigger>
          <TabsTrigger value="adjust">Adjust</TabsTrigger>
          {branches.length > 1 && <TabsTrigger value="transfer">Transfer</TabsTrigger>}
        </TabsList>
      </Tabs>
      <Field label={mode === "transfer" ? "From branch" : "Branch"}>
        <Select value={f.branch} onValueChange={(branch) => setF({ ...f, branch })} options={names(own)} />
      </Field>
      {mode === "transfer" && (
        <Field label="To branch">
          <Select value={f.to} placeholder="Choose" onValueChange={(to) => setF({ ...f, to })} options={names(branches.filter((b) => b.id !== f.branch))} />
        </Field>
      )}
      <Field label={mode === "adjust" ? "Change" : "Quantity"} hint={qty && after >= 0 ? `${have} now, ${after} after` : `${have} now${mode === "adjust" ? ". Use a minus sign to remove units." : ""}`} error={error}>
        <Input autoFocus type="number" step="1" placeholder={mode === "adjust" ? "+10 or -2" : "10"} {...bind("qty")} />
      </Field>
      {mode === "adjust" && (
        <Field label="Reason">
          <Select value={f.reason} onValueChange={(reason) => setF({ ...f, reason })} options={reasons.slice(1).map((v) => ({ value: v, label: v }))} />
        </Field>
      )}
      {mode !== "transfer" && (
        <Field label="Reference or note (optional)">
          <Input placeholder="Supplier invoice number" {...bind("note")} />
        </Field>
      )}
      <Button type="submit" size="lg" disabled={busy}>{busy ? "Saving…" : "Update stock"}</Button>
    </form>
  );
}

export default function Inventory() {
  const { products, movements, settings, branches, orders } = useStore();
  const allowed = useCan();
  const [params, setParams] = useSearchParams();
  const [edit, setEdit] = useState(null);
  const get = (k) => params.get(k) ?? "";
  const patch = (k, v) => {
    const n = new URLSearchParams(params);
    v ? n.set(k, v) : n.delete(k);
    setParams(n, { replace: true });
  };
  const branchName = (id) => branches.find((b) => b.id === id)?.name.en ?? id;
  const term = get("q").toLowerCase();
  const rows = products
    .filter((p) => p.status !== "archived")
    .flatMap((p) =>
      p.variants.flatMap((v) =>
        branches
          .filter((b) => (!get("branch") || b.id === get("branch")) && (b.active || v.at[b.id]))
          .map((branch) => ({ id: v.id + branch.id, p, v, branch, free: v.at[branch.id] ?? 0, held: reservedUnits(orders, v.id, branch.id) })),
      ),
    )
    .filter((r) => [r.p.name.en, r.v.sku, optionText(r.v)].join(" ").toLowerCase().includes(term))
    .filter((r) => ({ low: r.free <= settings.lowStock, out: !r.free })[get("state")] ?? true);
  const ledger = movements.filter((m) => (!get("branch") || m.branch === get("branch")) && (m.sku + m.reason).toLowerCase().includes(term));
  const csv = () =>
    downloadCsv(
      "mypower-stock.csv",
      rows.map((r) => ({ sku: r.v.sku, product: r.p.name.en, option: optionText(r.v), branch: r.branch.name.en, available: r.free, reserved: r.held, on_hand: r.free + r.held, alert_at: settings.lowStock })),
    );
  const ledgerCsv = () =>
    downloadCsv(
      "mypower-stock-movements.csv",
      ledger.map((m) => ({ date: m.at, sku: m.sku, branch: branchName(m.branch), change: m.delta, reason: m.reason, by: m.who ?? "" })),
    );
  return (
    <Page title="Stock" intro="Available units can be sold now. Reserved units belong to orders that have not been sent yet.">
      <Filters>
        <Search value={get("q")} onChange={(v) => patch("q", v)} placeholder="SKU or product" />
        {branches.length > 1 && <Pick label="Branch" all="All branches" value={get("branch")} onChange={(v) => patch("branch", v)} options={branches.map((b) => ({ value: b.id, label: b.name.en }))} />}
        <Pick
          label="Stock level"
          all="Any level"
          value={get("state")}
          onChange={(v) => patch("state", v)}
          options={[
            { value: "low", label: `${settings.lowStock} or fewer` },
            { value: "out", label: "Sold out" },
          ]}
        />
      </Filters>
      <Tabs defaultValue="now">
        <TabsList>
          <TabsTrigger value="now">Stock now</TabsTrigger>
          <TabsTrigger value="ledger">Movements ({ledger.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="now">
          <Panel
            title={`${rows.length} ${rows.length === 1 ? "row" : "rows"}`}
            action={
              <Button variant="outline" size="sm" onClick={csv} disabled={!rows.length}>
                <Icon icon={DownloadIcon} />
                Export CSV
              </Button>
            }
          >
            {rows.length ? (
              <Table>
                <thead>
                  <tr>
                    <Th>SKU</Th>
                    <Th>Product</Th>
                    <Th>Branch</Th>
                    <Th className="text-right">Available</Th>
                    <Th className="text-right">Reserved</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/60">
                      <Td className="whitespace-nowrap text-sm">{r.v.sku}</Td>
                      <Td className="min-w-48">
                        {r.p.name.en}
                        <span className="block text-sm text-muted-foreground">{optionText(r.v)}</span>
                      </Td>
                      <Td className="whitespace-nowrap text-sm">{r.branch.name.en}</Td>
                      <Td className={cn("text-right tabular-nums", r.free <= settings.lowStock && "text-destructive")}>
                        {r.free}
                        {r.free <= settings.lowStock && <span className="block text-xs">{r.free ? "low" : "sold out"}</span>}
                      </Td>
                      <Td className="text-right tabular-nums text-muted-foreground">{r.held}</Td>
                      <Td className="text-right">
                        {allowed("inventory.update") && (
                          <Button size="sm" variant="outline" onClick={() => setEdit(r)}>
                            Update
                          </Button>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <Empty>Nothing matches.</Empty>
            )}
          </Panel>
        </TabsContent>
        <TabsContent value="ledger">
          <Panel
            title="Every change, newest first"
            action={
              <Button variant="outline" size="sm" onClick={ledgerCsv} disabled={!ledger.length}>
                <Icon icon={DownloadIcon} />
                Export CSV
              </Button>
            }
          >
            <DataTable
              rows={ledger.slice(0, 200)}
              empty="Orders, returns and adjustments are listed here."
              cols={[
                ["When", (m) => <span className="whitespace-nowrap text-sm">{formatDateTime(m.at)}</span>],
                ["SKU", (m) => <span className="whitespace-nowrap text-sm">{m.sku}</span>],
                ["Reason", (m) => m.reason],
                ["Branch", (m) => branchName(m.branch)],
                ["By", (m) => <span className="text-sm text-muted-foreground">{m.who}</span>],
                ["Change", (m) => <span className={m.delta < 0 ? "text-destructive" : "text-success"}>{m.delta > 0 ? `+${m.delta}` : `−${-m.delta}`}</span>, true],
              ]}
            />
          </Panel>
        </TabsContent>
      </Tabs>
      <Dialog open={!!edit} onOpenChange={() => setEdit(null)}>
        {edit && (
          <DialogContent title={edit.v.sku} description={[edit.p.name.en, optionText(edit.v)].filter(Boolean).join(", ")}>
            <StockForm row={edit} onClose={() => setEdit(null)} />
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}
