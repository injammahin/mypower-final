import { Link } from "react-router-dom";
import { PageHead } from "@/components/site/PageHead";
import { ProductArt } from "@/components/site/ProductArt";
import { Price, useShopActions } from "@/components/site/ProductCard";
import { Button } from "@/components/ui/button";
import { useSeo, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";

export default function Compare() {
  const { t, pick } = useT();
  const { compare, products, toggleCompare, clearCompare } = useStore();
  const { addToCart } = useShopActions();
  const catalog = useCatalog();
  const items = compare.map((id) => products.find((p) => p.id === id && p.status === "published")).filter(Boolean);
  useSeo(t("Compare products", "পণ্যের তুলনা"), undefined, { noindex: true });
  const cell = "border-b px-4 py-3 align-top";
  const text = (v) => (typeof v === "object" ? v?.en : v);
  return (
    <>
      <PageHead
        title={t("Compare products", "পণ্যের তুলনা")}
        intro={t("Rows that differ are highlighted.", "যেসব তথ্যে পার্থক্য আছে সেগুলো হাইলাইট করা।")}
      />
      <div className="wrap pt-10">
        {items.length === 0 ? (
          <div className="py-12 text-center">
            <p className="mb-5 text-xl font-medium">{t("Choose products to compare", "তুলনার জন্য পণ্য বেছে নিন")}</p>
            <Button
              variant="default"
              onClick={() => {
                clearCompare();
                ["p1", "p2", "p3"].forEach(toggleCompare);
              }}
            >
              {t("Compare the three MyPower batteries", "তিনটি মাই পাওয়ার ব্যাটারি তুলনা করুন")}
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr>
                    <td className={cn(cell, "w-44 min-w-32")} />
                    {items.map((p) => (
                      <th key={p.id} scope="col" className={cn(cell, "min-w-52 font-normal")}>
                        <Link to={`/product/${p.slug}`}>
                          <span className="tile aspect-[3/2] place-items-center">
                            <ProductArt art={p.art} />
                          </span>
                          <span className="mt-3 block text-lg font-medium leading-snug">{pick(p.name)}</span>
                        </Link>
                        <Price variant={p.variants[0]} className="my-2" />
                        <div className="flex flex-wrap items-center gap-3">
                          <Button size="sm" disabled={!p.variants[0].stock} onClick={() => addToCart(p, p.variants[0])}>
                            {t("Add to cart", "কার্টে যোগ করুন")}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => toggleCompare(p.id)}>
                            {t("Remove", "বাদ দিন")}
                          </Button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" className={cell}>
                      {t("Brand", "ব্র্যান্ড")}
                    </th>
                    {items.map((p) => (
                      <td key={p.id} className={cell}>
                        {catalog.brand(p.brand)?.name}
                      </td>
                    ))}
                  </tr>
                  {catalog.specs(items[0].category).filter((d) => items.some((p) => p.specs[d.key])).map((d) => {
                    const differs = new Set(items.map((p) => text(p.specs[d.key]))).size > 1;
                    return (
                      <tr key={d.key} className={differs ? "bg-muted" : ""}>
                        <th scope="row" className={cn(cell, "font-medium text-muted-foreground")}>
                          {pick(d.label)}
                        </th>
                        {items.map((p) => (
                          <td key={p.id} className={cn(cell, differs && "font-medium")}>
                            {pick(p.specs[d.key]) ?? "–"}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                  <tr>
                    <th scope="row" className={cn(cell, "font-medium text-muted-foreground")}>
                      {t("Warranty", "ওয়ারেন্টি")}
                    </th>
                    {items.map((p) => (
                      <td key={p.id} className={cell}>
                        {pick(p.warranty)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <Button variant="outline" className="mt-6" onClick={clearCompare}>
              {t("Clear all", "সব মুছুন")}
            </Button>
          </>
        )}
      </div>
    </>
  );
}
