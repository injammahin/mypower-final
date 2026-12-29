import { useState } from "react";
import { toast } from "sonner";
import { ArrowDownIcon, ArrowUpIcon, InboxIcon, Loader2Icon, PencilIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { RichField } from "./Editor";
import { PhotoInput } from "./Photos";
import { Button } from "@/components/ui/button";
import { Checkbox, Switch } from "@/components/ui/controls";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Badge, Table, Td, Th } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { cn, uid } from "@/lib/utils";
import { can, useStore } from "@/store";

export const useCan = () => {
  const s = useStore();
  return (permission) => can(s, permission);
};

/** Waits for the server, then shows what it answered. Resolves to true when the change was saved. */
export async function act(result, message) {
  const r = await result;
  if (r?.error) {
    toast.error(r.error);
    return false;
  }
  if (message) toast.success(message);
  return true;
}

/** A button that shows it is working until `onClick` has finished, so nobody has to press twice. */
export function Busy({ onClick, children, disabled, ...props }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      {...props}
      disabled={busy || disabled}
      onClick={async (e) => {
        setBusy(true);
        await onClick(e);
        setBusy(false);
      }}
    >
      {busy && <Icon icon={Loader2Icon} className="animate-spin" />}
      {children}
    </Button>
  );
}

/** Asks "are you sure?" before `onYes`. The child is the button that opens the question. */
export function Ask({ title, text = "This cannot be undone.", yes = "Yes, delete", onYes, children }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent title={title} description={text} className="max-w-md">
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            No, keep it
          </Button>
          <Busy
            variant="destructive"
            onClick={async () => {
              await onYes();
              setOpen(false);
            }}
          >
            {yes}
          </Busy>
        </div>
      </DialogContent>
    </Dialog>
  );
}
export const DeleteIcon = ({ label, title, text, onYes }) => (
  <Ask title={title} text={text} onYes={onYes}>
    <Button variant="ghost" size="icon" className="size-9 hover:text-destructive" aria-label={label} title="Delete">
      <Icon icon={Trash2Icon} />
    </Button>
  </Ask>
);
export const orderTone = (status) =>
  ({ pending: "pending", delivered: "good", completed: "good", cancelled: "bad", returned: "bad", return_requested: "bad" })[status] ?? "info";
export const payTone = (status) => ({ paid: "good", refunded: "bad", partially_refunded: "bad", partial: "info" })[status] ?? "default";
export const requestTone = (s) =>
  ["approved", "resolved", "converted", "completed"].includes(s)
    ? "good"
    : ["rejected", "declined", "cancelled"].includes(s)
      ? "bad"
      : ["new", "submitted", "pending"].includes(s)
        ? "pending"
        : "info";
export const StatusBadge = ({ status, tone, className }) => (
  <Badge tone={tone} className={className}>
    {status[0].toUpperCase() + status.slice(1)}
  </Badge>
);

export const Page = ({ title, intro, actions, children }) => (
  <div className="p-4 sm:p-6 lg:p-8">
    {title && (
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight lg:text-[1.75rem]">{title}</h1>
          {intro && <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">{intro}</p>}
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </div>
    )}
    {children}
  </div>
);
export const Panel = ({ title, action, className, children }) => (
  <section className={cn("min-w-0 lifted rounded-xl border bg-card", className)}>
    {title && (
      <header className="flex min-h-14 items-center justify-between gap-3 border-b px-5 py-2.5">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </header>
    )}
    {children}
  </section>
);
export const Empty = ({ children, icon = InboxIcon }) => (
  <div className="grid justify-items-center gap-3 px-5 py-12 text-center text-sm text-muted-foreground">
    <span className="tint grid size-12 place-items-center rounded-xl">
      <Icon icon={icon} className="text-xl" />
    </span>
    <p className="max-w-[46ch]">{children}</p>
  </div>
);
export const Filters = ({ children }) => <div className="mb-4 flex flex-wrap items-center gap-2.5">{children}</div>;

/** A filter list with an "all" choice first. */
export const Pick = ({ label, all, value, onChange, options, className }) => (
  <Select
    aria-label={label}
    className={cn("h-10 w-auto min-w-40 text-sm", className)}
    value={value || "all"}
    onValueChange={(v) => onChange(v === "all" ? "" : v)}
    options={[{ value: "all", label: all }, ...options]}
  />
);
export const Search = ({ value, onChange, placeholder }) => (
  <span className="relative w-full max-w-sm">
    <Icon icon={SearchIcon} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
    <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} aria-label={placeholder} placeholder={placeholder} className="h-10 pl-10 text-sm" />
  </span>
);

/** A plain list of facts. */
export const Facts = ({ rows }) => (
  <dl className="grid gap-2 text-sm">
    {rows
      .filter(([, v]) => v)
      .map(([k, v]) => (
        <div key={k} className="grid grid-cols-[8rem_1fr] gap-4">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
  </dl>
);

export const On = ({ on }) => <StatusBadge status={on ? "active" : "off"} tone={on ? "good" : "default"} />;
export const Mover = ({ list, item, peers }) => {
  const sortIn = useStore((s) => s.sortIn);
  const i = peers.indexOf(item.id);
  const move = (step) => {
    const ids = [...peers];
    [ids[i], ids[i + step]] = [ids[i + step], ids[i]];
    return act(sortIn(list, ids));
  };
  return (
    <>
      <Button variant="ghost" size="icon" className="size-8" disabled={i === 0} aria-label="Move up" onClick={() => move(-1)}>
        <Icon icon={ArrowUpIcon} />
      </Button>
      <Button variant="ghost" size="icon" className="size-8" disabled={i === peers.length - 1} aria-label="Move down" onClick={() => move(1)}>
        <Icon icon={ArrowDownIcon} />
      </Button>
    </>
  );
};

/** One field of a record form. `get` and `set` take a dotted path such as "name.en". */
export function FormField({ field: { key, label, type, options, wide, hint, max, placeholder, render }, get, set, item }) {
  const className = wide ? "sm:col-span-2" : "";
  const value = get(key);
  if (render) return render({ get, set, item });
  if (type === "switch")
    return (
      <label className={cn("flex cursor-pointer items-center gap-3 self-center rounded-lg border bg-muted/50 px-4 py-3", className)}>
        <Switch checked={!!value} onCheckedChange={(v) => set(key, v)} />
        <span>
          {label}
          {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
        </span>
      </label>
    );
  if (type === "photo") return <PhotoInput label={label} hint={hint} max={max} value={value} onChange={(v) => set(key, v)} className={className} />;
  if (type === "rich") return <RichField label={label} hint={hint} value={value} onChange={(v) => set(key, v)} className="sm:col-span-2" />;
  if (type === "many")
    return (
      <fieldset className={cn("grid gap-2", className)}>
        <legend className="mb-1 text-sm font-medium">{label}</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {options.map((o) => (
            <label key={o.value} className="flex items-center gap-2">
              <Checkbox
                className="size-4"
                checked={value?.includes(o.value)}
                onCheckedChange={(on) => set(key, on ? [...(value ?? []), o.value] : value.filter((x) => x !== o.value))}
              />
              {o.label}
            </label>
          ))}
        </div>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </fieldset>
    );
  return (
    <Field label={label} hint={hint} className={className}>
      {options ? (
        <Select value={value || "none"} onValueChange={(v) => set(key, v === "none" ? null : v)} options={options} />
      ) : type === "area" ? (
        <Textarea value={value ?? ""} onChange={(e) => set(key, e.target.value)} />
      ) : (
        <Input
          type={type ?? "text"}
          placeholder={placeholder}
          autoComplete={type === "password" ? "new-password" : undefined}
          value={value ?? ""}
          onChange={(e) => set(key, type === "number" ? (e.target.value === "" ? null : +e.target.value) : e.target.value)}
        />
      )}
    </Field>
  );
}

/** Edits a copy of a record. `check` returns a message when something is wrong. */
export function RecordForm({ initial, fields, check, onSave, label }) {
  const [busy, setBusy] = useState(false);
  const [item, setItem] = useState(() => structuredClone(initial));
  const [error, setError] = useState("");
  const get = (path) => path.split(".").reduce((o, k) => o?.[k], item);
  const set = (path, v) => {
    setError("");
    setItem((s) => {
      const n = structuredClone(s);
      const keys = path.split(".");
      const last = keys.pop();
      keys.reduce((o, k) => (o[k] ??= {}), n)[last] = v;
      return n;
    });
  };
  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const next = structuredClone(item);
        const problem = check?.(next);
        if (problem) return setError(problem);
        setBusy(true);
        const r = await onSave(next);
        setBusy(false);
        if (r?.error) setError(r.error);
      }}
    >
      {fields.map((f) => (
        <FormField key={f.key} field={f} get={get} set={set} item={item} />
      ))}
      {error && (
        <p role="alert" className="text-destructive sm:col-span-2">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="sm:col-span-2" disabled={busy}>
        {busy && <Icon icon={Loader2Icon} className="animate-spin" />}
        {busy ? "Saving…" : label}
      </Button>
    </form>
  );
}

/** List, add, edit, order and delete the records of a simple list in the store. */
export function ListEditor({ list, title, intro, singular, columns, blank, fields, check, ordered, filter, embedded, icon }) {
  const store = useStore();
  const allowed = useCan();
  const mayEdit = allowed(`${list}.update`);
  const [item, setItem] = useState(null);
  const rows = store[list].filter(filter ?? (() => true));
  if (ordered) rows.sort((a, b) => a.order - b.order);
  const add = allowed(`${list}.create`) && (
    <Button onClick={() => setItem({ id: uid(), ...(ordered ? { order: rows.length + 1 } : {}), ...structuredClone(blank) })}>
      <Icon icon={PlusIcon} />
      Add {singular.toLowerCase()}
    </Button>
  );
  const body = (
    <>
      <Panel>
        {rows.length ? (
          <Table>
            <thead>
              <tr>
                {columns.map(([h]) => (
                  <Th key={h}>{h}</Th>
                ))}
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id} className="hover:bg-muted/60">
                  {columns.map(([h, show]) => (
                    <Td key={h}>{show(x)}</Td>
                  ))}
                  <Td>
                    <div className="flex justify-end">
                      {ordered && mayEdit && <Mover list={list} item={x} peers={rows.map((r) => r.id)} />}
                      {mayEdit && (
                        <Button variant="ghost" size="icon" className="size-9" title="Edit" aria-label={`Edit ${singular.toLowerCase()}`} onClick={() => setItem(x)}>
                          <Icon icon={PencilIcon} />
                        </Button>
                      )}
                      {allowed(`${list}.delete`) && (
                        <DeleteIcon
                          label={`Delete ${singular.toLowerCase()}`}
                          title={`Delete this ${singular.toLowerCase()}?`}
                          text={`“${x.name?.en ?? x.title?.en ?? x.q?.en ?? x.code ?? x.name}” will be removed from the website.`}
                          onYes={() => act(store.removeFrom(list, x.id), `${singular} deleted`)}
                        />
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty icon={icon}>Nothing here yet. {add && `Press “Add ${singular.toLowerCase()}” to make the first one.`}</Empty>
        )}
      </Panel>
      <Dialog open={!!item} onOpenChange={() => setItem(null)}>
        {item && (
          <DialogContent title={singular} className="max-w-3xl">
            <RecordForm
              initial={item}
              fields={fields}
              label={`Save ${singular.toLowerCase()}`}
              check={(x) => check?.(x, store[list])}
              onSave={async (x) => {
                const r = await store.saveIn(list, x);
                if (!r.error) {
                  toast.success(`${singular} saved`);
                  setItem(null);
                }
                return r;
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
  if (embedded)
    return (
      <>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-[70ch] text-sm text-muted-foreground">{intro}</p>
          {add}
        </div>
        {body}
      </>
    );
  return (
    <Page title={title} intro={intro} actions={add}>
      {body}
    </Page>
  );
}

/** A small table of rows with an optional CSV button. `cols`: [heading, value, align right?] */
export const DataTable = ({ rows, cols, empty = "Nothing in this period." }) =>
  rows.length ? (
    <Table>
      <thead>
        <tr>
          {cols.map(([h, , right]) => (
            <Th key={h} className={right ? "text-right" : ""}>
              {h}
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.id ?? r.no ?? i} className="transition-colors hover:bg-muted/60">
            {cols.map(([h, show, right]) => (
              <Td key={h} className={cn(right && "text-right tabular-nums")}>
                {show(r)}
              </Td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  ) : (
    <Empty>{empty}</Empty>
  );
