import { Icon } from "@/components/ui/icon";
import { ArrowRightIcon, BatteryChargingIcon, HandCoinsIcon, HeadsetIcon, PhoneIcon, PlayIcon, ShieldCheckIcon, ShoppingBagIcon, StarIcon } from "lucide-react";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CategoryPicture } from "@/components/site/CategoryPicture";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { waLink } from "@/components/site/Layout";
import { Rich } from "@/components/site/Rich";
import { ProductArt } from "@/components/site/ProductArt";
import { ProductGrid, useShopActions } from "@/components/site/ProductCard";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/controls";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { easyBike } from "@/data/photos";
import { useSeo, useSiteName, useT } from "@/lib/i18n";
import { cn, formatDate, taka, track } from "@/lib/utils";
import { useStore } from "@/store";
import { useBatteries, useCatalog } from "@/store/catalog";

const kwh = (p) => (p.pack.wh / 1000).toFixed(1);

function ModelPicker({ batteries, value, onChange, className }) {
  const { t } = useT();
  return (
    <div
      role="radiogroup"
      aria-label={t("Battery model", "ব্যাটারির মডেল")}
      className={cn("inline-grid max-w-full auto-cols-fr grid-flow-col rounded-lg border border-input bg-card p-1", className)}
    >
      {batteries.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={p.id === value}
          onClick={() => onChange(p.id)}
          className={cn(
            "whitespace-nowrap rounded-md px-3 py-2 text-sm tabular-nums transition-colors sm:px-5",
            p.id === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {p.specs.voltage} · {p.specs.capacity}
        </button>
      ))}
    </div>
  );
}

const Figure = ({ value, unit, label, className }) => (
  <div className={cn("flex flex-col-reverse gap-1", className)}>
    <dt className="text-sm text-[#9fb1bf]">{label}</dt>
    <dd className="text-3xl tabular-nums tracking-tight xl:text-4xl">
      {value}
      <span className="ml-1.5 text-base tracking-normal text-teal">{unit}</span>
    </dd>
  </div>
);

function Hero() {
  const { t, pick } = useT();
  const home = useStore((s) => s.home);
  const batteries = useBatteries();
  const [id, setId] = useState("p3");
  const p = batteries.find((x) => x.id === id) ?? batteries[0];
  if (!p) return null;
  const longest = Math.max(...batteries.map((x) => x.pack.len));

  return (
    <section className="dark stage relative flex flex-col overflow-hidden text-foreground lg:min-h-[min(calc(100svh-7.3rem),56rem)]">
      <div className="stage-floor absolute inset-x-0 bottom-0 h-[42%] lg:h-[34%]" aria-hidden="true" />

      <div className="wrap relative grid gap-6 pt-9 lg:grid-cols-[1.9fr_1fr] lg:items-end lg:pt-14">
        <h1 className="text-[clamp(2.75rem,1.5rem+3.4vw,4.75rem)] font-normal leading-[1.02] tracking-[-0.045em] [:lang(bn)_&]:text-[clamp(2.5rem,1.5rem+2.8vw,4.25rem)] [:lang(bn)_&]:leading-[1.22] [:lang(bn)_&]:tracking-normal">
          <span className="block">
            {pick(home.line1)} <span className="block sm:inline">{pick(home.line2)}</span>
          </span>
          <span className="block text-gold">{pick(home.line3)}</span>
        </h1>
        <div className="lg:justify-self-end">
          <p className="max-w-[38ch] text-[#b4c3cf] lg:text-lg">{pick(home.intro)}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="accent">
              <Link to="/category/lithium-batteries">{t("Shop batteries", "ব্যাটারি দেখুন")}</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/25 bg-transparent hover:bg-white/10">
              <Link to="/shop">{t("All products", "সব পণ্য")}</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* The battery's width is drawn to scale, so the three models can be compared. */}
      <div className="wrap relative flex grow flex-col justify-end pt-10 lg:pt-4">
        <dl className="absolute inset-x-0 bottom-[42%] hidden justify-between xl:flex" aria-live="polite">
          <Figure value={kwh(p)} unit="kWh" label={t("Energy", "মোট শক্তি")} />
          <Figure value={p.pack.hours.join("–")} unit="h" label={t("Full charge at 30A", "30A চার্জারে ফুল চার্জ")} className="text-right" />
        </dl>
        <Link
          to={`/product/${p.slug}`}
          aria-label={pick(p.name)}
          className="relative mx-auto block transition-[width] duration-700 ease-out"
          style={{ width: `min(${(p.pack.len / longest) * 100}%, ${(p.pack.len / longest) * 51}rem)` }}
        >
          <ProductArt
            key={p.id}
            art={p.art}
            alt={pick(p.name)}
            sizes="(min-width: 1024px) 60vw, 100vw"
            loading="eager"
            fetchPriority="high"
            className="relative h-auto p-0 duration-700 animate-in fade-in-0"
          />
          <span className="relative block h-14 overflow-hidden sm:h-20" aria-hidden="true">
            <ProductArt art={p.art} loading="eager" sizes="(min-width: 1024px) 60vw, 100vw" className="reflection h-auto p-0 [filter:none]" />
            <span className="absolute inset-x-0 bottom-1 flex items-center gap-3 text-sm text-[#b4c3cf]">
              <span className="h-2.5 w-px bg-current" />
              <span className="h-px grow bg-current opacity-30" />
              <span className="tabular-nums">{p.pack.len} mm</span>
              <span className="h-px grow bg-current opacity-30" />
              <span className="h-2.5 w-px bg-current" />
            </span>
          </span>
        </Link>
      </div>

      <div className="wrap relative mt-7 pb-6 lg:pb-8">
        <div role="radiogroup" aria-label={t("Battery model", "ব্যাটারির মডেল")} className="mr-14 grid grid-cols-3 gap-2 sm:gap-5 lg:mr-20">
          {batteries.map((b) => (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={b.id === p.id}
              onClick={() => setId(b.id)}
              className={cn(
                "flex flex-wrap items-baseline justify-between gap-x-4 border-t pt-4 text-left transition-colors duration-300",
                b.id === p.id ? "border-teal text-foreground" : "border-white/20 text-[#8a9caa] hover:border-white/50 hover:text-foreground",
              )}
            >
              <span className="sm:text-lg">
                {b.specs.voltage} <span className="block sm:inline">{b.specs.capacity}</span>
              </span>
              <span className="text-sm tabular-nums opacity-85 sm:text-base">{taka(b.variants[0].sale ?? b.variants[0].price)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Assurance() {
  const { t } = useT();
  const items = [
    [ShieldCheckIcon, t("50 months in total", "মোট ৫০ মাস"), t("30 guarantee + 20 warranty", "৩০ গ্যারান্টি + ২০ ওয়ারেন্টি")],
    [BatteryChargingIcon, t("Built-in BMS", "বিল্ট-ইন BMS"), t("Protects every cell", "প্রতিটি সেলের সুরক্ষা")],
    [HandCoinsIcon, t("Cash on delivery", "ক্যাশ অন ডেলিভারি"), t("Or ask about EMI", "অথবা কিস্তিতে জানুন")],
    [HeadsetIcon, t("Talk to a person", "সরাসরি কথা বলুন"), t("By phone or WhatsApp", "ফোনে বা হোয়াটসঅ্যাপে")],
  ];
  return (
    <section className="border-b">
      <ul className="wrap grid sm:grid-cols-2 lg:grid-cols-4">
        {items.map(([icon, a, b]) => (
          <li key={a} className="flex items-center gap-4 border-b py-5 last:border-b-0 sm:py-7 lg:border-b-0 lg:border-l lg:pl-7 lg:first:border-l-0 lg:first:pl-0">
            <Icon icon={icon} className="text-2xl text-teal" />
            <span>
              <span className="block">{a}</span>
              <span className="text-sm text-muted-foreground">{b}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Image cards, built from the active categories. The first one is large and the rest fill the grid beside it. */
function Categories() {
  const { t, pick } = useT();
  const { top, inside } = useCatalog();
  const products = useStore((s) => s.products).filter((p) => p.status === "published");
  return (
    <section className="wrap pt-20 lg:pt-28">
      <div className="mb-8 flex items-end justify-between gap-6 lg:mb-10">
        <h2 className="h-section">{t("What are you looking for?", "কী খুঁজছেন?")}</h2>
        <Button asChild variant="link" className="mb-1.5 hidden sm:inline-flex">
          <Link to="/shop">{t("Shop all", "সব পণ্য দেখুন")}</Link>
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:auto-rows-[21rem] lg:grid-cols-4">
        {top.map((c, i) => {
          const n = products.filter((p) => inside(p, c.slug)).length;
          return (
            <Link
              key={c.slug}
              to={`/category/${c.slug}`}
              className={cn(
                "dark group relative block overflow-hidden rounded-xl bg-[#0a1621] text-foreground",
                i ? "aspect-[4/5] lg:aspect-auto" : "col-span-2 aspect-[5/4] sm:aspect-[16/9] lg:row-span-2 lg:aspect-auto",
              )}
            >
              <CategoryPicture
                category={c}
                sizes={i ? "(min-width: 1024px) 22rem, 48vw" : "(min-width: 1024px) 40rem, 96vw"}
                className="transition-transform duration-1000 ease-out group-hover:scale-[1.05]"
                artClassName={i ? "p-[14%] pb-[40%]" : "p-[6%] pb-[20%] sm:pb-[12%] lg:pb-[24%]"}
              />
              <span className="shade absolute inset-0" />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-6 lg:p-7">
                <span>
                  <h3 className={cn("font-normal", i ? "text-lg lg:text-xl" : "text-2xl lg:text-4xl")}>{pick(c.name)}</h3>
                  {i ? (
                    <span className="mt-0.5 block text-sm text-[#b4c3cf]">{t(n === 1 ? "1 product" : "{0} products", "{0}টি পণ্য", n)}</span>
                  ) : (
                    <span className="mt-2 block max-w-[36ch] text-sm text-[#b4c3cf] sm:text-base">{pick(c.intro)}</span>
                  )}
                </span>
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-white/30 transition-colors duration-500 group-hover:border-[#22bccf] group-hover:bg-[#22bccf] group-hover:text-[#04121c] sm:size-11">
                  <Icon icon={ArrowRightIcon} />
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** The three packs side by side, drawn to one scale. */
function BatteryRange() {
  const { t, pick } = useT();
  const navigate = useNavigate();
  const { addToCart } = useShopActions();
  const { toggleCompare, clearCompare } = useStore();
  const batteries = useBatteries();
  if (batteries.length < 2) return null;
  const longest = Math.max(...batteries.map((x) => x.pack.len));
  const compareAll = () => {
    clearCompare();
    batteries.slice(0, 3).forEach((p) => toggleCompare(p.id));
    navigate("/compare");
  };
  return (
    <section className="wrap pt-20 lg:pt-28">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 lg:mb-10">
        <div>
          <h2 className="h-section">{t("Start with your voltage", "আগে ভোল্টেজ মিলিয়ে নিন")}</h2>
          <p className="mt-2 max-w-[56ch] text-muted-foreground">
            {t("Read it on your easy-bike's motor controller. 51.2V and 64V packs are not interchangeable.", "ইজি বাইকের কন্ট্রোলারে লেখা থাকে। 51.2V ও 64V ব্যাটারি একটির বদলে আরেকটি চলে না।")}
          </p>
        </div>
        <Button variant="outline" onClick={compareAll}>
          {t("Compare all three", "তিনটির তুলনা করুন")}
        </Button>
      </div>
      <div className="grid gap-3 sm:gap-5 lg:grid-cols-3">
        {batteries.slice(0, 3).map((p) => {
          const v = p.variants[0];
          return (
            <Card key={p.id} className="lift group flex flex-col overflow-hidden">
              <Link to={`/product/${p.slug}`} tabIndex={-1} aria-hidden="true" className="tile relative aspect-[16/10]">
                <span className="block px-[5%] transition-transform duration-700 ease-out group-hover:scale-[1.03]" style={{ width: `${(p.pack.len / longest) * 100}%` }}>
                  <ProductArt art={p.art} sizes="(min-width: 1024px) 26rem, 92vw" className="h-auto p-0" />
                </span>
                <span className="absolute bottom-4 text-sm tabular-nums text-[#5b6876]">{p.pack.len} mm</span>
              </Link>
              <div className="flex grow flex-col border-t p-5 sm:p-7">
                <h3 className="text-2xl font-normal tracking-tight tabular-nums">
                  <Link to={`/product/${p.slug}`}>
                    {p.specs.voltage} <span className="text-muted-foreground">{p.specs.capacity}</span>
                  </Link>
                </h3>
                <dl className="mt-5 grid gap-2.5 text-sm">
                  {[
                    [t("Energy", "মোট শক্তি"), `${kwh(p)} kWh`],
                    [t("Full charge at 30A", "30A চার্জারে ফুল চার্জ"), pick(p.specs.chargeTime)],
                    [t("Weight", "ওজন"), `${p.pack.kg} kg`],
                  ].map(([a, b]) => (
                    <div key={a} className="flex justify-between gap-4 border-b pb-2.5">
                      <dt className="text-muted-foreground">{a}</dt>
                      <dd className="tabular-nums">{b}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-auto flex items-center justify-between gap-3 pt-6">
                  <span className="text-2xl tabular-nums tracking-tight">{taka(v.sale ?? v.price)}</span>
                  <Button disabled={!v.stock} onClick={() => addToCart(p, v)}>
                    <Icon icon={ShoppingBagIcon} />
                    {v.stock ? t("Add to cart", "কার্টে যোগ করুন") : t("Out of stock", "স্টক শেষ")}
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

/** Shows the real cell layout (16S or 20S) and fills it as the pack charges. */
function PackSimulator() {
  const { t } = useT();
  const batteries = useBatteries();
  const [id, setId] = useState("p3");
  const [charge, setCharge] = useState(35);
  const [playing, setPlaying] = useState(false);
  const raf = useRef();
  const p = batteries.find((x) => x.id === id) ?? batteries[0];

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now) => {
      const step = (now - last) / 45;
      last = now;
      setCharge((c) => {
        if (c + step >= 100) {
          setPlaying(false);
          return 100;
        }
        return c + step;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing]);

  if (!p) return null;
  const { cells, wh, hours, volts } = p.pack;
  const filled = (charge / 100) * cells;
  const left = hours.map((h) => (h * (1 - charge / 100)).toFixed(1));

  return (
    <section className="dark mt-24 bg-[#0a1621] text-foreground lg:mt-32">
      <div className="wrap py-16 lg:py-24">
        <div className="grid items-end gap-6 lg:grid-cols-[1.4fr_auto] lg:gap-16">
          <div>
            <h2 className="h-section">{t("{0} cells working as one", "{0}টি সেল, একসাথে এক শক্তি", cells)}</h2>
            <p className="mt-3 max-w-[58ch] text-muted-foreground">
              {t("Each LiFePO₄ cell is 3.2V. Put {0} in series and you get {1}V. Drag the charge level to see how much energy is stored.", "প্রতিটি LiFePO₄ সেল 3.2V। {0}টি সেল সিরিজে জুড়ে হয় {1}V। চার্জ লেভেল টেনে দেখুন কতটা শক্তি জমা আছে।", cells, volts)}
            </p>
          </div>
          <ModelPicker className="justify-self-start" batteries={batteries} value={p.id} onChange={setId} />
        </div>

        <div
          className="mt-10 grid grid-cols-[repeat(var(--half),minmax(0,1fr))] gap-1.5 lg:mt-14 lg:grid-cols-[repeat(var(--cells),minmax(0,1fr))] lg:gap-2.5"
          style={{ "--cells": cells, "--half": cells / 2 }}
          aria-hidden="true"
        >
          {[...Array(cells)].map((_, i) => {
            const level = Math.max(0, Math.min(1, filled - i));
            return (
              <div key={i} className="relative aspect-[1/2.6] overflow-hidden rounded-md border border-white/15 bg-white/[0.03] lg:aspect-[1/4]">
                <div
                  className="absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,#0e6f7e,#5fd3df)]"
                  style={{ height: `${level * 100}%` }}
                />
                <span className="absolute inset-x-[30%] top-1.5 h-px bg-white/40" />
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex items-center gap-5">
          <Button
            size="icon"
            className="size-12 rounded-full"
            aria-label={t("Play a full charge", "পুরো চার্জ দেখুন")}
            onClick={() => {
              if (charge >= 100) setCharge(0);
              setPlaying(true);
            }}
          >
            <Icon icon={PlayIcon} className="fill-current" />
          </Button>
          <Slider
            value={[charge]}
            max={100}
            step={1}
            labels={[t("Charge level", "চার্জ লেভেল")]}
            onValueChange={([c]) => {
              setPlaying(false);
              setCharge(c);
            }}
          />
        </div>

        <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 lg:mt-14 lg:grid-cols-3">
          {[
            [t("Charge level", "চার্জ লেভেল"), `${Math.round(charge)}%`],
            [t("Energy stored", "জমা শক্তি"), `${((wh * charge) / 1e5).toFixed(1)} kWh`],
            [
              t("Time to full, 30A charger", "ফুল হতে বাকি, 30A চার্জারে"),
              charge >= 100 ? t("Full", "ফুল চার্জ") : `≈ ${left[0]}–${left[1]} h`,
            ],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end gap-2 border-t border-white/20 pt-5 last:col-span-2 lg:last:col-span-1">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-3xl tabular-nums tracking-tight lg:text-5xl">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-sm text-muted-foreground">
          {t(
            "An estimate from the leaflet's charging time. Real charging slows near full.",
            "লিফলেটের চার্জিং সময় থেকে আনুমানিক হিসাব। ফুলের কাছাকাছি চার্জ ধীর হয়।",
          )}
        </p>
      </div>
    </section>
  );
}

function Featured() {
  const { t, pick } = useT();
  const { top, inside } = useCatalog();
  const items = useStore((s) => s.products).filter((p) => !p.pack && p.status === "published");
  const tabs = [
    ["all", t("Recommended", "আমাদের পছন্দ"), items.filter((p) => p.featured).slice(0, 8)],
    ...top.map((c) => [c.slug, pick(c.name), items.filter((p) => inside(p, c.slug)).slice(0, 4)]),
  ].filter(([, , list]) => list.length);
  useEffect(() => {
    track("view_item_list", { item_list_name: "Home, recommended" });
  }, []);
  return (
    <section className="wrap pt-20 lg:pt-28">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 className="h-section">{t("Phones and accessories", "ফোন ও এক্সেসরিজ")}</h2>
        <Button asChild variant="link" className="mb-1.5 hidden sm:inline-flex">
          <Link to="/shop">{t("Shop all", "সব পণ্য দেখুন")}</Link>
        </Button>
      </div>
      <Tabs defaultValue="all">
        <TabsList>
          {tabs.map(([v, label]) => (
            <TabsTrigger key={v} value={v}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(([v, , list]) => (
          <TabsContent key={v} value={v}>
            <ProductGrid products={list} />
          </TabsContent>
        ))}
      </Tabs>
      <Button asChild variant="outline" size="lg" className="mt-6 w-full sm:hidden">
        <Link to="/shop">{t("Shop all", "সব পণ্য দেখুন")}</Link>
      </Button>
    </section>
  );
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
export const isLive = (b) => b.active && (!b.start || b.start <= today()) && (!b.end || b.end >= today());

/** A wide banner from Admin > Content. The photo fades into the band, so the words never sit on top of the people in it. */
function Banner({ banner }) {
  const { t, pick } = useT();
  const phone = useStore((s) => s.settings.phone);
  const own = useStore((s) => s.images.banner);
  const picture = banner.image || own ? { src: banner.image || own } : easyBike;
  const external = banner.link.startsWith("http");
  return (
    <section className="dark relative mt-24 overflow-hidden bg-[#0a1621] text-foreground lg:mt-32">
      <div className="relative aspect-[3/2] lg:absolute lg:inset-y-0 lg:left-0 lg:aspect-auto lg:w-[68%]">
        <img
          src={picture.src}
          srcSet={picture.srcSet}
          sizes="(min-width: 1024px) 68vw, 100vw"
          alt={banner.image || own ? "" : t("A battery rickshaw carrying a passenger", "যাত্রীসহ একটি ব্যাটারিচালিত রিকশা")}
          loading="lazy"
          className="size-full object-cover object-[50%_60%]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,#0a1621_0%,transparent_30%)] lg:bg-[linear-gradient(270deg,#0a1621_0%,transparent_42%)]" />
      </div>
      <div className="wrap relative pb-16 pt-4 lg:grid lg:min-h-[42rem] lg:grid-cols-[1.55fr_1fr] lg:items-center lg:py-20">
        <div className="lg:col-start-2">
          <h2 className="h-section">{pick(banner.title)}</h2>
          <Rich className="mt-3 max-w-[46ch] text-[#b4c3cf] lg:text-lg">{pick(banner.text)}</Rich>
          <div className="mt-8 flex flex-wrap gap-3">
            {banner.link && pick(banner.label) ? (
              <Button asChild size="lg" variant="accent">
                {external ? (
                  <a href={banner.link} target="_blank" rel="noreferrer">
                    {pick(banner.label)}
                  </a>
                ) : (
                  <Link to={banner.link}>{pick(banner.label)}</Link>
                )}
              </Button>
            ) : (
              <>
                <Button asChild variant="accent" size="lg">
                  <a href={`tel:${phone}`} onClick={() => track("click_to_call", { placement: "home_banner" })}>
                    <Icon icon={PhoneIcon} />
                    {phone}
                  </a>
                </Button>
                <Button asChild variant="outline" size="lg" className="border-white/25 bg-transparent hover:bg-white/10">
                  <a
                    href={waLink(phone, t("Which battery fits my easy-bike?", "আমার ইজি বাইকে কোন ব্যাটারি লাগবে?"))}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => track("click_whatsapp", { placement: "home_banner" })}
                  >
                    <Icon icon={faWhatsapp} className="text-xl" />
                    WhatsApp
                  </a>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function BrandStrip() {
  const products = useStore((s) => s.products);
  const { brands } = useCatalog();
  const { t } = useT();
  return (
    <ul className="grid grid-cols-2 border-l border-t sm:grid-cols-4 lg:grid-cols-7">
      {brands.map((b) => {
        const n = products.filter((p) => p.brand === b.slug && p.status === "published").length;
        return (
          <li key={b.slug} className="border-b border-r">
            <Link to={`/brand/${b.slug}`} className="grid h-36 place-content-center justify-items-center text-center transition-colors duration-300 hover:bg-[#0a1621] hover:text-white">
              {b.logo ? <img src={b.logo} alt={b.name} className="h-9 w-28 object-contain" /> : <span className="text-2xl tracking-tight">{b.name}</span>}
              <span className="mt-1 text-sm opacity-65">{n ? t(n === 1 ? "1 product" : "{0} products", "{0}টি পণ্য", n) : t("Coming soon", "শীঘ্রই আসছে")}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export const Stars = ({ n, className }) => (
  <span role="img" aria-label={`${n}/5`} className={cn("inline-flex gap-0.5 text-sm text-gold", className)}>
    {[...Array(5)].map((_, i) => (
      <Icon key={i} icon={StarIcon} className={i < n ? "fill-current" : "opacity-30"} />
    ))}
  </span>
);

/** Shows only reviews that the team approved. */
function CustomerReviews() {
  const { t, pick, lang } = useT();
  const { reviews, products } = useStore();
  const list = reviews.filter((r) => r.status === "approved" && products.some((p) => p.id === r.pid)).slice(0, 3);
  if (!list.length) return null;
  return (
    <section className="wrap pt-20 lg:pt-28">
      <h2 className="h-section mb-8">{t("What customers say", "ক্রেতারা যা বলছেন")}</h2>
      <div className="grid gap-3 sm:gap-5 lg:grid-cols-3">
        {list.map((r) => (
          <Card key={r.id} className="flex flex-col p-6 sm:p-8">
            <Stars n={r.stars} />
            <p className="mt-4 grow text-lg leading-relaxed">{r.text}</p>
            <p className="mt-6 border-t pt-4 text-sm text-muted-foreground">
              <span className="text-foreground">{r.name}</span>, {pick(products.find((p) => p.id === r.pid).name)}
              <span className="block">{formatDate(r.at, lang)}</span>
            </p>
          </Card>
        ))}
      </div>
    </section>
  );
}

function Banners() {
  const live = useStore((s) => s.banners)
    .filter(isLive)
    .sort((a, b) => a.order - b.order);
  return live.map((b) => <Banner key={b.id} banner={b} />);
}

function ShopByBrand() {
  const { t } = useT();
  return (
    <section className="wrap pt-20 lg:pt-28">
      <h2 className="h-section mb-8">{t("Shop by brand", "ব্র্যান্ড অনুযায়ী দেখুন")}</h2>
      <BrandStrip />
    </section>
  );
}

function Questions() {
  const { t, pick } = useT();
  const faqs = useStore((s) => s.faqs);
  return (
    <section className="wrap grid gap-14 pt-20 lg:grid-cols-[1.2fr_1fr] lg:gap-20 lg:pt-28">
      <div>
        <h2 className="h-section mb-4">{t("Before you buy", "কেনার আগে জেনে নিন")}</h2>
        <Accordion type="single" collapsible defaultValue={faqs[0]?.id}>
          {faqs.slice(0, 5).map((f) => (
            <AccordionItem key={f.id} value={f.id} title={pick(f.q)}>
              <Rich>{pick(f.a)}</Rich>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
      <Card className="self-start border-0 bg-muted p-6 sm:p-10 lg:sticky lg:top-28">
        <h2 className="mb-1 text-xl">{t("Ask us anything", "প্রশ্ন আছে? জানান")}</h2>
        <p className="mb-6 text-sm text-muted-foreground">{t("Leave your number and we will call you back.", "নম্বর দিয়ে রাখুন, আমরা কল করব।")}</p>
        <EnquiryForm />
      </Card>
    </section>
  );
}

/** The parts of the page. Admin > Home page decides which ones show, and in what order. */
const sections = {
  hero: Hero,
  assurance: Assurance,
  categories: Categories,
  range: BatteryRange,
  simulator: PackSimulator,
  featured: Featured,
  banners: Banners,
  brands: ShopByBrand,
  reviews: CustomerReviews,
  faq: Questions,
};

export default function Home() {
  const { t } = useT();
  const { home, settings } = useStore();
  const siteName = useSiteName();
  useSeo(t("Lithium batteries for easy-bikes, phones and accessories", "ইজি বাইকের লিথিয়াম ব্যাটারি, ফোন ও এক্সেসরিজ"), undefined, {
    data: {
      "@context": "https://schema.org",
      "@type": "Store",
      name: siteName,
      url: window.location.origin,
      telephone: `+88${settings.phone.replace(/\D/g, "")}`,
      email: settings.email,
      address: { "@type": "PostalAddress", streetAddress: settings.address.en, addressCountry: "BD" },
      sameAs: Object.values(settings.social).filter(Boolean),
    },
  });
  return (
    <>
      {home.sections.map(({ id, on }) => {
        const Section = on && sections[id];
        return Section ? <Section key={id} /> : null;
      })}
    </>
  );
}
