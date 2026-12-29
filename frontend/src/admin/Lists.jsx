import { ListEditor, On } from "./shared";
import { formatDate, taka } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";

export function Coupons() {
  const orders = useStore((s) => s.orders);
  const catalog = useCatalog();
  const uses = (code) => orders.filter((o) => o.totals.coupon === code && o.status !== "cancelled").length;
  return (
    <ListEditor
      list="coupons"
      title="Coupons"
      intro="A coupon is checked again when the order is placed. Dates follow Bangladesh time."
      singular="Coupon"
      blank={{ code: "", type: "percent", value: 10, minOrder: 0, maxDiscount: null, active: true, start: "", end: "", limit: null, categories: [] }}
      columns={[
        ["Code", (c) => c.code],
        ["Discount", (c) => (c.type === "percent" ? `${c.value}%${c.maxDiscount ? `, up to ${taka(c.maxDiscount)}` : ""}` : taka(c.value))],
        ["Minimum order", (c) => taka(c.minOrder)],
        ["For", (c) => (c.categories?.length ? c.categories.map((x) => catalog.category(x)?.name.en ?? x).join(", ") : "Everything")],
        ["Dates", (c) => <span className="whitespace-nowrap text-sm">{c.start || c.end ? `${c.start ? formatDate(c.start) : "Now"} to ${c.end ? formatDate(c.end) : "no end"}` : "Always"}</span>],
        ["Used", (c) => `${uses(c.code)}${c.limit ? ` of ${c.limit}` : ""}`],
        ["Status", (c) => <On on={c.active} />],
      ]}
      fields={[
        { key: "code", label: "Code" },
        {
          key: "type",
          label: "Type",
          options: [
            { value: "percent", label: "Percent off" },
            { value: "fixed", label: "Taka off" },
          ],
        },
        { key: "value", label: "Amount", type: "number" },
        { key: "maxDiscount", label: "Largest discount (৳, optional)", type: "number" },
        { key: "minOrder", label: "Minimum order (৳)", type: "number" },
        { key: "limit", label: "Total uses (optional)", type: "number" },
        { key: "start", label: "Starts (optional)", type: "date" },
        { key: "end", label: "Last day (optional)", type: "date" },
        { key: "categories", label: "Only for these categories", type: "many", wide: true, hint: "Choose none to include everything", options: catalog.tree.map((c) => ({ value: c.slug, label: c.name.en })) },
        { key: "active", label: "Active", type: "switch" },
      ]}
      check={(c, all) => {
        c.code = (c.code ?? "").trim().toUpperCase();
        c.minOrder ??= 0;
        if (!c.code) return "Add a code";
        if (all.some((x) => x.id !== c.id && x.code === c.code)) return "This code already exists";
        if (!(c.value > 0) || (c.type === "percent" && c.value > 100)) return "Enter a valid discount amount";
        if (c.minOrder < 0) return "Minimum order cannot be negative";
        if (c.limit != null && !(c.limit > 0)) return "Total uses must be 1 or more";
        if (c.start && c.end && c.end < c.start) return "The last day is before the start";
      }}
    />
  );
}

export const BranchesAdmin = () => (
  <ListEditor
    list="branches"
    title="Branches"
    intro="Active branches appear on the website. Add the map position only after checking it on site."
    singular="Branch"
    blank={{
      code: "",
      name: { en: "", bn: "" },
      address: { en: "", bn: "" },
      phone: "",
      email: "",
      hours: { en: "", bn: "" },
      services: { en: "", bn: "" },
      lat: "",
      lng: "",
      manager: "",
      active: true,
    }}
    columns={[
      ["Code", (b) => <span className="whitespace-nowrap">{b.code}</span>],
      ["Name", (b) => b.name.en],
      ["Address", (b) => <span className="block min-w-52">{b.address.en}</span>],
      ["Phone", (b) => <span className="whitespace-nowrap">{b.phone}</span>],
      ["Manager", (b) => b.manager || "–"],
      ["Status", (b) => <On on={b.active} />],
    ]}
    fields={[
      { key: "code", label: "Code" },
      { key: "manager", label: "Branch manager" },
      { key: "name.en", label: "Name (English)" },
      { key: "name.bn", label: "Name (Bangla)" },
      { key: "address.en", label: "Address (English)", wide: true },
      { key: "address.bn", label: "Address (Bangla)", wide: true },
      { key: "phone", label: "Phone" },
      { key: "email", label: "Email" },
      { key: "hours.en", label: "Opening hours (English)" },
      { key: "hours.bn", label: "Opening hours (Bangla)" },
      { key: "services.en", label: "Services (English)" },
      { key: "services.bn", label: "Services (Bangla)" },
      { key: "lat", label: "Map latitude", hint: "For example 23.7461" },
      { key: "lng", label: "Map longitude", hint: "For example 90.3742" },
      { key: "active", label: "Show on the website", type: "switch" },
    ]}
    check={(b, all) => {
      for (const k of ["name", "address", "hours", "services"]) {
        b[k] ??= { en: "", bn: "" };
        b[k].bn ||= b[k].en;
      }
      if (!b.code || !b.name.en || !b.address.en) return "Add a code, name and address";
      if (all.some((x) => x.id !== b.id && x.code === b.code)) return "This code is already used";
      const inRange = (v, max) => v !== "" && Math.abs(+v) <= max;
      if ((b.lat || b.lng) && !(inRange(b.lat, 90) && inRange(b.lng, 180))) return "Enter both map numbers, or leave both empty";
      if (!b.active && all.filter((x) => x.id !== b.id && x.active).length === 0) return "Keep at least one active branch";
    }}
  />
);
