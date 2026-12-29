import { Icon } from "@/components/ui/icon";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { ArrowRightIcon, ClockIcon, InfoIcon, MailIcon, MapPinIcon, NavigationIcon, PhoneIcon, WrenchIcon } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import NotFound from "./NotFound";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Rich } from "@/components/site/Rich";
import { waLink } from "@/components/site/Layout";
import { Crumbs, PageHead } from "@/components/site/PageHead";
import { Accordion, AccordionItem } from "@/components/ui/accordion";
import { ProductArt } from "@/components/site/ProductArt";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { easyBike, scenes } from "@/data/photos";
import { plain } from "@/lib/texts";
import { useSeo, useT } from "@/lib/i18n";
import { cn, track } from "@/lib/utils";
import { useStore } from "@/store";
import { useBatteries, useCatalog } from "@/store/catalog";

export function Brands() {
  const { t, pick } = useT();
  const { brands } = useCatalog();
  const head = useStore((s) => s.images.brands);
  const products = useStore((s) => s.products).filter((p) => p.status === "published");
  useSeo(t("Brands", "ব্র্যান্ড"));
  return (
    <>
      <PageHead
        scene={head ? { src: head } : scenes.audio}
        title={t("Brands", "ব্র্যান্ড")}
        intro={t("Choose a brand to see its products.", "পণ্য দেখতে একটি ব্র্যান্ড বেছে নিন।")}
      />
      <ul className="wrap grid grid-cols-2 gap-3 pt-10 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 lg:pt-14">
        {brands.map((b) => {
          const own = products.filter((p) => p.brand === b.slug);
          return (
            <li key={b.slug}>
              <Card className="lift group h-full overflow-hidden">
                <Link to={`/brand/${b.slug}`} className="flex h-full flex-col">
                  <span className="tile relative aspect-square">
                    {own.length ? (
                      <ProductArt art={own[0].art} className="transition-transform duration-700 ease-out group-hover:scale-[1.05]" />
                    ) : (
                      <span className="text-2xl text-[#5b6876]">{b.name}</span>
                    )}
                  </span>
                  <span className="flex grow items-center justify-between gap-3 border-t p-4 sm:p-5">
                    <span>
                      {b.logo ? <img src={b.logo} alt={b.name} className="h-7 max-w-28 object-contain object-left" /> : <span className="block text-lg sm:text-xl">{b.name}</span>}
                      <span className="text-sm text-muted-foreground">
                        {own.length ? t(own.length === 1 ? "1 product" : "{0} products", "{0}টি পণ্য", own.length) : t("Coming soon", "শীঘ্রই আসছে")}
                      </span>
                      {pick(b.intro) && <span className="mt-1 hidden text-sm text-muted-foreground sm:block">{pick(b.intro)}</span>}
                    </span>
                    <Icon icon={ArrowRightIcon} className="transition-transform duration-300 group-hover:translate-x-1" />
                  </span>
                </Link>
              </Card>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function Branches() {
  const { t, pick } = useT();
  const branches = useStore((s) => s.branches).filter((b) => b.active);
  useSeo(t("Branches", "শাখা"));
  return (
    <>
      <PageHead title={t("Branches", "শাখা")} intro={t("Visit us, or call before you come to check stock.", "আমাদের কাছে আসুন, অথবা আসার আগে কল করে স্টক জেনে নিন।")} />
      <div className="wrap grid gap-3 pt-10 sm:gap-5 md:grid-cols-2 lg:pt-14">
        {branches.map((b) => {
          // A pin is used only when someone entered checked coordinates. Otherwise Maps searches for the address.
          const place = b.lat && b.lng ? `${b.lat},${b.lng}` : b.address.en;
          return (
            <Card key={b.id} className="flex flex-col p-6 sm:p-10">
              <h2 className="text-2xl font-normal lg:text-3xl">{pick(b.name)}</h2>
              <ul className="mt-6 grid gap-2.5">
                {[
                  [MapPinIcon, pick(b.address)],
                  [PhoneIcon, b.phone],
                  [MailIcon, b.email],
                  [ClockIcon, pick(b.hours)],
                  [WrenchIcon, pick(b.services)],
                ]
                  .filter(([, text]) => text)
                  .map(([icon, text]) => (
                    <li key={text} className="flex gap-3">
                      <Icon icon={icon} className="mt-1 w-4 text-teal" />
                      {text}
                    </li>
                  ))}
              </ul>
              <div className="mt-auto flex flex-wrap gap-3 pt-8">
                <Button asChild>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`} target="_blank" rel="noreferrer">
                    <Icon icon={NavigationIcon} />
                    {t("Directions", "পথ দেখুন")}
                  </a>
                </Button>
                {b.phone && (
                  <Button asChild variant="outline">
                    <a href={`tel:${b.phone}`} onClick={() => track("click_to_call", { placement: "branch" })}>
                      {t("Call", "কল করুন")}
                    </a>
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
        <div className="grid place-content-center rounded-xl bg-muted p-10 text-center">
          <p className="text-xl">{t("More branches are on the way", "আরও শাখা আসছে")}</p>
          <p className="mt-1 max-w-[36ch] text-muted-foreground">{t("Addresses appear here as soon as they are confirmed.", "ঠিকানা নিশ্চিত হলেই এখানে দেখা যাবে।")}</p>
        </div>
      </div>
    </>
  );
}

export function About() {
  const { t, pick } = useT();
  const { about, images } = useStore();
  const batteries = useBatteries();
  const longest = Math.max(...batteries.map((p) => p.pack.len));
  const picture = images.about ? { src: images.about } : easyBike;
  useSeo(t("About MyPower", "আমাদের কথা"));
  return (
    <>
      <PageHead
        title={pick(about.title)}
        crumbs={<Crumbs items={[[t("About MyPower", "আমাদের কথা")]]} />}
      />
      <img
        src={picture.src}
        srcSet={picture.srcSet}
        sizes="100vw"
        alt={images.about ? "" : t("A battery rickshaw carrying a passenger", "যাত্রীসহ একটি ব্যাটারিচালিত রিকশা")}
        className="aspect-[3/2] w-full object-cover object-[50%_58%] lg:aspect-[2/1] lg:object-[50%_45%]"
      />
      <div className="wrap grid gap-6 pt-14 lg:grid-cols-2 lg:gap-20 lg:pt-20">
        <Rich className="text-xl leading-relaxed lg:text-2xl">{pick(about.left)}</Rich>
        <div className="grid content-start gap-7 text-muted-foreground lg:pt-1.5 lg:text-lg">
          <Rich>{pick(about.right)}</Rich>
          <div className="flex gap-3">
            <Button asChild variant="default">
              <Link to="/category/lithium-batteries">{t("See the batteries", "ব্যাটারি দেখুন")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/contact">{t("Contact us", "যোগাযোগ করুন")}</Link>
            </Button>
          </div>
        </div>
      </div>
      {batteries.length > 0 && (
        <section className="wrap pt-20 lg:pt-28">
          <h2 className="h-section mb-8">{t("Three batteries, drawn to scale", "তিনটি ব্যাটারি, আসল মাপের অনুপাতে")}</h2>
          <div className="grid items-end gap-5 sm:grid-cols-[var(--cols)]" style={{ "--cols": batteries.map((p) => `${p.pack.len}fr`).join(" ") }}>
            {batteries.map((p) => (
              <Link key={p.id} to={`/product/${p.slug}`} className="group w-[var(--w)] sm:w-auto" style={{ "--w": `${(p.pack.len / longest) * 100}%` }}>
                <ProductArt
                  art={p.art}
                  sizes="(min-width: 640px) 30vw, 92vw"
                  className="h-auto p-0 transition-transform duration-700 ease-out group-hover:-translate-y-1"
                />
                <span className="mt-8 flex justify-between gap-3 border-t pt-4 text-sm">
                  {p.specs.voltage} {p.specs.capacity}
                  <span className="tabular-nums text-muted-foreground">{p.pack.len} mm</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export function Contact() {
  const { t, pick } = useT();
  const s = useStore((x) => x.settings);
  useSeo(t("Contact", "যোগাযোগ"));
  return (
    <>
      <PageHead
        title={t("Contact", "যোগাযোগ")}
        intro={t("Call, message or write. A person answers.", "কল করুন, মেসেজ দিন বা লিখুন। একজন মানুষই উত্তর দেবেন।")}
      />
      <div className="wrap grid gap-10 pt-10 lg:grid-cols-[1fr_1.1fr] lg:gap-20 lg:pt-14">
        <ul className="border-t">
          {[
            [PhoneIcon, t("Call us", "কল করুন"), s.phone, `tel:${s.phone}`],
            [faWhatsapp, "WhatsApp", t("Send a message", "মেসেজ পাঠান"), waLink(s.phone)],
            [MailIcon, t("Email", "ইমেইল"), s.email, `mailto:${s.email}`],
            [
              MapPinIcon,
              t("Visit us", "আমাদের ঠিকানা"),
              pick(s.address),
              `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address.en)}`,
            ],
            pick(s.hours) && [ClockIcon, t("Open", "খোলা থাকে"), pick(s.hours)],
          ].filter(Boolean).map(([icon, label, value, href]) => (
            <li key={label} className="border-b">
              <a
                href={href}
                {...(href?.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                className="group flex items-start gap-5 py-6"
              >
                <Icon icon={icon} className="mt-1 w-6 text-xl text-teal" />
                <span className="min-w-0">
                  <span className="block text-sm text-muted-foreground">{label}</span>
                  <span className="mt-0.5 block break-words underline-offset-4 group-hover:underline lg:text-lg">{value}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <Card className="self-start border-0 bg-muted p-6 sm:p-10">
          <h2 className="mb-6 text-xl">{t("Ask us anything", "প্রশ্ন আছে? জানান")}</h2>
          <EnquiryForm />
        </Card>
      </div>
    </>
  );
}

export function Faq() {
  const { t, pick } = useT();
  const faqs = useStore((s) => s.faqs);
  const [q, setQ] = useState("");
  useSeo(t("FAQs", "সাধারণ প্রশ্ন"), undefined, {
    data: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({ "@type": "Question", name: pick(f.q), acceptedAnswer: { "@type": "Answer", text: plain(pick(f.a)) } })),
    },
  });
  const list = faqs.filter((f) =>
    [f.q, f.a, f.topic].some((x) => Object.values(x).join(" ").toLowerCase().includes(q.toLowerCase())),
  );
  const topics = [...new Set(list.map((f) => pick(f.topic)))];
  return (
    <>
      <PageHead title={t("Common questions", "সাধারণ প্রশ্ন")} />
      <div className="wrap max-w-4xl! pt-10 lg:pt-14">
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label={t("Search questions", "প্রশ্ন খুঁজুন")}
          placeholder={t("Search questions", "প্রশ্ন খুঁজুন")}
          className="h-13 px-5"
        />
        {topics.map((topic) => (
          <section key={topic} className="pt-10">
            <h2 className="mb-3 text-xl">{topic}</h2>
            <Accordion type="multiple">
              {list
                .filter((f) => pick(f.topic) === topic)
                .map((f) => (
                  <AccordionItem key={f.id} value={f.id} title={pick(f.q)}>
                    <Rich>{pick(f.a)}</Rich>
                  </AccordionItem>
                ))}
            </Accordion>
          </section>
        ))}
        {!list.length && (
          <p className="py-10 text-lg">
            {t("No question matches.", "মিলে এমন প্রশ্ন নেই।")}{" "}
            <Link to="/contact" className="font-medium text-primary underline">
              {t("Ask us", "আমাদের জিজ্ঞেস করুন")}
            </Link>
          </p>
        )}
      </div>
    </>
  );
}

export function Policy() {
  const { slug } = useParams();
  const { t, pick } = useT();
  const pages = useStore((s) => s.pages).filter((x) => x.status !== "hidden");
  const p = pages.find((x) => x.id === slug);
  useSeo(p ? pick(p.seoTitle) || pick(p.title) : "404", p ? pick(p.seoText) || plain(pick(p.body[0]?.text)).slice(0, 160) : undefined);
  if (!p) return <NotFound />;
  return (
    <>
      <PageHead title={pick(p.title)} crumbs={<Crumbs items={[[t("Policies", "নীতিমালা")], [pick(p.title)]]} />} />
      <div className="wrap grid gap-10 pt-10 lg:grid-cols-[15rem_1fr]">
        <nav className="flex flex-wrap gap-x-5 gap-y-1 lg:block">
          {pages.map((v) => (
            <Link
              key={v.id}
              to={`/policy/${v.id}`}
              aria-current={v.id === slug ? "page" : undefined}
              className={cn(
                "block py-1.5",
                v.id === slug ? "font-medium text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {pick(v.title)}
            </Link>
          ))}
        </nav>
        <div className="max-w-[70ch]">
          {p.status === "review" && (
            <p className="mb-8 flex gap-3 rounded-lg bg-muted p-4">
              <Icon icon={InfoIcon} className="mt-1" />
              {t(
                "Draft text for review. MyPower must approve the final wording before launch.",
                "পর্যালোচনার জন্য খসড়া। লঞ্চের আগে মাই পাওয়ার চূড়ান্ত লেখা অনুমোদন করবে।",
              )}
            </p>
          )}
          {p.body.map(({ heading, text }, i) => (
            <section key={i} className="mb-7">
              <h2 className="text-2xl">{pick(heading)}</h2>
              <Rich className="mt-1 text-lg">{pick(text)}</Rich>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}

/** Names the photographers whose licence asks for it. */
export function Credits() {
  const { t } = useT();
  const credits = useStore((s) => s.credits);
  const title = t("Photo credits", "ছবির কৃতজ্ঞতা");
  useSeo(title);
  return (
    <>
      <PageHead
        title={title}
        intro={t(
          "Sample products use stock photos. The item you receive may look different.",
          "নমুনা পণ্যে স্টক ছবি ব্যবহার করা হয়েছে। আসল পণ্য দেখতে ভিন্ন হতে পারে।",
        )}
      />
      <div className="wrap max-w-3xl! pt-10">
        <ul>
          {credits.map((c) => (
            <li key={c.id} className="flex flex-wrap justify-between gap-x-6 border-b py-4">
              <a href={c.link} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                {c.title}, {c.by}
              </a>
              <a href={c.licenseUrl} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground">
                {c.license}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted-foreground">
          {t(
            "Photos were cropped, resized or had their background removed. Other stock photos are from Unsplash.",
            "ছবিগুলো ক্রপ ও ছোট করা হয়েছে এবং কিছু ছবির ব্যাকগ্রাউন্ড সরানো হয়েছে। অন্য স্টক ছবিগুলো Unsplash থেকে নেওয়া।",
          )}
        </p>
      </div>
    </>
  );
}
