import { ArrowDownIcon, ArrowUpIcon, ExternalLinkIcon, LanguagesIcon, LinkIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { RichField } from "./Editor";
import { Busy, DataTable, DeleteIcon, Empty, Filters, ListEditor, On, Page, Panel, Pick, RecordForm, Search, StatusBadge, act, useCan } from "./shared";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import texts from "@/data/texts.json";
import { isLive } from "@/pages/Home";
import { plain } from "@/lib/texts";
import { cn, formatDate, slugify, uid } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";

const words = () => ({ en: "", bn: "" });
/** Copies the English text into an empty Bangla field, so no page shows a gap. */
const fill = (o, ...keys) => {
  for (const k of keys) {
    o[k] ??= words();
    o[k].bn ||= o[k].en;
  }
};
const both = (key, label, extra) => [
  { key: `${key}.en`, label: `${label} (English)`, ...extra },
  { key: `${key}.bn`, label: `${label} (Bangla)`, ...extra },
];
const SeeIt = ({ to = "/", children = "See it on the website" }) => (
  <Button asChild variant="outline">
    <Link to={to} target="_blank">
      <Icon icon={ExternalLinkIcon} />
      {children}
    </Link>
  </Button>
);
export const ReadOnly = () => <p className="mb-5 rounded-xl border bg-card px-5 py-3 text-sm text-muted-foreground">You can look at this page. Your role cannot change it.</p>;

// Home page --------------------------------------------------------------------------

const parts = {
  hero: ["Top of the page", "Big words with the battery picture"],
  assurance: ["Four promises", "Warranty, BMS, payment, support"],
  categories: ["Categories", "Picture cards of your main categories"],
  range: ["Three batteries", "The first three batteries, side by side"],
  simulator: ["Charge simulator", "The moving battery cells"],
  featured: ["Phones and accessories", "Products marked “Show on the home page”"],
  banners: ["Banners", "From the Banners menu"],
  brands: ["Brands", "Logos of your brands"],
  reviews: ["Customer reviews", "The newest approved reviews"],
  faq: ["Questions and message form", "The first five FAQs"],
};

export function HomeAdmin() {
  const { home, saveSetting } = useStore();
  const mayEdit = useCan()("home.update");
  const save = (next, message) => saveSetting("home", next).then((r) => (r.error ? r : (toast.success(message), r)));
  const move = (i, step) => {
    const s = [...home.sections];
    [s[i], s[i + step]] = [s[i + step], s[i]];
    return act(saveSetting("home", { ...home, sections: s }));
  };
  return (
    <Page title="Home page" intro="Change the words at the top, and choose which parts the page shows." actions={<SeeIt />}>
      {!mayEdit && <ReadOnly />}
      <fieldset disabled={!mayEdit} className="grid items-start gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel title="Words at the top">
          <div className="p-5">
            <RecordForm
              initial={home}
              label="Save words"
              fields={[...both("line1", "Line 1"), ...both("line2", "Line 2"), ...both("line3", "Line 3, in gold"), ...both("intro", "Text beside it", { type: "area" })]}
              check={(h) => {
                fill(h, "line1", "line2", "line3", "intro");
                if (!h.line1.en.trim()) return "Add the first line";
              }}
              onSave={(h) => save({ ...h, sections: useStore.getState().home.sections }, "Home page saved")}
            />
          </div>
        </Panel>
        <Panel title="Parts of the page">
          <p className="px-5 pt-4 text-sm text-muted-foreground">Switch a part off to hide it. The arrows change the order. Changes are live at once.</p>
          <ol className="p-3">
            {home.sections.map((x, i) => (
              <li key={x.id} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-muted/60">
                <Switch aria-label={`Show ${parts[x.id]?.[0]}`} checked={x.on} onCheckedChange={(on) => act(saveSetting("home", { ...home, sections: home.sections.map((y) => (y.id === x.id ? { ...y, on } : y)) }), on ? "Shown on the home page" : "Hidden from the home page")} />
                <span className={cn("min-w-0 grow", !x.on && "opacity-55")}>
                  <span className="block font-medium">{parts[x.id]?.[0] ?? x.id}</span>
                  <span className="block text-sm text-muted-foreground">{parts[x.id]?.[1]}</span>
                </span>
                <Button variant="ghost" size="icon" className="size-8" disabled={!i} aria-label="Move up" onClick={() => move(i, -1)}>
                  <Icon icon={ArrowUpIcon} />
                </Button>
                <Button variant="ghost" size="icon" className="size-8" disabled={i === home.sections.length - 1} aria-label="Move down" onClick={() => move(i, 1)}>
                  <Icon icon={ArrowDownIcon} />
                </Button>
              </li>
            ))}
          </ol>
        </Panel>
      </fieldset>
    </Page>
  );
}

export const BannersAdmin = () => (
  <ListEditor
    ordered
    list="banners"
    title="Banners"
    singular="Banner"
    intro="Wide banners on the home page. Set dates to start and stop them by themselves."
    blank={{ title: words(), text: words(), label: words(), link: "", image: null, active: true, start: "", end: "" }}
    columns={[
      [
        "Banner",
        (b) => (
          <span className="flex min-w-64 items-center gap-3">
            {b.image && <img src={b.image} alt="" className="h-12 w-20 rounded-lg border object-cover" />}
            {b.title.en}
          </span>
        ),
      ],
      ["Dates", (b) => <span className="whitespace-nowrap text-sm">{b.start || b.end ? `${b.start ? formatDate(b.start) : "Now"} to ${b.end ? formatDate(b.end) : "no end"}` : "Always"}</span>],
      ["Status", (b) => (b.active && !isLive(b) ? <StatusBadge status="scheduled or ended" /> : <On on={b.active} />)],
    ]}
    fields={[
      ...both("title", "Title"),
      { key: "text", label: "Text", type: "rich" },
      ...both("label", "Button text"),
      { key: "link", label: "Button link", hint: "For example /offers. Leave empty for a call and WhatsApp button." },
      { key: "image", label: "Photo", type: "photo", hint: "At least 1600 px wide.", max: 2400 },
      { key: "start", label: "First day (optional)", type: "date" },
      { key: "end", label: "Last day (optional)", type: "date" },
      { key: "active", label: "Show this banner", type: "switch" },
    ]}
    check={(b) => {
      fill(b, "title", "text", "label");
      if (!b.title.en.trim()) return "Add a title";
      if (b.link && !/^(\/|https:\/\/)/.test(b.link)) return "Start the link with / or https://";
      if (b.start && b.end && b.end < b.start) return "The last day is before the first day";
    }}
  />
);

export const FaqsAdmin = () => (
  <ListEditor
    ordered
    list="faqs"
    title="FAQs"
    singular="Question"
    intro="Shown on the FAQ page. The first five are on the home page, and the shop assistant answers from this list too."
    blank={{ topic: { en: "Orders", bn: "অর্ডার" }, q: words(), a: words() }}
    columns={[
      ["Topic", (f) => <span className="whitespace-nowrap">{f.topic.en}</span>],
      [
        "Question",
        (f) => (
          <span className="block min-w-64">
            {f.q.en}
            <span className="line-clamp-1 text-sm text-muted-foreground">{plain(f.a.en)}</span>
          </span>
        ),
      ],
    ]}
    fields={[...both("topic", "Topic"), ...both("q", "Question"), { key: "a", label: "Answer", type: "rich" }]}
    check={(f) => {
      fill(f, "topic", "q", "a");
      if (!f.topic.en || !f.q.en || !f.a.en) return "Add a topic, question and answer";
    }}
  />
);

// Text pages -------------------------------------------------------------------------

function Sections({ get, set }) {
  const rows = get("body") ?? [];
  const change = (i, patch) => set("body", rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="grid gap-4 sm:col-span-2">
      <p className="text-sm font-medium">Sections of the page</p>
      {rows.map((r, i) => (
        <fieldset key={r.key ?? i} className="grid gap-3 rounded-xl border bg-muted/40 p-4 sm:grid-cols-2">
          {["en", "bn"].map((l) => (
            <Input key={l} aria-label={`Section ${i + 1} heading (${l})`} placeholder={l === "en" ? "Heading in English" : "Heading in Bangla"} value={r.heading[l]} onChange={(e) => change(i, { heading: { ...r.heading, [l]: e.target.value } })} />
          ))}
          <RichField className="sm:col-span-2" label={`Text of section ${i + 1}`} value={r.text} onChange={(text) => change(i, { text })} />
          <Button variant="ghost" size="sm" className="justify-self-start text-destructive" onClick={() => set("body", rows.filter((_, j) => j !== i))}>
            <Icon icon={Trash2Icon} />
            Remove section
          </Button>
        </fieldset>
      ))}
      <Button variant="outline" size="sm" className="justify-self-start" onClick={() => set("body", [...rows, { key: uid(), heading: words(), text: words() }])}>
        <Icon icon={PlusIcon} />
        Add section
      </Button>
    </div>
  );
}

function TextPages() {
  const { pages, saveIn, removeFrom } = useStore();
  const allowed = useCan();
  const [item, setItem] = useState(null);
  const isNew = item && !pages.some((p) => p.id === item.id);
  const open = (p) => setItem({ ...p, body: p.body.map((s) => ({ ...s, key: uid() })) });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[70ch] text-sm text-muted-foreground">Terms, privacy, delivery and any other page you want. They are linked at the bottom of the website.</p>
        {allowed("pages.create") && (
          <Button onClick={() => setItem({ id: uid(), title: words(), body: [{ key: uid(), heading: words(), text: words() }], status: "published", seoTitle: words(), seoText: words() })}>
            <Icon icon={PlusIcon} />
            Add page
          </Button>
        )}
      </div>
      <Panel>
        <DataTable
          rows={pages}
          empty="No pages yet."
          cols={[
            ["Page", (p) => <span className="font-medium">{p.title.en}</span>],
            ["Web address", (p) => <span className="text-sm text-muted-foreground">/policy/{p.id}</span>],
            ["Status", (p) => <StatusBadge status={{ review: "needs approval", published: "published", hidden: "hidden" }[p.status]} tone={p.status === "published" ? "good" : p.status === "review" ? "pending" : "default"} />],
            [
              "",
              (p) => (
                <span className="flex justify-end">
                  {p.status !== "hidden" && (
                    <Button asChild variant="ghost" size="icon" className="size-9">
                      <Link to={`/policy/${p.id}`} target="_blank" title="Open" aria-label={`Open ${p.title.en}`}>
                        <Icon icon={ExternalLinkIcon} />
                      </Link>
                    </Button>
                  )}
                  {allowed("pages.update") && (
                    <Button variant="ghost" size="icon" className="size-9" title="Edit" aria-label={`Edit ${p.title.en}`} onClick={() => open(p)}>
                      <Icon icon={PencilIcon} />
                    </Button>
                  )}
                  {allowed("pages.delete") && <DeleteIcon label={`Delete ${p.title.en}`} title={`Delete “${p.title.en}”?`} text="Links to this page will stop working." onYes={() => act(removeFrom("pages", p.id), "Page deleted")} />}
                </span>
              ),
            ],
          ]}
        />
      </Panel>
      <Dialog open={!!item} onOpenChange={() => setItem(null)}>
        {item && (
          <DialogContent title={item.title.en || "New page"} className="max-w-4xl">
            <RecordForm
              initial={item}
              label="Save page"
              fields={[
                ...both("title", "Title"),
                {
                  key: "status",
                  label: "Status",
                  options: [
                    { value: "published", label: "Published" },
                    { value: "review", label: "Needs approval (visible with a note)" },
                    { value: "hidden", label: "Hidden" },
                  ],
                },
                { key: "body", render: ({ get, set }) => <Sections key="body" get={get} set={set} /> },
                ...both("seoTitle", "Title in Google (optional)"),
                ...both("seoText", "Text in Google (optional)"),
              ]}
              check={(p) => {
                fill(p, "title", "seoTitle", "seoText");
                p.body = p.body.filter((s) => s.heading.en.trim() || s.text.en.trim()).map(({ heading, text }) => ({ heading, text }));
                p.body.forEach((s) => fill(s, "heading", "text"));
                if (!p.title.en.trim()) return "Add an English title";
                if (!p.body.length) return "Add at least one section";
                if (isNew) {
                  p.id = slugify(p.title.en);
                  if (!p.id || pages.some((x) => x.id === p.id)) return "Another page uses this title";
                }
              }}
              onSave={async (p) => {
                const r = await saveIn("pages", p);
                if (await act(r, "Page saved")) setItem(null);
                return r;
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

function AboutPage() {
  const { about, saveSetting } = useStore();
  return (
    <Panel title="About page" action={<SeeIt to="/about">See the page</SeeIt>}>
      <div className="max-w-4xl p-5">
        <RecordForm
          initial={about}
          label="Save About page"
          fields={[...both("title", "Heading"), { key: "left", label: "Main text (large)", type: "rich" }, { key: "right", label: "Second text", type: "rich" }]}
          check={(a) => {
            fill(a, "title", "left", "right");
            if (!a.title.en.trim()) return "Add a heading";
          }}
          onSave={async (a) => {
            const r = await saveSetting("about", a);
            await act(r, "About page saved");
            return r;
          }}
        />
        <p className="mt-4 text-sm text-muted-foreground">The photo of this page is under Photos.</p>
      </div>
    </Panel>
  );
}

/** Edits a list that is saved as a whole, such as menu links or photo credits. */
function RowsForm({ rows: initial, blank, render, check, onSave, add, disabled }) {
  const [rows, setRows] = useState(initial);
  const change = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const swap = (i, j) => {
    const n = [...rows];
    [n[i], n[j]] = [n[j], n[i]];
    setRows(n);
  };
  const dirty = JSON.stringify(rows) !== JSON.stringify(initial);
  return (
    <fieldset disabled={disabled} className="grid gap-3 p-5">
      {rows.map((r, i) => (
        <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl border bg-muted/40 p-3 lg:flex-nowrap">
          <div className="grid min-w-0 grow gap-2 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">{render(r, (patch) => change(i, patch))}</div>
          <span className="flex">
            <Button variant="ghost" size="icon" className="size-9" disabled={!i} aria-label="Move up" onClick={() => swap(i, i - 1)}>
              <Icon icon={ArrowUpIcon} />
            </Button>
            <Button variant="ghost" size="icon" className="size-9" disabled={i === rows.length - 1} aria-label="Move down" onClick={() => swap(i, i + 1)}>
              <Icon icon={ArrowDownIcon} />
            </Button>
            <Button variant="ghost" size="icon" className="size-9 hover:text-destructive" aria-label="Remove" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
              <Icon icon={Trash2Icon} />
            </Button>
          </span>
        </div>
      ))}
      {!rows.length && <Empty icon={LinkIcon}>Nothing here yet.</Empty>}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => setRows([...rows, { id: uid(), ...structuredClone(blank) }])}>
          <Icon icon={PlusIcon} />
          {add}
        </Button>
        <Busy
          disabled={!dirty}
          onClick={async () => {
            const problem = rows.map(check).find(Boolean);
            if (problem) return void toast.error(problem);
            await onSave(rows);
          }}
        >
          Save changes
        </Busy>
        {dirty && <span className="text-sm text-muted-foreground">You have changes that are not saved.</span>}
      </div>
    </fieldset>
  );
}

function Credits() {
  const { credits, saveSetting } = useStore();
  const mayEdit = useCan()("pages.update");
  const input = (k, label) =>
    function Cell(r, set) {
      return <Input key={k} className="h-10 text-sm" aria-label={label} placeholder={label} value={r[k] ?? ""} onChange={(e) => set({ [k]: e.target.value })} />;
    };
  const cells = [input("title", "Photo"), input("by", "Photographer"), input("link", "Link to the photo"), input("license", "Licence"), input("licenseUrl", "Link to the licence")];
  return (
    <Panel title="Photo credits" action={<SeeIt to="/credits">See the page</SeeIt>}>
      <RowsForm
        key={credits.length}
        disabled={!mayEdit}
        rows={credits}
        blank={{ title: "", by: "", link: "", license: "", licenseUrl: "" }}
        add="Add credit"
        render={(r, set) => cells.map((c) => c(r, set))}
        check={(r) => (!r.title.trim() ? "Name the photo" : [r.link, r.licenseUrl].some((u) => u && !/^https?:\/\//.test(u)) ? "Start links with https://" : null)}
        onSave={(rows) => act(saveSetting("credits", rows), "Credits saved")}
      />
    </Panel>
  );
}

export function PagesAdmin() {
  const mayEdit = useCan()("pages.update");
  return (
    <Page title="Pages" intro="The text pages of the website.">
      <Tabs defaultValue="pages">
        <TabsList>
          <TabsTrigger value="pages">Text pages</TabsTrigger>
          {mayEdit && <TabsTrigger value="about">About page</TabsTrigger>}
          <TabsTrigger value="credits">Photo credits</TabsTrigger>
        </TabsList>
        <TabsContent value="pages">
          <TextPages />
        </TabsContent>
        <TabsContent value="about">
          <AboutPage />
        </TabsContent>
        <TabsContent value="credits">
          <Credits />
        </TabsContent>
      </Tabs>
    </Page>
  );
}

// Google -----------------------------------------------------------------------------

const paths = [
  ["/", "Home"],
  ["/shop", "All products"],
  ["/offers", "Offers"],
  ["/brands", "Brands"],
  ["/emi", "EMI"],
  ["/support", "Warranty & support"],
  ["/branches", "Branches"],
  ["/about", "About"],
  ["/contact", "Contact"],
  ["/faq", "FAQ"],
  ["/track", "Track order"],
];

export function SeoAdmin() {
  const { seo, saveSetting } = useStore();
  const mayEdit = useCan()("seo.update");
  const [item, setItem] = useState(null);
  return (
    <Page title="Google & SEO" intro="What people see when they find a page on Google. Leave a page on “Automatic” to use its own title. Products, categories and text pages have these fields in their own forms.">
      <Panel>
        <DataTable
          rows={paths.map(([path, name]) => ({ id: path, path, name, own: seo[path] }))}
          cols={[
            ["Page", (p) => <span className="font-medium">{p.name}</span>],
            ["Web address", (p) => <span className="text-sm text-muted-foreground">{p.path}</span>],
            ["Title in Google", (p) => p.own?.title?.en || <span className="text-muted-foreground">Automatic</span>],
            [
              "",
              (p) =>
                mayEdit && (
                  <span className="flex justify-end">
                    <Button variant="ghost" size="icon" className="size-9" title="Edit" aria-label={`Edit SEO of ${p.name}`} onClick={() => setItem(p)}>
                      <Icon icon={PencilIcon} />
                    </Button>
                  </span>
                ),
            ],
          ]}
        />
      </Panel>
      <Dialog open={!!item} onOpenChange={() => setItem(null)}>
        {item && (
          <DialogContent title={`${item.name} in Google`} className="max-w-3xl">
            <RecordForm
              initial={{ title: item.own?.title ?? words(), text: item.own?.text ?? words() }}
              label="Save"
              fields={[...both("title", "Title"), ...both("text", "Description", { type: "area", hint: "About 150 letters. Empty everything to go back to automatic." })]}
              onSave={async (v) => {
                fill(v, "title", "text");
                const empty = !v.title.en && !v.title.bn && !v.text.en && !v.text.bn;
                const r = await saveSetting("seo", { [item.path]: empty ? null : v });
                if (await act(r, "Saved")) setItem(null);
                return r;
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}

// Every sentence ---------------------------------------------------------------------

const groupNames = [...new Set(texts.map((x) => x.group))];
const slots = (s) => [...new Set(s.match(/\{\d\}/g) ?? [])];

export function TextsAdmin() {
  const { texts: own, saveSetting } = useStore();
  const mayEdit = useCan()("texts.update");
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [only, setOnly] = useState("");
  const [item, setItem] = useState(null);
  const [shown, setShown] = useState(40);
  const term = q.trim().toLowerCase();
  const list = texts.filter((x) => {
    const mine = own[x.en];
    return (!group || x.group === group) && (!only || mine) && (!term || [x.en, x.bn, mine?.en, mine?.bn].join(" ").toLowerCase().includes(term));
  });
  return (
    <Page title="Website words" intro="Every button, heading and message of the website, in English and Bangla. Search for the words you see on the page, then change them.">
      {!mayEdit && <ReadOnly />}
      <Filters>
        <Search
          value={q}
          onChange={(v) => {
            setQ(v);
            setShown(40);
          }}
          placeholder="Type words from the website, English or বাংলা"
        />
        <Pick label="Part of the website" all="Whole website" value={group} onChange={setGroup} options={groupNames.map((v) => ({ value: v, label: v }))} />
        <Pick label="Changed" all="All words" value={only} onChange={setOnly} options={[{ value: "yes", label: "Only words we changed" }]} />
      </Filters>
      <Panel title={`${list.length} ${list.length === 1 ? "text" : "texts"}`}>
        {list.length ? (
          <ul>
            {list.slice(0, shown).map((x) => {
              const mine = own[x.en];
              return (
                <li key={x.en} className="border-b last:border-0">
                  <button type="button" disabled={!mayEdit} onClick={() => setItem(x)} className="grid w-full gap-x-6 gap-y-1 px-5 py-3.5 text-left transition-colors hover:bg-muted/60 md:grid-cols-[1fr_1fr_10rem] md:items-center">
                    <span>{mine?.en || x.en}</span>
                    <span className="text-muted-foreground">{mine?.bn || x.bn}</span>
                    <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      {mine ? <StatusBadge status="changed" tone="good" /> : x.group}
                      {mayEdit && <Icon icon={PencilIcon} className="text-sm" />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty icon={LanguagesIcon}>No text matches. Try fewer words. Product names, FAQs and pages have their own menus.</Empty>
        )}
        {list.length > shown && (
          <div className="border-t p-4 text-center">
            <Button variant="outline" onClick={() => setShown(shown + 80)}>
              Show more
            </Button>
          </div>
        )}
      </Panel>
      <Dialog open={!!item} onOpenChange={() => setItem(null)}>
        {item && (
          <DialogContent title="Change these words" description={item.group} className="max-w-2xl">
            {slots(item.en).length > 0 && <p className="rounded-lg bg-muted p-3 text-sm">Keep {slots(item.en).join(" and ")} in the text. The website puts a number or a name there.</p>}
            <RecordForm
              initial={{ en: own[item.en]?.en || item.en, bn: own[item.en]?.bn || item.bn }}
              label="Save"
              fields={[
                { key: "en", label: "English", type: "area" },
                { key: "bn", label: "Bangla", type: "area" },
              ]}
              check={(v) => {
                if (!v.en.trim() || !v.bn.trim()) return "Write both languages";
                const lost = ["en", "bn"].flatMap((l) => slots(item[l]).filter((s) => !v[l].includes(s)));
                if (lost.length) return `Keep ${[...new Set(lost)].join(" and ")} in the text`;
              }}
              onSave={async (v) => {
                const r = await saveSetting("texts", { [item.en]: v });
                if (await act(r, "Words changed on the website")) setItem(null);
                return r;
              }}
            />
            {own[item.en] && (
              <Busy variant="ghost" size="sm" className="justify-self-start" onClick={async () => (await act(saveSetting("texts", { [item.en]: null }), "Back to the original words")) && setItem(null)}>
                Back to the original words
              </Busy>
            )}
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}

// Menus ------------------------------------------------------------------------------

export function MenusAdmin() {
  const { menus, pages, saveSetting } = useStore();
  const catalog = useCatalog();
  const mayEdit = useCan()("menus.update");
  const known = [
    ...paths,
    ["/cart", "Cart"],
    ["/wishlist", "Wishlist"],
    ["/compare", "Compare"],
    ["/login", "Sign in"],
    ...catalog.tree.map((c) => [`/category/${c.slug}`, `Category: ${c.name.en}`]),
    ...catalog.allBrands.map((b) => [`/brand/${b.slug}`, `Brand: ${b.name}`]),
    ...pages.map((p) => [`/policy/${p.id}`, `Page: ${p.title.en}`]),
  ];
  const tabs = [
    ["header", "Top menu", "The links beside “Shop” at the top of every page. Five or six fit well."],
    ["shop", "Bottom: Shop", "Shown after your categories at the bottom of every page."],
    ["help", "Bottom: Help", "The Help links at the bottom of every page."],
    ["company", "Bottom: Company", "Shown before your text pages at the bottom of every page."],
  ];
  return (
    <Page title="Menus" intro="The links at the top and bottom of the website. Categories and text pages are added by themselves." actions={<SeeIt />}>
      {!mayEdit && <ReadOnly />}
      <Tabs defaultValue="header">
        <TabsList>
          {tabs.map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(([v, l, about]) => (
          <TabsContent key={v} value={v}>
            <Panel title={l}>
              <p className="px-5 pt-4 text-sm text-muted-foreground">{about}</p>
              <RowsForm
                key={JSON.stringify(menus[v])}
                disabled={!mayEdit}
                rows={menus[v] ?? []}
                blank={{ to: "/offers", label: words() }}
                add="Add link"
                render={(r, set) => {
                  const own = !known.some(([to]) => to === r.to);
                  return (
                    <>
                      <Input className="h-10 text-sm" aria-label="Name in English" placeholder="Name in English" value={r.label.en} onChange={(e) => set({ label: { ...r.label, en: e.target.value } })} />
                      <Input className="h-10 text-sm" aria-label="Name in Bangla" placeholder="Name in Bangla" value={r.label.bn} onChange={(e) => set({ label: { ...r.label, bn: e.target.value } })} />
                      <Select
                        aria-label="Opens"
                        className="h-10 text-sm"
                        value={own ? "own" : r.to}
                        onValueChange={(to) => set({ to: to === "own" ? "https://" : to })}
                        options={[...known.map(([value, label]) => ({ value, label })), { value: "own", label: "Another web address…" }]}
                      />
                      {own && <Input className="h-10 text-sm" aria-label="Web address" placeholder="https://" value={r.to} onChange={(e) => set({ to: e.target.value.trim() })} />}
                    </>
                  );
                }}
                check={(r) => (!r.label.en.trim() ? "Name every link in English" : !/^(\/|https?:\/\/.+)/.test(r.to) ? "Start the web address with https://" : null)}
                onSave={(rows) => act(saveSetting("menus", { ...menus, [v]: rows.map((r) => ({ ...r, label: { en: r.label.en.trim(), bn: r.label.bn.trim() || r.label.en.trim() } })) }), "Menu saved")}
              />
            </Panel>
          </TabsContent>
        ))}
      </Tabs>
    </Page>
  );
}
