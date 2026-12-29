import { Icon } from "@/components/ui/icon";
import { ArrowLeftRightIcon, HeartIcon, ShoppingBagIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useT } from "@/lib/i18n";
import { cn, taka, track } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";
import { ProductArt, scenePhoto } from "./ProductArt";

/** Shared cart and compare actions with their messages. */
export function useShopActions() {
  const { t } = useT();
  const add = useStore((s) => s.addToCart);
  const compare = useStore((s) => s.toggleCompare);
  const max = useStore((s) => s.settings.maxCompare);
  const openCart = () => window.dispatchEvent(new Event("mypower:open-cart"));
  return {
    addToCart: (product, variant, qty = 1, { quiet } = {}) => {
      const ok = add(product, variant, qty);
      if (!ok) toast.error(t("Only {0} in stock", "স্টকে আছে মাত্র {0}টি", variant.stock));
      else if (!quiet) openCart();
      return ok;
    },
    toggleCompare: (product) => {
      const r = compare(product.id);
      if (r === "category") toast.error(t("Compare products from one category at a time", "একবারে একই ক্যাটাগরির পণ্য তুলনা করুন"));
      if (r === "full") toast.error(t("You can compare up to {0} products", "সর্বোচ্চ {0}টি পণ্য তুলনা করা যায়", max));
      if (r === "added") toast.success(t("Added to compare", "তুলনায় যোগ হয়েছে"));
    },
  };
}

export const Price = ({ variant, className, size = "text-xl" }) => (
  <span className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
    <span className={cn("font-medium tabular-nums", size)}>{taka(variant.sale ?? variant.price)}</span>
    {variant.sale != null && <s className="tabular-nums text-muted-foreground">{taka(variant.price)}</s>}
  </span>
);

export const offOf = (v) => (v.sale != null ? Math.round((1 - v.sale / v.price) * 100) : 0);
export const OffBadge = ({ off, className }) =>
  off > 0 ? <span className={cn("bg-[#f6c945] px-2 py-0.5 text-xs font-medium tabular-nums text-[#0a1b2e]", className)}>−{off}%</span> : null;

/** Two facts that matter most when choosing in this category. */
const facts = {
  "lithium-batteries": ["energy", "weight"],
  "mobile-phones": ["network", "display"],
  audio: ["playtime", "connectivity"],
  smartwatches: ["display", "battery"],
  accessories: ["output", "connector", "compat"],
};

export function ProductCard({ product }) {
  const { t, pick } = useT();
  const { addToCart, toggleCompare } = useShopActions();
  const catalog = useCatalog();
  const wished = useStore((s) => s.wishlist.includes(product.id));
  const compared = useStore((s) => s.compare.includes(product.id));
  const toggleWish = useStore((s) => s.toggleWish);
  const swatches = useStore((s) => s.swatches);
  const [color, setColor] = useState(product.variants[0].options.color);
  const colors = [...new Set(product.variants.map((v) => v.options.color).filter(Boolean))];
  const inColor = product.variants.filter((v) => v.options.color === color);
  const variant = inColor.find((v) => v.stock > 0) ?? inColor[0] ?? product.variants[0];
  const url = `/product/${product.slug}`;
  const [ready, setReady] = useState(false);
  // The second picture fades in over the first, which stays solid so the card never looks washed out. Both zoom together: the admin's second photo, or the product in its own setting.
  const second = product.gallery?.[0] ? { src: product.gallery[0].src } : scenePhoto(product.art);
  const keys = facts[product.category] ?? catalog.specs(product.category).map((d) => d.key);
  const line = product.pack
    ? [`${(product.pack.wh / 1000).toFixed(1)} kWh`, `${product.pack.kg} kg`]
    : keys
        .map((k) => pick(product.specs[k]))
        .filter(Boolean)
        .slice(0, 2);
  const action = "grid size-10 place-items-center text-[#0a1b2e] transition-[opacity,color,background-color] duration-500 hover:text-[#0e8c9c]";
  const onHover = "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100";

  return (
    <Card className="lift group relative flex min-w-0 flex-col overflow-hidden">
      <div className="relative">
        <Link
          to={url}
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => track("select_item", { item_id: product.id })}
          className="tile relative aspect-square sm:aspect-[4/5]"
        >
          <ProductArt
            art={product.art}
            className={cn("transition-transform duration-700 ease-in-out group-hover:scale-[1.05] motion-reduce:transition-none", !variant.stock && "opacity-55")}
          />
          {second && (
            <img
              src={second.src}
              srcSet={second.srcSet}
              sizes="(min-width: 1024px) 20rem, 46vw"
              alt=""
              loading="lazy"
              decoding="async"
              onLoad={() => setReady(true)}
              className={cn(
                "absolute inset-0 hidden size-full bg-[#f1f4f6] object-cover opacity-0 transition-[transform,opacity] duration-700 ease-in-out will-change-[transform,opacity] group-hover:scale-[1.05] motion-reduce:transition-none [@media(hover:hover)]:block",
                ready && "group-hover:opacity-100",
              )}
            />
          )}
        </Link>
        <OffBadge off={offOf(variant)} className="pointer-events-none absolute left-3 top-3 sm:left-4 sm:top-4" />
        <div className="absolute right-1 top-1 flex flex-row-reverse sm:right-2 sm:flex-col sm:top-2">
          <button type="button" aria-pressed={wished} aria-label={t("Save to wishlist", "উইশলিস্টে রাখুন")} onClick={() => toggleWish(product.id)} className={cn(action, second && "group-hover:bg-white/85")}>
            <Icon icon={HeartIcon} className={cn("text-lg", wished && "fill-[#b42318] text-[#b42318]")} />
          </button>
          <button
            type="button"
            aria-pressed={compared}
            aria-label={t("Compare", "তুলনা করুন")}
            onClick={() => toggleCompare(product)}
            className={cn(action, second && "group-hover:bg-white/85", compared ? "text-[#0e8c9c]" : onHover)}
          >
            <Icon icon={ArrowLeftRightIcon} className="text-lg" />
          </button>
        </div>
      </div>
      <div className="flex grow flex-col border-t p-3.5 sm:p-5">
        <div className="flex min-h-6 items-center justify-between gap-2">
          <span className="truncate text-xs text-muted-foreground sm:text-sm">
            {catalog.brand(product.brand)?.name}
            {product.sample && t(", sample", ", নমুনা")}
          </span>
          {colors.length > 1 && (
            <span className="-mr-1 flex">
              {colors.map((c) => (
                <button key={c} type="button" aria-label={t(c, swatches[c]?.bn)} aria-pressed={c === color} onClick={() => setColor(c)} className="grid size-6 place-items-center">
                  <span
                    className={cn("size-3 rounded-full border border-black/15 dark:border-white/30", c === color && "ring-1 ring-foreground ring-offset-2 ring-offset-card")}
                    style={{ background: swatches[c]?.hex }}
                  />
                </button>
              ))}
            </span>
          )}
        </div>
        <h3 className="mt-1.5 text-[0.95rem] font-normal leading-normal sm:text-[1.0625rem]">
          <Link to={url} className="line-clamp-2 transition-colors group-hover:text-teal">
            {pick(product.name)}
          </Link>
        </h3>
        <p className="mt-1 hidden truncate text-sm text-muted-foreground sm:block">{line.join(" · ")}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-4">
          <p className="tabular-nums">
            {variant.sale != null && <s className="block text-xs text-muted-foreground sm:text-sm">{taka(variant.price)}</s>}
            <span className="text-lg tracking-tight sm:text-xl">{taka(variant.sale ?? variant.price)}</span>
          </p>
          {variant.stock > 0 ? (
            <Button
              variant="outline"
              size="icon"
              className="-mb-0.5 shrink-0 transition-colors duration-300 hover:border-primary hover:bg-primary hover:text-primary-foreground group-hover:border-primary"
              aria-label={t("Add to cart", "কার্টে যোগ করুন")}
              onClick={() => addToCart(product, variant)}
            >
              <Icon icon={ShoppingBagIcon} className="text-base" />
            </Button>
          ) : (
            <span className="pb-1 text-sm text-muted-foreground">{t("Out of stock", "স্টক শেষ")}</span>
          )}
        </div>
      </div>
    </Card>
  );
}

export const ProductGrid = ({ products, className }) => (
  <div className={cn("grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4", className)}>
    {products.map((p) => (
      <ProductCard key={p.id} product={p} />
    ))}
  </div>
);
