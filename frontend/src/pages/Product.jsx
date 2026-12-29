import { Icon } from "@/components/ui/icon";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { ArrowLeftRightIcon, ChevronLeftIcon, ChevronRightIcon, ClipboardListIcon, HandCoinsIcon, HeartIcon, MapPinIcon, PhoneIcon, ShieldCheckIcon, StarIcon, TruckIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import NotFound from "./NotFound";
import { QtyStepper } from "@/components/site/CartSheet";
import { BatteryRequestForm, EnquiryForm, useForm, useRules, useServerError } from "@/components/site/EnquiryForm";
import { Rich } from "@/components/site/Rich";
import { waLink } from "@/components/site/Layout";
import { Crumbs } from "@/components/site/PageHead";
import { ProductArt, scenePhoto } from "@/components/site/ProductArt";
import { OffBadge, ProductGrid, offOf, useShopActions } from "@/components/site/ProductCard";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { cutouts } from "@/data/photos";
import { useSeo, useT } from "@/lib/i18n";
import { cn, formatDate, taka, track } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";
import { Stars } from "./Home";

export default function ProductPage() {
  const { slug } = useParams();
  const products = useStore((s) => s.products);
  const product = products.find((p) => p.slug === slug && p.status === "published");
  // An old web address leads to the new one.
  const moved = !product && products.find((p) => p.oldSlugs?.includes(slug) && p.status === "published");
  if (moved) return <Navigate to={`/product/${moved.slug}`} replace />;
  return product ? <Detail key={product.id} product={product} /> : <NotFound />;
}

/** Real pack dimensions from the leaflet, drawn to one scale. */
function SizeView({ pack }) {
  return (
    <svg viewBox="0 0 1300 560" className="w-full" role="img" aria-label={`${pack.len} × 435 × 255 mm`}>
      <g
        transform={`translate(${(1300 - pack.len * 0.8 - 300) / 2} 150)`}
        stroke="#0b67a8"
        strokeWidth="3"
        fontSize="34"
        fontWeight="400"
        fontFamily="inherit"
      >
        <path d={`M0 90 190 0h${pack.len * 0.8}l-190 90z`} fill="#5cc9f7" />
        <path d={`M0 90h${pack.len * 0.8}v204H0z`} fill="#16263a" />
        <path d={`M${pack.len * 0.8} 90l190-90v204l-190 90z`} fill="#0d1b2b" />
        <g stroke="#48617a" fill="none">
          <path d={`M0 330h${pack.len * 0.8}M0 318v24M${pack.len * 0.8} 318v24`} />
          <path d={`M${pack.len * 0.8 + 216} 0v204m-12-204h24m-24 204h24`} />
          <path d={`M${pack.len * 0.8 + 16} 312l190-90`} />
        </g>
        <g fill="#0a1b2e" stroke="none">
          <text x={pack.len * 0.4} y="378" textAnchor="middle">
            {pack.len} mm
          </text>
          <text x={pack.len * 0.8 + 130} y="306">
            435 mm
          </text>
          <text x={pack.len * 0.8 + 232} y="112" fontSize="28">
            255
          </text>
        </g>
      </g>
    </svg>
  );
}

/** Turns a YouTube link into its player address. Other links open as a normal video file. */
const youtube = (url) => url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)?.[1];

/** How much the magnifying glass enlarges, and how wide it is in pixels. */
const ZOOM = 2.4;
const GLASS = 210;

/** One large picture that slides, with every view as a small picture below it. A mouse over the large one shows a magnifying glass. */
function Gallery({ product }) {
  const { t, pick } = useT();
  const { art, pack } = product;
  const scene = product.gallery?.length ? null : scenePhoto(art);
  const views = [
    { key: "main", label: pick(product.name), node: <ProductArt art={art} alt={art.alt || pick(product.name)} loading="eager" fetchPriority="high" sizes="(min-width: 1024px) 48rem, 92vw" /> },
    ...(product.gallery ?? []).map((g, i) => ({
      key: `photo-${i}`,
      label: g.alt || t("Photo {0}", "ছবি {0}", i + 2),
      node: <img src={g.src} alt={g.alt || pick(product.name)} loading="lazy" className="size-full object-cover" />,
    })),
    pack && {
      key: "label",
      label: t("Label", "লেবেল"),
      node: (
        <div className="relative size-full">
          <ProductArt art={art} sizes="(min-width: 1024px) 60rem, 150vw" className="absolute left-[-30%] top-1/2 h-auto w-[160%] -translate-y-1/2 max-w-none p-0" />
        </div>
      ),
    },
    pack && { key: "size", label: t("Size", "মাপ"), node: <SizeView pack={pack} />, pad: true },
    scene && {
      key: "scene",
      label: t("In use", "ব্যবহারে"),
      node: <img src={scene.src} srcSet={scene.srcSet} sizes="(min-width: 1024px) 48rem, 92vw" alt="" loading="lazy" className="size-full object-cover" />,
    },
    scene && {
      key: "close",
      label: t("Close-up", "কাছ থেকে"),
      node: <ProductArt art={art} sizes="(min-width: 1024px) 50rem, 180vw" className="scale-[2.1] p-[11%] [transform-origin:50%_30%]" />,
    },
  ].filter(Boolean);
  const rail = useRef(null);
  const glass = useRef(null);
  const goal = useRef(0);
  const [active, setActive] = useState(0);
  const [frame, setFrame] = useState(null); // the size of the large picture while the glass is over it
  const go = (i) => {
    goal.current = (i + views.length) % views.length;
    setFrame(null);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.current.scrollTo({ left: goal.current * rail.current.clientWidth, behavior: still ? "instant" : "smooth" });
  };
  const look = (e) => {
    if (e.pointerType !== "mouse") return;
    const box = rail.current.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    if (frame?.w !== box.width) setFrame({ w: box.width, h: box.height });
    glass.current.style.transform = `translate(${x - GLASS / 2}px, ${y - GLASS / 2}px)`;
    glass.current.firstChild.style.transform = `translate(${GLASS / 2 - x * ZOOM}px, ${GLASS / 2 - y * ZOOM}px) scale(${ZOOM})`;
  };
  const arrow = "absolute top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#0a1b2e] shadow-md transition-colors duration-300 hover:bg-[#0a1b2e] hover:text-white";
  const seen = views[active] ?? views[0];
  return (
    <div className="min-w-0">
      <div
        role="group"
        aria-label={t("Product photos", "পণ্যের ছবি")}
        className="relative overflow-hidden rounded-xl"
        onKeyDown={(e) => {
          if (!["ArrowLeft", "ArrowRight"].includes(e.key) || !e.currentTarget.contains(e.target)) return;
          e.preventDefault();
          go(goal.current + (e.key === "ArrowRight" ? 1 : -1));
        }}
      >
        <div
          ref={rail}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
          onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          onScrollEnd={(e) => (goal.current = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        >
          {views.map((v, i) => (
            <Dialog key={v.key}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  tabIndex={i === active ? 0 : -1}
                  aria-label={t("Enlarge: {0}", "বড় করে দেখুন: {0}", v.label)}
                  onPointerMove={look}
                  onPointerLeave={() => setFrame(null)}
                  className={cn("tile relative aspect-square w-full shrink-0 cursor-zoom-in snap-center sm:aspect-[5/4]", v.pad && "p-[8%]")}
                >
                  {v.node}
                  {["label", "size"].includes(v.key) && <span className="absolute bottom-3 left-4 text-sm text-[#5b6876] mix-blend-multiply">{v.label}</span>}
                </button>
              </DialogTrigger>
              <DialogContent title={v.label} className="max-w-[min(92vw,60rem)]">
                <div className={cn("tile relative aspect-square max-h-[74dvh] w-full rounded-xl sm:aspect-[4/3]", v.pad && "p-[8%]")}>{v.node}</div>
              </DialogContent>
            </Dialog>
          ))}
        </div>
        <div
          ref={glass}
          aria-hidden="true"
          style={{ width: GLASS, height: GLASS }}
          className={cn(
            "pointer-events-none absolute left-0 top-0 z-10 overflow-hidden rounded-full bg-white shadow-[0_0_0_3px_#fff,0_14px_40px_rgb(10_27_46/0.4)] transition-opacity duration-200",
            !frame && "opacity-0",
          )}
        >
          <div className={cn("tile absolute left-0 top-0 origin-top-left", seen.pad && "p-[8%]")} style={{ width: frame?.w, height: frame?.h }}>
            {frame && seen.node}
          </div>
        </div>
        {views.length > 1 && (
          <>
            <button type="button" aria-label={t("Previous photo", "আগের ছবি")} onClick={() => go(goal.current - 1)} className={cn(arrow, "left-3 sm:left-4")}>
              <Icon icon={ChevronLeftIcon} className="text-xl" />
            </button>
            <button type="button" aria-label={t("Next photo", "পরের ছবি")} onClick={() => go(goal.current + 1)} className={cn(arrow, "right-3 sm:right-4")}>
              <Icon icon={ChevronRightIcon} className="text-xl" />
            </button>
          </>
        )}
      </div>
      {views.length > 1 && (
        <div className="mt-3 flex gap-3 overflow-x-auto p-0.5 [scrollbar-width:none]">
          {views.map((v, i) => (
            <button
              key={v.key}
              type="button"
              aria-label={t("Show: {0}", "দেখুন: {0}", v.label)}
              aria-current={i === active || undefined}
              onClick={() => go(i)}
              className={cn(
                "tile relative aspect-square w-[calc((100%-3rem)/5)] min-w-16 shrink-0 rounded-lg transition-[opacity,box-shadow] duration-300",
                v.pad && "p-[2%]",
                i === active ? "ring-2 ring-foreground" : "opacity-65 hover:opacity-100",
              )}
            >
              {v.node}
            </button>
          ))}
        </div>
      )}
      {product.video && (
        <div className="mt-3 aspect-video overflow-hidden rounded-xl bg-[#0a1621] sm:mt-5">
          {youtube(product.video) ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${youtube(product.video)}`}
              title={t("Product video", "পণ্যের ভিডিও")}
              loading="lazy"
              allowFullScreen
              className="size-full border-0"
            />
          ) : (
            <video src={product.video} controls preload="metadata" className="size-full" />
          )}
        </div>
      )}
      {product.sample && (
        <p className="mt-4 text-sm text-muted-foreground">
          {t(
            "Sample item with a stock photo. The real product, its brand and its colour will look different.",
            "এটি নমুনা পণ্যের স্টক ছবি। আসল পণ্য, ব্র্যান্ড ও রঙ দেখতে ভিন্ন হবে।",
          )}
        </p>
      )}
    </div>
  );
}

/** The four numbers people compare first, set large. Batteries only. */
function Highlights({ pack }) {
  const { t } = useT();
  const items = [
    [(pack.wh / 1000).toFixed(1), "kWh", t("Energy", "মোট শক্তি")],
    [pack.ah, "Ah", t("Capacity", "ক্যাপাসিটি")],
    [pack.hours.join("–"), "h", t("Full charge at 30A", "30A চার্জারে ফুল চার্জ")],
    [pack.kg, "kg", t("Weight", "ওজন")],
  ];
  return (
    <section className="dark mt-20 bg-[#0a1621] text-foreground lg:mt-28">
      <dl className="wrap grid grid-cols-2 gap-x-6 gap-y-10 py-14 lg:grid-cols-4 lg:py-20">
        {items.map(([value, unit, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-2 border-t border-white/20 pt-5">
            <dt className="text-sm text-[#9fb1bf]">{label}</dt>
            <dd className="text-4xl tabular-nums tracking-tight lg:text-6xl">
              {value}
              <span className="ml-1.5 text-lg tracking-normal text-teal lg:text-2xl">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Reviews({ product }) {
  const { t, lang } = useT();
  const r = useRules();
  const { reviews, addReview, me } = useStore();
  const tell = useServerError();
  const mine = reviews.filter((x) => x.pid === product.id && x.status === "approved");
  const [sent, setSent] = useState(false);
  const [stars, setStars] = useState(5);
  const f = useForm(
    { name: me?.name ?? "", text: "" },
    (v) => ({ name: r.required(v.name), text: r.required(v.text) }),
    async (v) => {
      const res = await addReview({ pid: product.id, stars, ...v });
      if (res.error) return f.setErrors({ text: tell(res) });
      f.setValues((s) => ({ ...s, text: "" }));
      setSent(true);
    },
  );
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <div>
        {mine.length === 0 ? (
          <p className="text-lg text-muted-foreground">
            {t(
              "No reviews yet. Used this product? Write the first one.",
              "এখনও রিভিউ নেই। পণ্যটি ব্যবহার করেছেন? প্রথম রিভিউটি লিখুন।",
            )}
          </p>
        ) : (
          <ul>
            {mine.map((x) => (
              <li key={x.id} className="border-b py-4 first:pt-0">
                <p className="flex items-center gap-3">
                  <strong>{x.name}</strong>
                  <Stars n={x.stars} />
                  <span className="ml-auto text-sm text-muted-foreground">{formatDate(x.at, lang)}</span>
                </p>
                <p className="mt-1">{x.text}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form noValidate onSubmit={f.submit} className="grid gap-4">
        <div role="radiogroup" aria-label={t("Rating", "রেটিং")} className="flex text-2xl">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={stars === n}
              aria-label={`${n}/5`}
              onClick={() => setStars(n)}
              className={cn("p-1.5", n <= stars ? "text-gold" : "text-input")}
            >
              <Icon icon={StarIcon} className={cn(n <= stars && "fill-current")} />
            </button>
          ))}
        </div>
        <Field label={t("Name", "নাম")} error={f.errors.name}>
          <Input {...f.bind("name")} />
        </Field>
        <Field label={t("Your review", "আপনার রিভিউ")} error={f.errors.text}>
          <Textarea {...f.bind("text")} />
        </Field>
        <Button type="submit" className="justify-self-start" disabled={f.busy}>
          {t("Send review", "রিভিউ পাঠান")}
        </Button>
        {sent && (
          <p role="status" className="text-sm text-success">
            {t("Thank you. We read each review before it appears here.", "ধন্যবাদ। আমরা পড়ে দেখার পর রিভিউটি এখানে দেখা যাবে।")}
          </p>
        )}
      </form>
    </div>
  );
}

function Detail({ product }) {
  const { t, pick } = useT();
  const navigate = useNavigate();
  const { addToCart, toggleCompare } = useShopActions();
  const { products, wishlist, compare, recent, settings, branches, swatches, toggleWish, viewed } = useStore();
  const catalog = useCatalog();
  const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const [vid, setVid] = useState(first.id);
  const [qty, setQty] = useState(1);
  const variant = product.variants.find((v) => v.id === vid) ?? first;
  const category = catalog.category(product.category);
  const child = catalog.category(product.extra?.[0]);
  const brand = catalog.brand(product.brand);
  const colors = [...new Set(product.variants.map((v) => v.options.color).filter(Boolean))];
  const storages = product.variants.filter((v) => v.options.storage && v.options.color === variant.options.color);
  const wished = wishlist.includes(product.id),
    compared = compare.includes(product.id);
  const price = variant.sale ?? variant.price;
  const rows = catalog.specs(product.category).filter((d) => product.specs[d.key]);

  useSeo(pick(product.seoTitle) || pick(product.name), pick(product.seoText) || pick(product.short), {
    image: product.art.photo ? undefined : cutouts[product.art.img]?.src,
    // Search engines get price data only for real products. Sample items have none to give.
    data: product.sample
      ? undefined
      : {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name.en,
          description: product.short.en,
          sku: variant.sku,
          brand: { "@type": "Brand", name: brand?.name },
          offers: product.variants.map((v) => ({
            "@type": "Offer",
            sku: v.sku,
            price: v.sale ?? v.price,
            priceCurrency: "BDT",
            availability: `https://schema.org/${v.stock ? "InStock" : "OutOfStock"}`,
          })),
        },
    noindex: !!product.sample,
  });
  useEffect(() => {
    viewed(product.id);
    track("view_item", { item_id: product.id, item_name: product.name.en, category: product.category, price, currency: "BDT" });
  }, [product.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const buyRef = useRef(null);
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting));
    io.observe(buyRef.current);
    return () => io.disconnect();
  }, []);

  const choose = (v) => {
    setVid(v.id);
    setQty(1);
  };
  const pickColor = (color) => {
    const same = product.variants.filter((v) => v.options.color === color);
    choose(same.find((v) => v.options.storage === variant.options.storage && v.stock) ?? same.find((v) => v.stock) ?? same[0]);
  };
  const buyNow = () => {
    if (addToCart(product, variant, qty, { quiet: true })) navigate("/checkout");
  };
  // The same category first. Phones and accessories are then filled up to four with other picks.
  const others = products.filter((p) => p.id !== product.id && p.status === "published");
  const related = [
    ...others.filter((p) => p.category === product.category),
    ...(product.pack ? [] : others.filter((p) => p.category !== product.category && !p.pack && p.featured)),
  ].slice(0, 4);
  const seen = recent
    .filter((id) => id !== product.id)
    .map((id) => products.find((p) => p.id === id && p.status === "published"))
    .filter(Boolean)
    .slice(0, 4);

  // The same pack from each battery company, in the order of the categories.
  const companyOf = (p) => catalog.children("lithium-batteries").find((c) => p.extra?.includes(c.slug));
  const companies = !product.pack
    ? []
    : catalog.children("lithium-batteries").flatMap((c) => {
        const p =
          companyOf(product)?.slug === c.slug
            ? product
            : products.find((x) => x.status === "published" && x.pack?.volts === product.pack.volts && x.pack.ah === product.pack.ah && companyOf(x)?.slug === c.slug);
        return p ? [{ c, p, v: p.variants[0] }] : [];
      });

  const stock =
    variant.stock === 0
      ? t("Out of stock", "স্টক শেষ")
      : variant.stock <= settings.lowStock
        ? t("Only {0} left", "মাত্র {0}টি আছে", variant.stock)
        : t("In stock", "স্টকে আছে");
  // Named branches help only when there is a choice of them.
  const here = branches.filter((b) => b.active && variant.at[b.id] > 0 && branches.filter((x) => x.active).length > 1).map((b) => pick(b.name));
  const textLink = "underline decoration-input underline-offset-4 transition-colors hover:decoration-foreground";

  return (
    <>
      <div className="wrap pt-6">
        <Crumbs
          items={[
            category && [pick(category.name), `/category/${category.slug}`],
            child?.parent && [pick(child.name), `/category/${child.slug}`],
            [pick(product.name)],
          ]}
        />
      </div>
      <div className="wrap grid gap-10 pt-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-16">
        <Gallery product={product} />
        <div>
          <div className="lg:sticky lg:top-28">
            <div className="flex items-center justify-between gap-4 text-sm">
              <Link to={`/brand/${brand?.slug}`} className="text-muted-foreground transition-colors hover:text-foreground">
                {brand?.name}
              </Link>
              <div className="-mr-2.5 flex">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-pressed={compared}
                  aria-label={compared ? t("In compare", "তুলনায় আছে") : t("Compare", "তুলনা করুন")}
                  onClick={() => toggleCompare(product)}
                >
                  <Icon icon={ArrowLeftRightIcon} className={cn("text-lg", compared && "text-teal")} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-pressed={wished}
                  aria-label={t("Save to wishlist", "উইশলিস্টে রাখুন")}
                  onClick={() => toggleWish(product.id)}
                >
                  <Icon icon={HeartIcon} className={cn("text-lg", wished && "fill-destructive text-destructive")} />
                </Button>
              </div>
            </div>
            <h1 className="mt-2 text-[clamp(1.75rem,1.4rem+1.5vw,2.5rem)] font-normal leading-[1.15] tracking-[-0.025em] [:lang(bn)_&]:leading-[1.35] [:lang(bn)_&]:tracking-normal">
              {pick(product.name)}
            </h1>
            <p className="mt-3 text-muted-foreground">{pick(product.short)}</p>
            <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="flex items-baseline gap-3 tabular-nums">
                <span className="text-3xl tracking-tight lg:text-4xl">{taka(price)}</span>
                {variant.sale != null && <s className="text-muted-foreground">{taka(variant.price)}</s>}
                <OffBadge off={offOf(variant)} />
              </p>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className={cn("size-1.5 rounded-full", variant.stock ? "bg-success" : "bg-destructive")} />
                {stock}
              </p>
            </div>

            <div className="mt-6 border-t" />
            {colors.length > 0 && (
              <div className="mt-8">
                <p className="mb-2 text-sm">
                  {t("Colour", "রঙ")}:{" "}
                  <span className="text-muted-foreground">{t(variant.options.color, swatches[variant.options.color]?.bn)}</span>
                </p>
                <div className="flex gap-3">
                  {colors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={c === variant.options.color}
                      aria-label={t(c, swatches[c]?.bn)}
                      onClick={() => pickColor(c)}
                      className={cn(
                        "size-9 rounded-full border-3 border-background ring-1 ring-input",
                        c === variant.options.color && "ring-primary",
                      )}
                      style={{ background: swatches[c]?.hex }}
                    />
                  ))}
                </div>
              </div>
            )}
            {storages.length > 0 && (
              <div className="mt-6">
                <p className="mb-2 text-sm">{t("RAM / storage", "র‍্যাম / স্টোরেজ")}</p>
                <div className="grid grid-cols-2 gap-3">
                  {storages.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={v.id === vid}
                      onClick={() => choose(v)}
                      className={cn(
                        "rounded-lg border border-input px-4 py-3 text-left text-sm transition-colors hover:border-foreground/40",
                        v.id === vid && "border-primary ring-1 ring-primary",
                        !v.stock && "opacity-55",
                      )}
                    >
                      <span className="block font-medium">{v.options.storage}</span>
                      <span className="text-sm tabular-nums">
                        {v.stock ? taka(v.sale ?? v.price) : t("Out of stock", "স্টক শেষ")}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {companies.length > 1 && (
              <div className="mt-6">
                <p className="mb-2 text-sm">{t("Company", "কোম্পানি")}</p>
                <div className="grid grid-cols-3 gap-3">
                  {companies.map(({ c, p, v }) => (
                    <Link
                      key={c.slug}
                      to={`/product/${p.slug}`}
                      replace
                      preventScrollReset
                      aria-current={p.id === product.id ? "true" : undefined}
                      className={cn(
                        "rounded-lg border border-input px-3 py-3 text-left text-sm transition-colors hover:border-foreground/40 sm:px-4",
                        p.id === product.id && "border-primary ring-1 ring-primary",
                        !v.stock && "opacity-55",
                      )}
                    >
                      <span className="block font-medium">{pick(c.name)}</span>
                      <span className="text-sm tabular-nums">{v.stock ? taka(v.sale ?? v.price) : t("Out of stock", "স্টক শেষ")}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div ref={buyRef} className="mt-8 grid gap-3">
              <div className="flex gap-3">
                <QtyStepper value={qty} max={Math.max(1, variant.stock)} onChange={setQty} className="shrink-0 [&_button]:size-12" />
                <Button size="lg" className="grow px-3" disabled={!variant.stock} onClick={() => addToCart(product, variant, qty)}>
                  {t("Add to cart", "কার্টে যোগ করুন")}
                </Button>
              </div>
              <Button size="lg" variant="outline" disabled={!variant.stock} onClick={buyNow}>
                {t("Buy now", "এখনই কিনুন")}
              </Button>
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <a
                href={waLink(settings.phone, `${product.name.en} (${variant.sku})`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 py-1 transition-colors hover:text-teal"
                onClick={() => track("click_whatsapp", { placement: "product" })}
              >
                <Icon icon={faWhatsapp} className="text-base text-[#128c4a]" />
                WhatsApp
              </a>
              <a
                href={`tel:${settings.phone}`}
                className="inline-flex items-center gap-2 py-1 transition-colors hover:text-teal"
                onClick={() => track("click_to_call", { placement: "product" })}
              >
                <Icon icon={PhoneIcon} />
                {settings.phone}
              </a>
              <Dialog>
                <DialogTrigger className="py-1 transition-colors hover:text-teal">{t("Ask a question", "প্রশ্ন করুন")}</DialogTrigger>
                <DialogContent title={t("Ask about this product", "পণ্যটি সম্পর্কে জানুন")}>
                  <EnquiryForm product={product} />
                </DialogContent>
              </Dialog>
            </p>

            <ul className="mt-6 grid gap-3 rounded-xl bg-muted p-5 text-sm">
              {[
                [ShieldCheckIcon, pick(product.warranty)],
                [
                  TruckIcon,
                  product.pack && settings.feeBattery === ""
                    ? t("Battery delivery confirmed by phone", "ব্যাটারি ডেলিভারি ফোনে নিশ্চিত করা হয়")
                    : product.pack
                      ? t("Battery delivery {0}", "ব্যাটারি ডেলিভারি {0}", taka(settings.feeBattery))
                      : t("Delivery from {0}", "ডেলিভারি {0} থেকে", taka(settings.feeDhaka)),
                ],
                product.pack && settings.payEmi && [HandCoinsIcon, <Link key="emi" to={`/emi?product=${product.id}`} className={textLink}>{t("Ask about EMI for this product", "এই পণ্যের কিস্তি সম্পর্কে জানুন")}</Link>],
                product.pack && [
                  ClipboardListIcon,
                  <Dialog key="request">
                    <DialogTrigger className={cn("text-left", textLink)}>{t("Fill in the request form", "অনুরোধ ফর্ম পূরণ করুন")}</DialogTrigger>
                    <DialogContent title={t("Battery request form", "ব্যাটারি অনুরোধ ফর্ম")}>
                      <BatteryRequestForm product={product} price={price} qty={qty} />
                    </DialogContent>
                  </Dialog>,
                ],
                here.length > 0 && [MapPinIcon, t("In stock at {0}", "স্টকে আছে: {0}", here.join(", "))],
              ]
                .filter(Boolean)
                .map(([icon, text], i) => (
                  <li key={i} className="flex gap-3">
                    <Icon icon={icon} className="mt-0.5 text-base text-teal" />
                    <span>{text}</span>
                  </li>
                ))}
            </ul>

            <Accordion type="single" collapsible defaultValue="about" className="mt-4">
              <AccordionItem value="about" title={t("Description", "বিবরণ")}>
                <Rich>{pick(product.description)}</Rich>
              </AccordionItem>
              <AccordionItem value="delivery" title={t("Delivery & payment", "ডেলিভারি ও পেমেন্ট")}>
                <p>
                  {product.pack && settings.feeBattery === ""
                    ? t(
                        "Our team confirms battery delivery and its charge by phone.",
                        "ব্যাটারি ডেলিভারি ও চার্জ আমাদের টিম ফোনে নিশ্চিত করে।",
                      )
                    : product.pack
                      ? t("Battery delivery {0}", "ব্যাটারি ডেলিভারি {0}", taka(settings.feeBattery))
                      : t("Delivery {0} in Dhaka, {1} elsewhere", "ডেলিভারি ঢাকায় {0}, ঢাকার বাইরে {1}", taka(settings.feeDhaka), taka(settings.feeOutside))}
                </p>
                {product.pack && settings.payEmi && (
                  <p className="mt-2">
                    {t("Want to pay in instalments?", "কিস্তিতে কিনতে চান?")}{" "}
                    <Link to={`/emi?product=${product.id}`} className={cn("text-foreground", textLink)}>
                      {t("Request EMI", "EMI অনুরোধ করুন")}
                    </Link>
                  </p>
                )}
              </AccordionItem>
              <AccordionItem value="warranty" title={t("Warranty & returns", "ওয়ারেন্টি ও রিটার্ন")}>
                <p>{pick(product.warranty)}</p>
                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-foreground">
                  {[
                    ["/policy/warranty", t("Warranty terms", "ওয়ারেন্টির শর্ত")],
                    ["/policy/returns", t("Returns & refunds", "রিটার্ন ও রিফান্ড")],
                    ["/support", t("Register a product", "পণ্য রেজিস্টার করুন")],
                  ].map(([to, l]) => (
                    <Link key={to} to={to} className={textLink}>
                      {l}
                    </Link>
                  ))}
                </p>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
      </div>

      {product.pack && <Highlights pack={product.pack} />}

      <section className="wrap grid gap-8 pt-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <div>
          <h2 className="h-section">{t("Specifications", "স্পেসিফিকেশন")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">SKU {variant.sku}</p>
        </div>
        <dl className="grid gap-x-12 border-t sm:grid-cols-2">
          {rows.map((d) => (
            <div key={d.key} className="border-b py-4">
              <dt className="text-sm text-muted-foreground">{pick(d.label)}</dt>
              <dd className="mt-1">{pick(product.specs[d.key])}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap pt-20">
        <h2 className="h-section mb-8">{t("Reviews", "রিভিউ")}</h2>
        <Reviews product={product} />
      </section>
      {related.length > 0 && (
        <section className="wrap pt-20">
          <h2 className="h-section mb-8">{t("You may also like", "আরও দেখতে পারেন")}</h2>
          <ProductGrid products={related} />
        </section>
      )}
      {seen.length > 0 && (
        <section className="wrap pt-20">
          <h2 className="h-section mb-8">{t("You looked at", "আপনি দেখেছেন")}</h2>
          <ProductGrid products={seen} />
        </section>
      )}

      {/* Stays out of the way while the main buttons are on screen. */}
      <div
        inert={!showBar}
        className={cn(
          "no-print fixed inset-x-0 bottom-0 z-40 border-t bg-background transition-transform duration-300",
          !showBar && "translate-y-full",
        )}
      >
        <div className="wrap flex items-center gap-3 py-2.5">
          <span className="tile hidden size-12 shrink-0 sm:grid">
            <ProductArt art={product.art} />
          </span>
          <span className="mr-auto min-w-0">
            <span className="hidden truncate text-sm sm:block">{pick(product.name)}</span>
            <span className="tabular-nums sm:text-sm sm:text-muted-foreground">{taka(price * qty)}</span>
          </span>
          <Button variant="outline" disabled={!variant.stock} onClick={buyNow}>
            {t("Buy now", "এখনই কিনুন")}
          </Button>
          <Button disabled={!variant.stock} onClick={() => addToCart(product, variant, qty)}>
            {t("Add to cart", "কার্টে যোগ করুন")}
          </Button>
        </div>
      </div>
    </>
  );
}
