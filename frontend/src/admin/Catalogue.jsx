import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { DeleteIcon, ListEditor, Mover, On, Page, Panel, RecordForm, act, useCan } from "./shared";
import { ProductArt } from "@/components/site/ProductArt";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Table, Td, Th } from "@/components/ui/misc";
import { cn, slugify, uid } from "@/lib/utils";
import { useStore } from "@/store";
import { categoryCut, useCatalog } from "@/store/catalog";

/** The specification fields that every product in a category fills in. */
function SpecFields({ get, set }) {
  const rows = get("specs") ?? [];
  const change = (i, patch) => set("specs", rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <fieldset className="grid gap-3 border-t pt-4 sm:col-span-2">
      <legend className="sr-only">Specification fields</legend>
      <div>
        <p className="text-sm font-medium">Specification fields</p>
        <p className="text-sm text-muted-foreground">
          Products in this category fill these in. A subcategory without its own fields uses those of its parent.
        </p>
      </div>
      {rows.map((r, i) => (
        <div key={r.key} className="grid gap-2 border-b pb-3 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
          <Input className="h-10 text-sm" aria-label="Field name (English)" placeholder="Name in English" value={r.label.en} onChange={(e) => change(i, { label: { ...r.label, en: e.target.value } })} />
          <Input className="h-10 text-sm" aria-label="Field name (Bangla)" placeholder="Name in Bangla" value={r.label.bn} onChange={(e) => change(i, { label: { ...r.label, bn: e.target.value } })} />
          <div className="flex items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              <Checkbox className="size-4" checked={!!r.filter} onCheckedChange={(v) => change(i, { filter: !!v })} />
              Filter
            </label>
            <label className="flex items-center gap-2">
              <Checkbox className="size-4" checked={!!r.required} onCheckedChange={(v) => change(i, { required: !!v })} />
              Required
            </label>
            <Button variant="ghost" size="icon" className="size-8" aria-label={`Remove ${r.label.en || "field"}`} onClick={() => set("specs", rows.filter((_, j) => j !== i))}>
              <Icon icon={Trash2Icon} />
            </Button>
          </div>
        </div>
      ))}
      <Button variant="outline" size="sm" className="justify-self-start" onClick={() => set("specs", [...rows, { key: uid(), label: { en: "", bn: "" } }])}>
        <Icon icon={PlusIcon} />
        Add field
      </Button>
    </fieldset>
  );
}

export function Categories() {
  const { categories, products, saveIn, removeFrom } = useStore();
  const catalog = useCatalog();
  const allowed = useCan();
  const mayEdit = allowed("categories.update");
  const [item, setItem] = useState(null);
  const top = catalog.all.filter((c) => !c.parent);
  const rows = catalog.tree;
  const hasChildren = item && categories.some((c) => c.parent === item.slug);
  const blank = () => ({
    id: uid(),
    slug: "",
    parent: null,
    order: top.length + 1,
    active: true,
    name: { en: "", bn: "" },
    intro: { en: "", bn: "" },
    image: null,
    specs: [],
    seoTitle: { en: "", bn: "" },
    seoText: { en: "", bn: "" },
  });
  return (
    <Page
      title="Categories"
      intro="The shop menu, home page and filters are built from this list. Use the arrows to change the order."
      actions={
        allowed("categories.create") && (
          <Button onClick={() => setItem(blank())}>
            <Icon icon={PlusIcon} />
            Add category
          </Button>
        )
      }
    >
      <Panel>
        <Table>
          <thead>
            <tr>
              <Th>Category</Th>
              <Th>Web address</Th>
              <Th className="text-right">Products</Th>
              <Th>Status</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-muted/60">
                <Td>
                  <div className={cn("flex min-w-56 items-center gap-3", c.parent && "pl-8")}>
                    <span className="tile size-11 shrink-0">
                      <ProductArt art={categoryCut(c)} sizes="3rem" />
                    </span>
                    {c.name.en}
                  </div>
                </Td>
                <Td className="whitespace-nowrap text-sm text-muted-foreground">/category/{c.slug}</Td>
                <Td className="text-right tabular-nums">{products.filter((p) => catalog.inside(p, c.slug)).length}</Td>
                <Td>
                  <On on={c.active} />
                </Td>
                <Td>
                  <div className="flex justify-end">
                    {mayEdit && <Mover list="categories" item={c} peers={rows.filter((x) => (x.parent ?? null) === (c.parent ?? null)).map((x) => x.id)} />}
                    {mayEdit && (
                      <Button variant="ghost" size="icon" className="size-9" title="Edit" aria-label={`Edit ${c.name.en}`} onClick={() => setItem(c)}>
                        <Icon icon={PencilIcon} />
                      </Button>
                    )}
                    {allowed("categories.delete") && <DeleteIcon label={`Delete ${c.name.en}`} title={`Delete “${c.name.en}”?`} text="Only a category without products can be deleted." onYes={() => act(removeFrom("categories", c.id), "Category deleted")} />}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Panel>
      <Dialog open={!!item} onOpenChange={() => setItem(null)}>
        {item && (
          <DialogContent title={item.name.en || "New category"} className="max-w-3xl">
            <RecordForm
              initial={item}
              label="Save category"
              fields={[
                { key: "name.en", label: "Name (English)" },
                { key: "name.bn", label: "Name (Bangla)" },
                { key: "intro.en", label: "Short text (English)" },
                { key: "intro.bn", label: "Short text (Bangla)" },
                ...(categories.some((c) => c.id === item.id)
                  ? []
                  : [{ key: "slug", label: "Web address", hint: "Leave empty to make it from the name. It cannot be changed later." }]),
                ...(hasChildren
                  ? []
                  : [
                      {
                        key: "parent",
                        label: "Inside",
                        options: [{ value: "none", label: "Main menu" }, ...top.filter((c) => c.id !== item.id).map((c) => ({ value: c.slug, label: c.name.en }))],
                      },
                    ]),
                { key: "image", label: "Photo", type: "photo", hint: "Leave empty to use the built-in photo" },
                { key: "active", label: "Show in the shop", type: "switch" },
                { key: "seoTitle.en", label: "Search title (English)" },
                { key: "seoTitle.bn", label: "Search title (Bangla)" },
                { key: "seoText.en", label: "Search description (English)" },
                { key: "seoText.bn", label: "Search description (Bangla)" },
                { key: "specs", render: ({ get, set }) => <SpecFields key="specs" get={get} set={set} /> },
              ]}
              check={(c) => {
                c.name.bn ||= c.name.en;
                c.intro.bn ||= c.intro.en;
                c.slug = slugify(c.slug || c.name.en);
                c.specs = (c.specs ?? []).filter((x) => x.label.en.trim()).map((x) => ({ ...x, label: { en: x.label.en, bn: x.label.bn || x.label.en } }));
                if (!c.name.en.trim()) return "Add an English name";
                if (!c.slug) return "Add a web address in English letters";
                if (categories.some((x) => x.id !== c.id && x.slug === c.slug)) return "Another category uses this web address";
              }}
              onSave={async (c) => {
                const result = await saveIn("categories", c);
                if (await act(result, "Category saved")) setItem(null);
                return result;
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}

export function Brands() {
  const products = useStore((s) => s.products);
  return (
    <ListEditor
      list="brands"
      title="Brands"
      intro="Each brand has its own page in the shop. A brand with products cannot be deleted, but you can switch it off."
      singular="Brand"
      ordered
      blank={{ slug: "", name: "", active: true, logo: null, website: "", intro: { en: "", bn: "" } }}
      columns={[
        ["Brand", (b) => (b.logo ? <span className="flex items-center gap-3"><img src={b.logo} alt="" className="h-8 max-w-24 object-contain" />{b.name}</span> : b.name)],
        ["Web address", (b) => <span className="text-sm text-muted-foreground">/brand/{b.slug}</span>],
        ["Products", (b) => products.filter((p) => p.brand === b.slug).length],
        ["Status", (b) => <On on={b.active} />],
      ]}
      fields={[
        { key: "name", label: "Name" },
        { key: "website", label: "Website (optional)", hint: "https://…" },
        { key: "intro.en", label: "About (English)", type: "area" },
        { key: "intro.bn", label: "About (Bangla)", type: "area" },
        { key: "logo", label: "Logo", type: "photo", hint: "Use a logo you have permission to show" },
        { key: "active", label: "Show in the shop", type: "switch" },
      ]}
      check={(b, all) => {
        b.slug ||= slugify(b.name);
        b.intro.bn ||= b.intro.en;
        if (!b.name.trim() || !b.slug) return "Add a name in English letters";
        if (all.some((x) => x.id !== b.id && x.slug === b.slug)) return "This brand already exists";
        if (b.website && !/^https?:\/\//.test(b.website)) return "Start the website with https://";
      }}
    />
  );
}
