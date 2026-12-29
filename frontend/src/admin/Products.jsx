import { ArchiveIcon, CopyIcon, DownloadIcon, EllipsisIcon, ExternalLinkIcon, EyeIcon, EyeOffIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { RichField } from "./Editor";
import { PhotoInput } from "./Photos";
import { Ask, Busy, Empty, Filters, Page, Panel, Pick, Search, StatusBadge, act, useCan } from "./shared";
import { ProductArt } from "@/components/site/ProductArt";
import { Button } from "@/components/ui/button";
import { Checkbox, Switch } from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Table, Td, Th } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, downloadCsv, formatDate, slugify, taka, uid } from "@/lib/utils";
import { useStore } from "@/store";
import { categoryCut, useCatalog } from "@/store/catalog";

const statuses = ["draft", "published", "hidden", "archived"];
const MAX_PHOTOS = 6;
const words = () => ({ en: "", bn: "" });
const newVariant = () => ({ id: uid(), sku: "", barcode: "", options: {}, price: 0, sale: null, stock: 0 });
const blank = (catalog) => ({
  id: uid(),
  slug: "",
  category: (catalog.category("accessories") ?? catalog.tree[0])?.slug,
  extra: [],
  brand: catalog.brands[0]?.slug,
  art: categoryCut(catalog.category("accessories") ?? catalog.tree[0]),
  gallery: [],
  video: "",
  name: words(),
  short: words(),
  description: words(),
  warranty: { en: "To be confirmed", bn: "নিশ্চিত করা হবে" },
  specs: {},
  ship: { kg: "", size: "" },
  seoTitle: words(),
  seoText: words(),
  status: "draft",
  featured: false,
  variants: [newVariant()],
});
const text = (v) => (v && typeof v === "object" ? v.en : v);

function ProductForm({ initial, onClose }) {
  const { products, saveProduct, swatches } = useStore();
  const catalog = useCatalog();
  const [p, setP] = useState(() => ({ ...blank(catalog), ...structuredClone(initial) }));
  const [errors, setErrors] = useState({});
  const [tab, setTab] = useState("basic");
  const existing = products.find((x) => x.id === p.id);
  const specs = catalog.specs(p.category);
  const set = (k, v) => setP((s) => ({ ...s, [k]: v }));
  const setL = (k, lang, v) => setP((s) => ({ ...s, [k]: { ...s[k], [lang]: v } }));
  const setV = (i, patch) => set("variants", p.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  /** Two inputs, English and Bangla. */
  const pair = (key, label, Control = Input, extra = {}) =>
    ["en", "bn"].map((l) => (
      <Field key={key + l} label={`${label} (${l === "en" ? "English" : "Bangla"})`} error={l === "en" ? errors[key] : ""}>
        <Control value={p[key]?.[l] ?? ""} onChange={(e) => setL(key, l, e.target.value)} {...extra} />
      </Field>
    ));

  const setPack = (k, v) => set("pack", { ...p.pack, [k]: v });
  const save = async () => {
    const slug = p.slug || slugify(p.name.en);
    const e = {};
    if (!p.name.en.trim()) e.name = "Add an English name";
    else if (!slug || products.some((x) => x.id !== p.id && x.slug === slug)) e.slug = "Another product uses this web address";
    if (p.video && !/^https:\/\//.test(p.video)) e.video = "Start the link with https://";
    p.variants.forEach((v, i) => {
      const taken = products.some((x) => x.variants.some((y) => y.id !== v.id && y.sku === v.sku)) || p.variants.some((y, j) => j !== i && y.sku === v.sku);
      if (!v.sku.trim() || taken) e[`sku${i}`] = v.sku.trim() ? "SKU already used" : "Add a SKU";
      if (!(v.price > 0)) e[`price${i}`] = "Add a price";
      if (v.sale != null && !(v.sale > 0 && v.sale < v.price)) e[`sale${i}`] = "Must be below the price";
    });
    // A draft may be incomplete. A published product may not.
    if (p.status === "published") for (const d of specs) if (d.required && !text(p.specs[d.key])) e[`spec-${d.key}`] = "Needed before you publish";
    const pack = p.pack && { ...p.pack, wh: p.pack.wh || Math.round(p.pack.volts * p.pack.ah), hours: [p.pack.hours?.[0], p.pack.hours?.[1] || p.pack.hours?.[0]] };
    if (pack && !(pack.volts > 0 && pack.ah > 0 && pack.cells > 0 && pack.len > 0 && pack.kg > 0 && pack.hours[0] > 0)) e.pack = "Fill in every battery number, or switch battery facts off";
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      setTab(first.startsWith("spec-") || first === "pack" ? "specs" : first === "video" ? "media" : ["name", "slug"].includes(first) ? "basic" : "variants");
      toast.error("Fix the marked fields, then save");
      return;
    }
    const both = (v) => ({ en: v?.en ?? "", bn: v?.bn || v?.en || "" });
    const next = {
      ...p,
      slug,
      extra: p.extra.filter((x) => x !== p.category),
      name: both(p.name),
      short: both(p.short),
      description: both(p.description),
      warranty: both(p.warranty),
      seoTitle: both(p.seoTitle),
      seoText: both(p.seoText),
    };
    if (pack) next.pack = pack;
    if (await act(saveProduct(next), p.status === "published" ? "Product saved and live in the shop" : "Product saved")) onClose();
  };

  return (
    <>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {[
            ["basic", "Basics"],
            ["media", "Photos & video"],
            ["variants", "Options & prices"],
            ["specs", "Specifications"],
            ["delivery", "Delivery & warranty"],
            ["seo", "SEO"],
          ].map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="basic" className="grid gap-4 sm:grid-cols-2">
          {pair("name", "Name")}
          <Field label="Main category">
            <Select
              value={p.category}
              onValueChange={(c) => setP((s) => ({ ...s, category: c, art: { ...categoryCut(catalog.category(c)), photo: s.art.photo, alt: s.art.alt }, pack: c === initial.category ? initial.pack : s.pack }))}
              options={catalog.tree.map((c) => ({ value: c.slug, label: c.parent ? `${catalog.category(c.parent)?.name.en}: ${c.name.en}` : c.name.en }))}
            />
          </Field>
          <Field label="Brand">
            <Select value={p.brand} onValueChange={(v) => set("brand", v)} options={catalog.allBrands.map((b) => ({ value: b.slug, label: b.name }))} />
          </Field>
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-medium">Also show in</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {catalog.tree
                .filter((c) => c.slug !== p.category)
                .map((c) => (
                  <label key={c.id} className="flex items-center gap-2">
                    <Checkbox className="size-4" checked={p.extra.includes(c.slug)} onCheckedChange={(on) => set("extra", on ? [...p.extra, c.slug] : p.extra.filter((x) => x !== c.slug))} />
                    {c.name.en}
                  </label>
                ))}
            </div>
          </fieldset>
          {pair("short", "Short line")}
          <RichField className="sm:col-span-2" label="Description" value={p.description} onChange={(v) => set("description", v)} />
          <Field label="Web address" error={errors.slug} hint={`/product/${p.slug || slugify(p.name.en) || "…"}${existing ? ". The old address keeps working." : ""}`}>
            <Input value={p.slug} placeholder={slugify(p.name.en)} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))} />
          </Field>
          <Field label="Status">
            <Select value={p.status} onValueChange={(v) => set("status", v)} options={statuses.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} />
          </Field>
          <label className="flex items-center gap-3">
            <Switch checked={!!p.featured} onCheckedChange={(v) => set("featured", v)} />
            Show on the home page
          </label>
          {existing?.sample && (
            <label className="flex items-center gap-3">
              <Switch checked={!!p.sample} onCheckedChange={(v) => set("sample", v)} />
              Marked as a sample item
            </label>
          )}
        </TabsContent>

        <TabsContent value="media" className="grid gap-6">
          <div className="grid gap-6 sm:grid-cols-[14rem_1fr]">
            <div className="tile aspect-square">
              <ProductArt art={p.art} />
            </div>
            <div className="grid content-start gap-4">
              <PhotoInput label="Main photo" hint="At least 1200 px wide, on a plain background." value={p.art.photo} onChange={(photo) => set("art", { ...p.art, photo: photo ?? undefined })} max={1600} />
              <Field label="Describe the photo" hint="Read aloud to people who cannot see it, and used by search engines">
                <Input value={p.art.alt ?? ""} placeholder={p.name.en} onChange={(e) => set("art", { ...p.art, alt: e.target.value })} />
              </Field>
            </div>
          </div>
          <div className="grid gap-3 border-t pt-5">
            <p className="text-sm font-medium">
              More photos ({p.gallery.length} of {MAX_PHOTOS})
            </p>
            {p.gallery.length > 0 && (
              <ul className="grid gap-4 sm:grid-cols-3">
                {p.gallery.map((g, i) => (
                  <li key={i} className="grid content-start gap-2">
                    <img src={g.src} alt="" className="aspect-square w-full rounded-lg border bg-muted object-cover" />
                    <Input className="h-9 text-sm" aria-label={`Describe photo ${i + 2}`} placeholder="Describe the photo" value={g.alt} onChange={(e) => set("gallery", p.gallery.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
                    <Button variant="ghost" size="sm" className="justify-self-start px-0" onClick={() => set("gallery", p.gallery.filter((_, j) => j !== i))}>
                      <Icon icon={Trash2Icon} />
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {p.gallery.length < MAX_PHOTOS && <PhotoInput label="Add another photo" onChange={(src) => src && set("gallery", [...p.gallery, { src, alt: "" }])} />}
          </div>
          <Field label="Video link (optional)" hint="A YouTube link or an .mp4 address" error={errors.video}>
            <Input value={p.video ?? ""} onChange={(e) => set("video", e.target.value.trim())} />
          </Field>
        </TabsContent>

        <TabsContent value="variants" className="grid gap-4">
          {p.variants.map((v, i) => {
            const before = existing?.variants.find((x) => x.id === v.id);
            return (
              <fieldset key={v.id} className="grid grid-cols-2 gap-3 rounded-lg border p-4 sm:grid-cols-4">
                <Field label="SKU" error={errors[`sku${i}`]}>
                  <Input value={v.sku} onChange={(e) => setV(i, { sku: e.target.value })} />
                </Field>
                <Field label="Barcode (optional)">
                  <Input value={v.barcode ?? ""} onChange={(e) => setV(i, { barcode: e.target.value.trim() })} />
                </Field>
                <Field label="Price (৳)" error={errors[`price${i}`]}>
                  <Input type="number" min="0" value={v.price || ""} onChange={(e) => setV(i, { price: +e.target.value })} />
                </Field>
                <Field label="Sale price (৳)" error={errors[`sale${i}`]}>
                  <Input type="number" min="0" value={v.sale ?? ""} onChange={(e) => setV(i, { sale: e.target.value === "" ? null : +e.target.value })} />
                </Field>
                <Field label="Colour">
                  <Select
                    value={v.options.color ?? "none"}
                    onValueChange={(c) => setV(i, { options: { ...v.options, color: c === "none" ? undefined : c } })}
                    options={[{ value: "none", label: "None" }, ...Object.keys(swatches).map((c) => ({ value: c, label: c }))]}
                  />
                </Field>
                <Field label="Storage or size">
                  <Input value={v.options.storage ?? ""} placeholder="8/128GB" onChange={(e) => setV(i, { options: { ...v.options, storage: e.target.value || undefined } })} />
                </Field>
                {before ? (
                  <Field label="Stock" hint="Change it on the Stock page">
                    <Input value={before.stock} disabled readOnly />
                  </Field>
                ) : (
                  <Field label="Opening stock">
                    <Input type="number" min="0" value={v.stock} onChange={(e) => setV(i, { stock: Math.max(0, Math.floor(+e.target.value)) })} />
                  </Field>
                )}
                {p.variants.length > 1 && !before?.stock && (
                  <Button variant="ghost" className="mt-6 justify-self-start px-2" onClick={() => set("variants", p.variants.filter((x) => x.id !== v.id))}>
                    <Icon icon={Trash2Icon} />
                    Remove
                  </Button>
                )}
              </fieldset>
            );
          })}
          <Button variant="outline" className="justify-self-start" onClick={() => set("variants", [...p.variants, newVariant()])}>
            <Icon icon={PlusIcon} />
            Add option
          </Button>
        </TabsContent>

        <TabsContent value="specs" className="grid gap-4 sm:grid-cols-2">
          {specs.map((d) => (
            <Field key={d.key} label={d.label.en + (d.required ? " *" : "")} error={errors[`spec-${d.key}`]}>
              <Input value={text(p.specs[d.key]) ?? ""} onChange={(e) => set("specs", { ...p.specs, [d.key]: e.target.value || undefined })} />
            </Field>
          ))}
          <p className="text-sm text-muted-foreground sm:col-span-2">
            {specs.length ? "Fields with * are needed before you publish. Empty fields are not shown to customers." : "This category has no specification fields yet. Add them under Categories."}
          </p>
          <div className="grid gap-4 rounded-xl border bg-muted/40 p-5 sm:col-span-2 sm:grid-cols-4">
            <label className="flex items-center gap-3 sm:col-span-4">
              <Switch checked={!!p.pack} onCheckedChange={(on) => set("pack", on ? (initial.pack ?? { volts: "", ah: "", wh: "", cells: "", len: "", kg: "", hours: ["", ""] }) : undefined)} />
              <span>
                This is an easy-bike battery
                <span className="block text-sm text-muted-foreground">Turns on EMI, the request form, the size drawing and the charge simulator.</span>
              </span>
            </label>
            {p.pack && (
              <>
                {[
                  ["volts", "Voltage (V)"],
                  ["ah", "Capacity (Ah)"],
                  ["wh", "Energy (Wh)"],
                  ["cells", "Cells in series"],
                  ["len", "Length (mm)"],
                  ["kg", "Weight (kg)"],
                ].map(([k, label]) => (
                  <Field key={k} label={label} hint={k === "wh" ? "Empty: volts × Ah" : undefined}>
                    <Input type="number" min="0" step="any" value={p.pack[k] ?? ""} onChange={(e) => setPack(k, e.target.value === "" ? "" : +e.target.value)} />
                  </Field>
                ))}
                {["from", "to"].map((l, i) => (
                  <Field key={l} label={`Full charge, ${l} (hours)`}>
                    <Input type="number" min="0" step="any" value={p.pack.hours?.[i] ?? ""} onChange={(e) => setPack("hours", [0, 1].map((j) => (j === i ? +e.target.value || "" : (p.pack.hours?.[j] ?? ""))))} />
                  </Field>
                ))}
                <label className="flex items-center gap-3 sm:col-span-4">
                  <Switch checked={!p.offHome} onCheckedChange={(on) => set("offHome", !on)} />
                  <span>
                    Show in the battery parts of the home and About pages
                    <span className="block text-sm text-muted-foreground">Those parts show the first three batteries that have this on.</span>
                  </span>
                </label>
                {errors.pack && (
                  <p role="alert" className="text-sm font-medium text-destructive sm:col-span-4">
                    {errors.pack}
                  </p>
                )}
              </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="delivery" className="grid gap-4 sm:grid-cols-2">
          <Field label="Weight (kg)">
            <Input type="number" min="0" step="0.01" value={p.ship?.kg ?? ""} onChange={(e) => set("ship", { ...p.ship, kg: e.target.value === "" ? "" : +e.target.value })} />
          </Field>
          <Field label="Size">
            <Input value={p.ship?.size ?? ""} placeholder="700 × 435 × 255 mm" onChange={(e) => set("ship", { ...p.ship, size: e.target.value })} />
          </Field>
          {pair("warranty", "Warranty")}
          <p className="text-sm text-muted-foreground sm:col-span-2">Batteries use the battery delivery fee under Settings. Everything else uses the parcel fee.</p>
        </TabsContent>

        <TabsContent value="seo" className="grid gap-4 sm:grid-cols-2">
          {pair("seoTitle", "Search title", Input, { placeholder: p.name.en, maxLength: 70 })}
          {pair("seoText", "Search description", Textarea, { placeholder: p.short.en, maxLength: 170 })}
          <div className="rounded-lg border p-4 sm:col-span-2">
            <p className="text-sm text-muted-foreground">How it can look in Google</p>
            <p className="mt-2 text-lg text-teal">{p.seoTitle?.en || p.name.en || "Product name"} | MyPower</p>
            <p className="text-sm text-muted-foreground">{p.seoText?.en || p.short.en || "The short line is used when this is empty."}</p>
          </div>
        </TabsContent>
      </Tabs>
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Busy onClick={save}>Save product</Busy>
      </div>
    </>
  );
}

export default function Products() {
  const { products, settings, setProductStatus, deleteProduct } = useStore();
  const catalog = useCatalog();
  const allowed = useCan();
  const mayEdit = allowed("products.update");
  const mayAdd = allowed("products.create");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [edit, setEdit] = useState(() => (params.get("new") && mayAdd ? blank(catalog) : null));
  const get = (k) => params.get(k) ?? "";
  const patch = (k, v) => {
    const n = new URLSearchParams(params);
    v ? n.set(k, v) : n.delete(k);
    setParams(n, { replace: true });
  };
  const stockOf = (p) => p.variants.reduce((n, v) => n + v.stock, 0);
  const inState = {
    in: (p) => p.variants.some((v) => v.stock > settings.lowStock),
    low: (p) => p.variants.some((v) => v.stock > 0 && v.stock <= settings.lowStock),
    out: (p) => p.variants.some((v) => !v.stock),
  };
  const list = products.filter(
    (p) =>
      (!get("category") || catalog.inside(p, get("category"))) &&
      (!get("brand") || p.brand === get("brand")) &&
      (get("status") ? p.status === get("status") : p.status !== "archived") &&
      (!get("stock") || inState[get("stock")](p)) &&
      [p.name.en, p.name.bn, ...p.variants.flatMap((v) => [v.sku, v.barcode])].join(" ").toLowerCase().includes(get("q").toLowerCase()),
  );
  const close = () => {
    setEdit(null);
    patch("new", "");
  };
  const duplicate = (p) =>
    setEdit({
      ...structuredClone(p),
      id: uid(),
      slug: "",
      oldSlugs: [],
      status: "draft",
      name: { en: `${p.name.en} copy`, bn: p.name.bn },
      variants: p.variants.map((v) => ({ ...v, options: { ...v.options }, at: undefined, id: uid(), sku: `${v.sku}-COPY`, barcode: "", stock: 0 })),
    });
  const range = (p) => {
    const prices = p.variants.map((v) => v.sale ?? v.price);
    const [a, b] = [Math.min(...prices), Math.max(...prices)];
    return a === b ? taka(a) : `${taka(a)} – ${taka(b)}`;
  };
  const csv = () =>
    downloadCsv(
      "mypower-products.csv",
      list.flatMap((p) =>
        p.variants.map((v) => ({
          sku: v.sku,
          barcode: v.barcode ?? "",
          product: p.name.en,
          category: catalog.category(p.category)?.name.en,
          brand: catalog.brand(p.brand)?.name,
          color: v.options.color ?? "",
          storage: v.options.storage ?? "",
          price: v.price,
          sale_price: v.sale ?? "",
          stock: v.stock,
          status: p.status,
          sample: !!p.sample,
        })),
      ),
    );
  return (
    <Page
      title="Products"
      actions={
        <>
          <Button variant="outline" onClick={csv} disabled={!list.length}>
            <Icon icon={DownloadIcon} />
            Export CSV
          </Button>
          {mayAdd && (
            <Button onClick={() => setEdit(blank(catalog))}>
              <Icon icon={PlusIcon} />
              Add product
            </Button>
          )}
        </>
      }
    >
      <Filters>
        <Search value={get("q")} onChange={(v) => patch("q", v)} placeholder="Name, SKU or barcode" />
        <Pick label="Category" all="All categories" value={get("category")} onChange={(v) => patch("category", v)} options={catalog.tree.map((c) => ({ value: c.slug, label: c.name.en }))} />
        <Pick label="Brand" all="All brands" value={get("brand")} onChange={(v) => patch("brand", v)} options={catalog.allBrands.map((b) => ({ value: b.slug, label: b.name }))} />
        <Pick label="Status" all="Not archived" value={get("status")} onChange={(v) => patch("status", v)} options={statuses.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} />
        <Pick
          label="Stock"
          all="Any stock"
          value={get("stock")}
          onChange={(v) => patch("stock", v)}
          options={[
            { value: "in", label: "In stock" },
            { value: "low", label: "Low stock" },
            { value: "out", label: "Sold out" },
          ]}
        />
      </Filters>
      <Panel>
        {list.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Product</Th>
                <Th>Category</Th>
                <Th className="text-right">Price</Th>
                <Th className="text-right">Stock</Th>
                <Th>Status</Th>
                <Th>Updated</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="hover:bg-muted/60">
                  <Td>
                    <div className="flex min-w-60 items-center gap-3">
                      <span className="tile size-14 shrink-0">
                        <ProductArt art={p.art} sizes="4rem" />
                      </span>
                      <span>
                        <span className="block leading-snug">{p.name.en}</span>
                        <span className="text-sm text-muted-foreground">
                          {p.variants.length > 1 ? `${p.variants.length} options` : p.variants[0].sku}
                          {p.sample && ", sample"}
                        </span>
                      </span>
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-sm">{catalog.category(p.category)?.name.en}</Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">{range(p)}</Td>
                  <Td className={cn("text-right tabular-nums", !stockOf(p) && "text-destructive")}>{stockOf(p)}</Td>
                  <Td>
                    <StatusBadge status={p.status} tone={p.status === "published" ? "good" : "default"} />
                  </Td>
                  <Td className="whitespace-nowrap text-sm text-muted-foreground">{p.updatedAt ? formatDate(p.updatedAt) : "–"}</Td>
                  <Td>
                    <div className="flex justify-end">
                      {mayEdit && (
                        <Button variant="ghost" size="icon" aria-label={`Edit ${p.name.en}`} onClick={() => setEdit(p)}>
                          <Icon icon={PencilIcon} />
                        </Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`More for ${p.name.en}`}>
                            <Icon icon={EllipsisIcon} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          {p.status === "published" && (
                            <DropdownMenuItem onSelect={() => navigate(`/product/${p.slug}`)}>
                              <Icon icon={ExternalLinkIcon} />
                              See it in the shop
                            </DropdownMenuItem>
                          )}
                          {mayEdit && (
                            <>
                              {/* Publishing goes through the form, which checks the required fields. */}
                              <DropdownMenuItem onSelect={() => (p.status === "published" ? act(setProductStatus(p.id, "hidden"), "Hidden from the shop") : setEdit({ ...p, status: "published" }))}>
                                <Icon icon={p.status === "published" ? EyeOffIcon : EyeIcon} />
                                {p.status === "published" ? "Unpublish" : "Publish…"}
                              </DropdownMenuItem>
                              {mayAdd && (
                                <DropdownMenuItem onSelect={() => duplicate(p)}>
                                  <Icon icon={CopyIcon} />
                                  Duplicate
                                </DropdownMenuItem>
                              )}
                              {p.status !== "archived" && (
                                <DropdownMenuItem onSelect={() => act(setProductStatus(p.id, "archived"), "Archived. Old orders keep its details.")}>
                                  <Icon icon={ArchiveIcon} />
                                  Archive
                                </DropdownMenuItem>
                              )}
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      {allowed("products.delete") && (
                        <Ask title={`Delete “${p.name.en}”?`} text="Its page, photos and prices go away. To keep the record, choose Archive in the menu instead." onYes={() => act(deleteProduct(p.id), "Product deleted")}>
                          <Button variant="ghost" size="icon" className="hover:text-destructive" title="Delete" aria-label={`Delete ${p.name.en}`}>
                            <Icon icon={Trash2Icon} />
                          </Button>
                        </Ask>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Empty>No products match.</Empty>
        )}
      </Panel>
      <Dialog open={!!edit} onOpenChange={close}>
        {edit && (
          <DialogContent title={edit.name.en || "New product"} className="max-w-4xl">
            <ProductForm key={edit.id} initial={edit} onClose={close} />
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}
