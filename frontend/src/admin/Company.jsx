import { CheckIcon, CopyIcon, CreditCardIcon, DownloadIcon, LockIcon, PencilIcon, PlusIcon, Trash2Icon, UsersIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { RichField } from "./Editor";
import { menuIcons } from "./menu";
import { Busy, DataTable, DeleteIcon, Filters, ListEditor, On, Page, Panel, Pick, Search, StatusBadge, act, useCan } from "./shared";
import { ReadOnly } from "./Website";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, downloadCsv, formatDateTime, normalizeMobile, uid } from "@/lib/utils";
import { useStore } from "@/store";

const colors = ["teal", "blue", "green", "amber", "rose", "purple", "pink", "gold"];
export const RoleTag = ({ role }) => (
  <span className="tint inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium" style={{ "--c": `var(--c-${role?.color ?? "teal"})` }}>
    {role?.name ?? "No role"}
  </span>
);
export const Avatar = ({ name, color = "teal", className }) => (
  <span className={cn("tint grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold", className)} style={{ "--c": `var(--c-${color})` }} aria-hidden="true">
    {name
      .split(" ")
      .map((x) => x[0])
      .slice(0, 2)
      .join("")}
  </span>
);

// Team -------------------------------------------------------------------------------

export function Staff() {
  const { branches, roles, me } = useStore();
  const role = (id) => roles.find((r) => r.id === id);
  return (
    <ListEditor
      list="staff"
      title="Team"
      icon={UsersIcon}
      intro="People who can open this panel. Everyone signs in on the same page as customers, with their email or mobile and a password. Their role decides what they see."
      singular="Person"
      blank={{ name: "", email: "", mobile: "", password: "", role: roles.find((r) => !r.super)?.id ?? "", branches: [], active: true }}
      columns={[
        [
          "Name",
          (u) => (
            <span className="flex min-w-56 items-center gap-3">
              <Avatar name={u.name} color={role(u.role)?.color} />
              <span>
                <span className="block font-medium">
                  {u.name}
                  {u.id === me.id && " (you)"}
                </span>
                <span className="block text-sm text-muted-foreground">{u.email}</span>
              </span>
            </span>
          ),
        ],
        ["Role", (u) => <RoleTag role={role(u.role)} />],
        ["Branches", (u) => <span className="text-sm">{u.branches?.length ? branches.filter((b) => u.branches.includes(b.id)).map((b) => b.name.en).join(", ") : "All"}</span>],
        ["Last sign-in", (u) => <span className="whitespace-nowrap text-sm text-muted-foreground">{u.lastLogin ? formatDateTime(u.lastLogin) : "Never"}</span>],
        ["Can sign in", (u) => <On on={u.active} />],
      ]}
      fields={[
        { key: "name", label: "Full name" },
        { key: "role", label: "Role", options: roles.map((r) => ({ value: r.id, label: r.name })), hint: "Make and change roles on the Roles page" },
        { key: "email", label: "Email", type: "email", hint: "Used to sign in" },
        { key: "mobile", label: "Mobile (optional)", hint: "Can also be used to sign in" },
        { key: "password", label: "Password", type: "password", hint: "At least 6 characters. When editing, leave it empty to keep the old one." },
        { key: "active", label: "Can sign in", type: "switch" },
        { key: "branches", label: "Only these branches", type: "many", wide: true, hint: "Choose none to allow every branch. Limits which stock this person can change.", options: branches.map((b) => ({ value: b.id, label: b.name.en })) },
      ]}
      check={(u, all) => {
        if (!u.name.trim()) return "Add a name";
        if (!/^\S+@\S+\.\S+$/.test(u.email ?? "")) return "Add an email address";
        if (u.mobile && !normalizeMobile(u.mobile)) return "Enter an 11-digit mobile number";
        if (!all.some((x) => x.id === u.id) && !u.password) return "Choose a password";
        if (u.password && u.password.length < 6) return "Use at least 6 characters for the password";
      }}
    />
  );
}

// Roles ------------------------------------------------------------------------------

const count = (access, role) => Object.values(access).flatMap((g) => Object.keys(g)).filter((m) => role.super || role.permissions.includes(`${m}.view`)).length;

function RoleForm({ initial, onClose }) {
  const { access, roles, saveIn } = useStore();
  const [r, setR] = useState(initial);
  const [error, setError] = useState("");
  const has = (p) => r.permissions.includes(p);
  const setMany = (list, on) => {
    setError("");
    setR((x) => ({ ...x, permissions: on ? [...new Set([...x.permissions, ...list])] : x.permissions.filter((p) => !list.includes(p)) }));
  };
  const all = (m, actions) => Object.keys(actions).map((a) => `${m}.${a}`);
  const toggle = (m, a, actions) => {
    if (a === "view") return setMany(has(`${m}.view`) ? all(m, actions) : [`${m}.view`], !has(`${m}.view`)); // nobody can change what they cannot open
    const on = !has(`${m}.${a}`);
    setMany(on ? [`${m}.view`, `${m}.${a}`] : [`${m}.${a}`], on);
  };
  const seen = Object.entries(access).flatMap(([g, list]) => Object.entries(list).filter(([m]) => has(`${m}.view`)).map(([m, [label]]) => [g, m, label]));
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="grid content-start gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name of the role">
            <Input autoFocus value={r.name} placeholder="For example Delivery Manager" onChange={(e) => setR({ ...r, name: e.target.value })} />
          </Field>
          <Field label="What is it for? (optional)">
            <Input value={r.about ?? ""} placeholder="A short note for your team" onChange={(e) => setR({ ...r, about: e.target.value })} />
          </Field>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Colour</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {colors.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={r.color === c} aria-label={c} onClick={() => setR({ ...r, color: c })} className="grid size-9 place-items-center rounded-full border-2 border-card ring-1 ring-border" style={{ background: `var(--c-${c})` }}>
                  {r.color === c && <Icon icon={CheckIcon} className="text-sm text-card" />}
                </button>
              ))}
            </div>
          </div>
          <Field label="Copy the switches of another role">
            <Select
              value=""
              placeholder="Choose a role to start from"
              onValueChange={(id) => {
                const from = roles.find((x) => x.id === id);
                setR({ ...r, permissions: from.super ? Object.values(access).flatMap((g) => Object.entries(g).flatMap(([m, x]) => all(m, x[2]))) : [...from.permissions] });
              }}
              options={roles.map((x) => ({ value: x.id, label: x.name }))}
            />
          </Field>
        </div>
        <p className="text-sm text-muted-foreground">Switch a menu on to let this role open it. Then press what they may do there.</p>
        {Object.entries(access).map(([g, list]) => {
          const every = Object.entries(list).flatMap(([m, x]) => all(m, x[2]));
          const full = every.every(has);
          return (
            <section key={g} className="overflow-hidden rounded-xl border">
              <header className="flex items-center justify-between gap-3 bg-muted/70 px-4 py-2.5">
                <h3 className="text-sm font-semibold">{g}</h3>
                <Button size="sm" variant="ghost" className="h-8" onClick={() => setMany(every, !full)}>
                  {full ? "Switch all off" : "Allow all"}
                </Button>
              </header>
              {Object.entries(list).map(([m, [label, about, actions]]) => {
                const on = has(`${m}.view`);
                return (
                  <div key={m} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t px-4 py-3">
                    <label className="flex min-w-52 grow cursor-pointer items-center gap-3">
                      <Switch checked={on} onCheckedChange={() => toggle(m, "view", actions)} aria-label={`${label}: can open`} />
                      <Icon icon={menuIcons[m]} className={on ? "text-teal" : "text-muted-foreground"} />
                      <span>
                        <span className="block font-medium">{label}</span>
                        <span className="block text-xs text-muted-foreground">{about}</span>
                      </span>
                    </label>
                    <span className="flex flex-wrap gap-1.5">
                      {Object.entries(actions)
                        .filter(([a]) => a !== "view")
                        .map(([a, text]) => {
                          const yes = has(`${m}.${a}`);
                          return (
                            <button
                              key={a}
                              type="button"
                              aria-pressed={yes}
                              aria-label={`${label}: ${text}`}
                              onClick={() => toggle(m, a, actions)}
                              className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors", yes ? "tint border-transparent font-medium" : "border-input text-muted-foreground hover:border-foreground/40")}
                            >
                              {yes && <Icon icon={CheckIcon} />}
                              {text}
                            </button>
                          );
                        })}
                    </span>
                  </div>
                );
              })}
            </section>
          );
        })}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="sticky -bottom-6 -mx-6 flex justify-end gap-2 border-t bg-card px-6 py-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Busy
            onClick={async () => {
              if (!r.name.trim()) return setError("Give the role a name");
              if (!r.permissions.length) return setError("Switch on at least one menu");
              const res = await saveIn("roles", r);
              if (res.error) return setError(res.error);
              toast.success("Role saved. It works at once for everyone who has it.");
              onClose();
            }}
          >
            Save role
          </Busy>
        </div>
      </div>
      <aside className="hidden self-start rounded-xl border bg-muted/50 p-4 lg:sticky lg:top-0 lg:block">
        <p className="mb-3 text-sm font-medium">They will see</p>
        <ul className="grid gap-0.5 text-sm">
          <li className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <Icon icon={menuIcons.dashboard} className="text-teal" />
            Dashboard
          </li>
          {seen.map(([, m, label]) => (
            <li key={m} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
              <Icon icon={menuIcons[m]} className="text-teal" />
              {label}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

export function Roles() {
  const { roles, access, removeFrom } = useStore();
  const allowed = useCan();
  const [edit, setEdit] = useState(null);
  const total = Object.values(access).flatMap((g) => Object.keys(g)).length;
  const blank = { id: uid(), name: "", about: "", color: "blue", permissions: [] };
  return (
    <Page
      title="Roles"
      intro="A role is a set of switches: which menus a person sees, and what they can do in each. Give the role to people on the Team page."
      actions={
        allowed("roles.create") && (
          <Button onClick={() => setEdit(blank)}>
            <Icon icon={PlusIcon} />
            New role
          </Button>
        )
      }
    >
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {roles.map((r) => (
          <li key={r.id} className="lifted flex flex-col rounded-xl border bg-card p-5">
            <div className="flex items-start gap-3">
              <span className="tint grid size-11 shrink-0 place-items-center rounded-lg" style={{ "--c": `var(--c-${r.color})` }}>
                <Icon icon={r.super ? LockIcon : menuIcons.roles} className="text-lg" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-semibold">{r.name}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{r.about}</p>
              </div>
            </div>
            <div className="mt-5">
              <p className="mb-1.5 flex justify-between text-sm">
                <span className="text-muted-foreground">Menus they can open</span>
                <span className="tabular-nums">
                  {count(access, r)} of {total}
                </span>
              </p>
              <span className="block h-1.5 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full" style={{ width: `${(count(access, r) / total) * 100}%`, background: `var(--c-${r.color})` }} />
              </span>
            </div>
            <div className="mt-auto flex items-center gap-1 pt-5">
              <span className="mr-auto flex items-center gap-2 text-sm text-muted-foreground">
                <Icon icon={UsersIcon} />
                {r.people} {r.people === 1 ? "person" : "people"}
              </span>
              {r.super ? (
                <span className="text-sm text-muted-foreground">Always full access</span>
              ) : (
                <>
                  {allowed("roles.create") && (
                    <Button size="icon" variant="ghost" className="size-9" title="Copy" aria-label={`Copy ${r.name}`} onClick={() => setEdit({ ...r, id: uid(), name: `${r.name} copy` })}>
                      <Icon icon={CopyIcon} />
                    </Button>
                  )}
                  {allowed("roles.delete") && <DeleteIcon label={`Delete ${r.name}`} title={`Delete “${r.name}”?`} text="A role that people still have cannot be deleted." onYes={() => act(removeFrom("roles", r.id), "Role deleted")} />}
                  {allowed("roles.update") && (
                    <Button size="sm" variant="outline" onClick={() => setEdit(r)}>
                      <Icon icon={PencilIcon} />
                      Edit
                    </Button>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Dialog open={!!edit} onOpenChange={() => setEdit(null)}>
        {edit && (
          <DialogContent title={roles.some((r) => r.id === edit.id) ? `Edit ${edit.name}` : "New role"} className="max-w-5xl">
            <RoleForm key={edit.id} initial={{ ...edit, permissions: [...edit.permissions] }} onClose={() => setEdit(null)} />
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}

// Activity ---------------------------------------------------------------------------

const verbs = { update_status: "Changed the status of", create: "Added", update: "Changed", delete: "Deleted", status: "Changed the status of", sign_in: "Signed in", refund: "Refunded", payment: "Recorded a payment for", branch: "Assigned a branch to", adjust: "Changed stock of", transfer: "Moved stock of", clear: "Cleared", gateway: "Changed" };
/** "products.update" becomes "Changed". Unknown ones stay as they are. */
export const actionText = (a) => verbs[a.split(".").at(-1)] ?? a;

export function Audit() {
  const { audit, roles } = useStore();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const list = audit.filter((a) => (!role || a.role === role) && [a.who, a.action, actionText(a.action), a.target, a.detail].join(" ").toLowerCase().includes(q.toLowerCase()));
  return (
    <Page
      title="Activity log"
      intro="Every change made in this panel, with who made it. Nobody can edit this list."
      actions={
        <Button variant="outline" disabled={!list.length} onClick={() => downloadCsv("mypower-activity.csv", list.map((a) => ({ date: a.at, who: a.who, role: roles.find((r) => r.id === a.role)?.name ?? "", action: a.action, record: a.target, detail: a.detail })))}>
          <Icon icon={DownloadIcon} />
          Export CSV
        </Button>
      }
    >
      <Filters>
        <Search value={q} onChange={setQ} placeholder="Person, action or record" />
        <Pick label="Role" all="All roles" value={role} onChange={setRole} options={roles.map((r) => ({ value: r.id, label: r.name }))} />
      </Filters>
      <Panel>
        <DataTable
          rows={list.slice(0, 200)}
          empty="Nothing matches."
          cols={[
            ["When", (a) => <span className="whitespace-nowrap text-sm text-muted-foreground">{formatDateTime(a.at)}</span>],
            [
              "Who",
              (a) => (
                <span className="flex items-center gap-2.5 whitespace-nowrap text-sm">
                  <Avatar name={a.who} color={roles.find((r) => r.id === a.role)?.color} className="size-7 text-xs" />
                  {a.who}
                </span>
              ),
            ],
            [
              "What",
              (a) => (
                <span className="block min-w-60">
                  {actionText(a.action)} {a.action !== "admin.sign_in" && <strong>{a.target}</strong>}
                  {a.detail && <span className="block max-w-[60ch] break-words text-sm text-muted-foreground">{a.detail}</span>}
                </span>
              ),
            ],
          ]}
        />
      </Panel>
    </Page>
  );
}

// Settings ---------------------------------------------------------------------------

const Grid = ({ children }) => <div className="grid gap-5 p-5 sm:grid-cols-2">{children}</div>;

function GatewayPanel() {
  const { gateway, saveGateway } = useStore();
  const [f, setF] = useState({ mode: gateway.mode, storeId: gateway.storeId, password: "" });
  const modes = [
    ["practice", "Practice", "No real money. A test window opens instead of SSLCommerz."],
    ["sandbox", "SSLCommerz test", "The real SSLCommerz page with a sandbox store. No real money."],
    ["live", "Live", "Customers pay real money into your SSLCommerz account."],
  ];
  return (
    <Panel title="SSLCommerz account" action={<StatusBadge status={{ practice: "practice", sandbox: "test mode", live: "live" }[gateway.working]} tone={gateway.working === "live" ? "good" : "pending"} />}>
      <div className="grid gap-5 p-5">
        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Payment mode">
          {modes.map(([k, label, text]) => (
            <button key={k} type="button" role="radio" aria-checked={f.mode === k} onClick={() => setF({ ...f, mode: k })} className={cn("flex flex-col rounded-xl border p-4 text-left", f.mode === k ? "border-teal bg-accent" : "hover:border-foreground/30")}>
              <span className="flex items-center gap-2 font-medium">
                <Icon icon={CreditCardIcon} className={f.mode === k ? "text-teal" : "text-muted-foreground"} />
                {label}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">{text}</span>
            </button>
          ))}
        </div>
        {f.mode !== "practice" && (
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Store ID" hint="SSLCommerz sends this by email">
              <Input autoComplete="off" value={f.storeId} onChange={(e) => setF({ ...f, storeId: e.target.value.trim() })} />
            </Field>
            <Field label="Store password" hint={gateway.hasPassword ? "Saved. Type only to replace it." : "SSLCommerz sends this by email"}>
              <Input type="password" autoComplete="new-password" value={f.password} placeholder={gateway.hasPassword ? "••••••••" : ""} onChange={(e) => setF({ ...f, password: e.target.value })} />
            </Field>
          </div>
        )}
        <Busy className="justify-self-start" onClick={async () => (await act(saveGateway(f), "Payment account saved")) && setF((x) => ({ ...x, password: "" }))}>
          Save payment account
        </Busy>
      </div>
    </Panel>
  );
}

function Colours() {
  const { swatches, saveSetting } = useStore();
  const [rows, setRows] = useState(() => Object.entries(swatches).map(([en, x]) => ({ id: uid(), en, ...x })));
  const change = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <Panel title="Product colours">
      <div className="grid gap-3 p-5">
        <p className="text-sm text-muted-foreground">The colours you can choose for a product option. Renaming one does not change products that already use it.</p>
        {rows.map((r, i) => (
          <div key={r.id} className="flex items-center gap-2">
            <input type="color" aria-label={`Colour of ${r.en || "new colour"}`} value={r.hex} onChange={(e) => change(i, { hex: e.target.value })} className="h-11 w-14 shrink-0 rounded-lg border border-input bg-card p-1" />
            <Input aria-label="Name in English" placeholder="Name in English" value={r.en} onChange={(e) => change(i, { en: e.target.value })} />
            <Input aria-label="Name in Bangla" placeholder="Name in Bangla" value={r.bn} onChange={(e) => change(i, { bn: e.target.value })} />
            <Button size="icon" variant="ghost" className="hover:text-destructive" aria-label={`Remove ${r.en}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
              <Icon icon={Trash2Icon} />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setRows([...rows, { id: uid(), en: "", bn: "", hex: "#888888" }])}>
            <Icon icon={PlusIcon} />
            Add colour
          </Button>
          <Busy
            onClick={() => {
              const named = rows.filter((r) => r.en.trim());
              if (new Set(named.map((r) => r.en.trim())).size !== named.length) return void toast.error("Two colours have the same name");
              if (!named.length) return void toast.error("Keep at least one colour");
              return act(saveSetting("swatches", Object.fromEntries(named.map((r) => [r.en.trim(), { hex: r.hex, bn: r.bn.trim() || r.en.trim() }]))), "Colours saved");
            }}
          >
            Save colours
          </Busy>
        </div>
      </div>
    </Panel>
  );
}

export function Settings() {
  const { settings, saveSetting } = useStore();
  const mayEdit = useCan()("settings.update");
  const [s, setS] = useState(settings);
  const [tab, setTab] = useState("shop");
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const bind = (k) => ({ value: s[k] ?? "", onChange: (e) => set(k, e.target.value) });
  const changed = Object.keys(s).filter((k) => JSON.stringify(s[k]) !== JSON.stringify(settings[k]));
  const pair = (k, label, hint) =>
    ["en", "bn"].map((l) => (
      <Field key={k + l} label={`${label} (${l === "en" ? "English" : "Bangla"})`} hint={l === "en" ? hint : undefined}>
        <Input value={s[k]?.[l] ?? ""} onChange={(e) => set(k, { ...s[k], [l]: e.target.value })} />
      </Field>
    ));
  const number = (k, label, hint, extra) => (
    <Field label={label} hint={hint}>
      <Input type="number" min="0" {...extra} {...bind(k)} />
    </Field>
  );
  const toggle = (k, label, hint, standard = false) => (
    <label key={k} className="flex cursor-pointer items-center gap-3 self-start rounded-lg border bg-muted/50 px-4 py-3">
      <Switch checked={!!(s[k] ?? standard)} onCheckedChange={(v) => set(k, v)} />
      <span>
        {label}
        {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
  const save = async () => {
    const num = (v) => Math.max(0, +v || 0);
    const orEmpty = (v) => (v === "" || v == null ? "" : num(v));
    const months = [...new Set(String(s.emiMonths).split(/[^\d]+/).map(Number).filter((n) => n > 0 && n <= 60))].sort((a, b) => a - b);
    const stop = (message, at) => {
      setTab(at);
      toast.error(message);
    };
    if (!s.siteName?.en?.trim()) return stop("Add the name of the shop", "shop");
    if (!s.payCod && !s.payOnline && !s.payEmi) return stop("Keep at least one payment method on", "pay");
    if (s.payEmi && !months.length) return stop("Add at least one EMI length in months", "pay");
    const badLink = Object.entries(s.social).find(([, v]) => v && !/^https:\/\//.test(v));
    if (badLink) return stop(`Start the ${badLink[0]} link with https://`, "shop");
    if (s.ga4?.trim() && !/^G-[A-Z0-9]+$/i.test(s.ga4.trim())) return stop("A Google Analytics ID starts with G-", "track");
    if (s.pixel?.trim() && !/^\d{6,20}$/.test(s.pixel.trim())) return stop("A Meta Pixel ID has only numbers", "track");
    const next = {
      ...s,
      feeDhaka: num(s.feeDhaka),
      feeOutside: num(s.feeOutside),
      feeBattery: orEmpty(s.feeBattery),
      batteryAdvance: orEmpty(s.batteryAdvance),
      vat: orEmpty(s.vat),
      emiCharge: num(s.emiCharge),
      emiMonths: months.join(", "),
      lowStock: Math.floor(num(s.lowStock)),
      maxCompare: Math.min(4, Math.max(2, Math.floor(num(s.maxCompare)))),
      orderPrefix: (s.orderPrefix ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "MP",
      ga4: (s.ga4 ?? "").trim(),
      pixel: (s.pixel ?? "").trim(),
      searchConsole: (s.searchConsole ?? "").trim(),
    };
    // Only what changed is sent, so two people can work on different settings.
    const patch = Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(settings[k])));
    if (!Object.keys(patch).length) return setS(next);
    if (await act(saveSetting("settings", patch), "Settings saved")) setS(useStore.getState().settings);
  };
  return (
    <Page title="Settings" intro="Contact details, delivery fees, payment and EMI.">
      {!mayEdit && <ReadOnly />}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {[
            ["shop", "Shop & contact"],
            ["orders", "Delivery & orders"],
            ["pay", "Payment & EMI"],
            ["track", "Google & Facebook"],
            ["colours", "Colours"],
          ].map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>
        <fieldset disabled={!mayEdit}>
          <TabsContent value="shop" className="grid items-start gap-5 xl:grid-cols-2">
            <Panel title="Name and contact">
              <Grid>
                {pair("siteName", "Shop name")}
                <Field label="Phone and WhatsApp">
                  <Input {...bind("phone")} />
                </Field>
                <Field label="Email">
                  <Input type="email" {...bind("email")} />
                </Field>
                {pair("address", "Address")}
                {pair("hours", "Opening hours", "Empty: not shown")}
                {pair("notice", "Line at the very top of the website")}
              </Grid>
            </Panel>
            <div className="grid gap-5">
              <Panel title="Social media">
                <Grid>
                  {["facebook", "instagram", "youtube", "tiktok"].map((k) => (
                    <Field key={k} label={{ facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok" }[k]}>
                      <Input placeholder="https://" value={s.social[k] ?? ""} onChange={(e) => set("social", { ...s.social, [k]: e.target.value.trim() })} />
                    </Field>
                  ))}
                </Grid>
              </Panel>
              <Panel title="Help buttons on the website">
                <Grid>
                  {toggle("whatsapp", "WhatsApp button", "Bottom right of every page", true)}
                  {toggle("assistant", "Shop assistant", "Answers simple questions from your products and FAQs", true)}
                </Grid>
              </Panel>
            </div>
          </TabsContent>
          <TabsContent value="orders">
            <Panel title="Delivery and orders" className="max-w-4xl">
              <Grid>
                {number("feeDhaka", "Delivery inside Dhaka (৳)")}
                {number("feeOutside", "Delivery outside Dhaka (৳)")}
                {number("feeBattery", "Battery delivery (৳)", "Empty: your team tells the charge by phone")}
                {number("batteryAdvance", "Advance for a battery order (৳)", "Empty: no advance")}
                {number("vat", "VAT (%)", "Empty: no VAT is added", { step: "0.1" })}
                {number("lowStock", "Warn when stock is this low")}
                {number("maxCompare", "Products a customer can compare", "2 to 4", { min: "2", max: "4" })}
                <Field label="Order numbers start with" hint="For example MP-2027-000001">
                  <Input maxLength={6} {...bind("orderPrefix")} />
                </Field>
                {toggle("pickup", "Customers can collect from a branch")}
              </Grid>
            </Panel>
          </TabsContent>
          <TabsContent value="pay" className="grid items-start gap-5 xl:grid-cols-2">
            {mayEdit && <GatewayPanel />}
            <Panel title="Ways to pay">
              <Grid>
                {toggle("payCod", "Cash on delivery", "Not for batteries")}
                {toggle("payOnline", "SSLCommerz", "Card, bKash, Nagad, bank")}
                {toggle("payEmi", "EMI", "Batteries only")}
                <Field label="EMI lengths (months)" hint="Put commas between them">
                  <Input {...bind("emiMonths")} />
                </Field>
                {number("emiCharge", "EMI charge (%)", "Added in the EMI calculator", { step: "0.1" })}
                <span className="hidden sm:block" />
                {pair("emiPartner", "Bank or partner names", "Only after an agreement")}
                <RichField className="sm:col-span-2" label="Who can apply, and which papers are needed" value={s.emiNotes} onChange={(v) => set("emiNotes", v)} hint="Shown on the EMI page. Empty: not shown." />
              </Grid>
            </Panel>
          </TabsContent>
          <TabsContent value="track">
            <Panel title="Measuring visits" className="max-w-4xl">
              <Grid>
                <Field label="Google Analytics 4 ID" hint="Loads only after a visitor agrees">
                  <Input placeholder="G-XXXXXXXXXX" {...bind("ga4")} />
                </Field>
                <Field label="Meta (Facebook) Pixel ID" hint="Loads only after a visitor agrees">
                  <Input placeholder="123456789012345" {...bind("pixel")} />
                </Field>
                <Field label="Google Search Console code" hint="The content value of the verification tag">
                  <Input {...bind("searchConsole")} />
                </Field>
              </Grid>
            </Panel>
          </TabsContent>
          <TabsContent value="colours" className="max-w-3xl">
            <Colours />
          </TabsContent>
        </fieldset>
      </Tabs>
      {mayEdit && changed.length > 0 && (
        <div className="lifted sticky bottom-4 z-30 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal/40 bg-card px-5 py-3.5">
          <span>You have changes that are not saved.</span>
          <span className="flex gap-2">
            <Button variant="ghost" onClick={() => setS(settings)}>
              Undo changes
            </Button>
            <Busy onClick={save}>Save settings</Busy>
          </span>
        </div>
      )}
    </Page>
  );
}
