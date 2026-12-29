import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Done, useForm, useRules, useSend } from "@/components/site/EnquiryForm";
import { Rich } from "@/components/site/Rich";
import { PageHead } from "@/components/site/PageHead";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/controls";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categoryArt } from "@/data/photos";
import { emiLengths } from "@/data/content";
import { useSeo, useT } from "@/lib/i18n";
import { cn, normalizeMobile, readPhoto, taka } from "@/lib/utils";
import { useStore } from "@/store";

const useProductOptions = () => {
  const { pick } = useT();
  const products = useStore((s) => s.products);
  return products.filter((p) => p.status === "published").map((p) => ({ value: p.id, label: pick(p.name) }));
};
const useMe = () => {
  const me = useStore((s) => s.me);
  return { name: me?.name ?? "", mobile: me?.mobile ?? "" };
};

const noProduct = { id: "", name: "", art: { type: "battery" }, variants: [{ price: 0 }] }; // while the shop is still empty

export function Emi() {
  const { t, pick } = useT();
  const r = useRules();
  const [params] = useSearchParams();
  const { products, settings, branches: allBranches } = useStore();
  const send = useSend();
  const branches = allBranches.filter((b) => b.active);
  const batteries = products.filter((p) => p.pack && p.status === "published"); // EMI is for batteries only
  const options = batteries.map((p) => ({ value: p.id, label: pick(p.name) }));
  const [pid, setPid] = useState(params.get("product") ?? "p3");
  const [down, setDown] = useState(20);
  const tenures = emiLengths(settings);
  const [picked, setMonths] = useState(6);
  const months = tenures.includes(picked) ? picked : (tenures[0] ?? 6);
  const [sent, setSent] = useState(null);
  const product = batteries.find((p) => p.id === pid) ?? batteries[0] ?? products[0] ?? noProduct;
  const price = product.variants[0].sale ?? product.variants[0].price;
  const upfront = Math.round((price * down) / 100);
  const financed = (price - upfront) * (1 + settings.emiCharge / 100);
  useSeo(t("EMI", "কিস্তি"));
  const f = useForm(
    { ...useMe(), branch: branches.length === 1 ? branches[0].id : "", notes: "" },
    (v) => ({ name: r.required(v.name), mobile: r.mobile(v.mobile) }),
    async (v) =>
      setSent(
        await send("emi", { ...v, mobile: normalizeMobile(v.mobile), product: product.name.en, pid: product.id, tenure: months, down: upfront, price }),
      ),
  );
  return (
    <>
      <PageHead
        art={product.art}
        title={t("Buy in instalments", "কিস্তিতে কিনুন")}
        intro={t(
          "Work out a monthly amount, then ask us to call you about it.",
          "মাসিক কিস্তি হিসাব করুন, তারপর আমাদের কল করতে বলুন।",
        )}
      />
      <div className="wrap grid gap-12 pt-10 lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:pt-14">
        <div className="min-w-0">
          <Field label={t("Product", "পণ্য")}>
            <Select value={product.id} onValueChange={setPid} options={options} />
          </Field>
          <div className="h-8" />
          <div className="flex justify-between font-medium">
            <span>{t("Down payment", "ডাউন পেমেন্ট")}</span>
            <span className="tabular-nums">
              {taka(upfront)} ({down}%)
            </span>
          </div>
          <Slider
            value={[down]}
            max={70}
            step={5}
            labels={[t("Down payment", "ডাউন পেমেন্ট")]}
            onValueChange={([v]) => setDown(v)}
          />
          <p className="mb-2 mt-4 font-medium">{t("Months", "মাস")}</p>
          <div role="radiogroup" aria-label={t("Months", "মাস")} className="grid grid-cols-4 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))]">
            {tenures.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={m === months}
                onClick={() => setMonths(m)}
                className={cn(
                  "rounded-lg border border-input py-3 text-xl font-medium",
                  m === months && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="mt-7 border-t pt-5">
            <p className="text-muted-foreground">{t("About, per month", "প্রতি মাসে আনুমানিক")}</p>
            <p className="mt-1 text-5xl tabular-nums tracking-tight lg:text-6xl" aria-live="polite">
              {taka(financed / months)}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {settings.emiCharge > 0
                ? t("Includes an indicative {0}% charge. ", "আনুমানিক {0}% চার্জসহ। ", settings.emiCharge)
                : t("Bank or partner charges are not included. ", "ব্যাংক বা পার্টনারের চার্জ যোগ করা হয়নি। ")}
              {t("The financing partner sets the final terms.", "চূড়ান্ত শর্ত ফাইন্যান্সিং পার্টনার ঠিক করবে।")}
            </p>
          </div>
        </div>
        <div className="self-start rounded-xl bg-muted p-6 sm:p-10 lg:sticky lg:top-28">
          <h2 className="mb-4 text-2xl">{t("Request EMI", "EMI অনুরোধ করুন")}</h2>
          {sent ? (
            <Done
              title={t("Request submitted", "অনুরোধ জমা হয়েছে")}
              onReset={() => setSent(null)}
              resetLabel={t("New request", "নতুন অনুরোধ")}
            >
              {t("Reference {0}. We call you to discuss documents and terms. This is not an approval.", "রেফারেন্স {0}। কাগজপত্র ও শর্ত জানাতে আমরা কল করব। এটি অনুমোদন নয়।", sent)}
            </Done>
          ) : (
            <form noValidate onSubmit={f.submit} className="grid gap-4">
              <p className="rounded-lg bg-background p-3">
                {pick(product.name)}: {taka(upfront)} + {taka(financed / months)} × {months}
              </p>
              <Field label={t("Name", "নাম")} error={f.errors.name}>
                <Input {...f.bind("name")} />
              </Field>
              <Field label={t("Mobile number", "মোবাইল নম্বর")} error={f.errors.mobile}>
                <Input type="tel" placeholder="01XXXXXXXXX" {...f.bind("mobile")} />
              </Field>
              {branches.length > 1 && (
                <Field label={t("Nearest branch (optional)", "কাছের শাখা (ঐচ্ছিক)")}>
                  <Select
                    value={f.values.branch}
                    onValueChange={(v) => f.set("branch", v)}
                    placeholder={t("Choose", "বেছে নিন")}
                    options={branches.map((b) => ({ value: b.id, label: pick(b.name) }))}
                  />
                </Field>
              )}
              <Field label={t("Notes (optional)", "নোট (ঐচ্ছিক)")}>
                <Textarea rows={3} {...f.bind("notes")} />
              </Field>
              <Button type="submit" variant="default" size="lg" disabled={f.busy}>
                {t("Submit request", "অনুরোধ জমা দিন")}
              </Button>
            </form>
          )}
        </div>
      </div>
      <section className="wrap grid gap-8 pt-20 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <h2 className="h-section">{t("How it works", "যেভাবে হয়")}</h2>
        <div>
          <ol className="grid gap-x-10 border-t sm:grid-cols-3">
            {[
              t("You send a request with the product and the months you prefer.", "পণ্য ও পছন্দের মাস জানিয়ে অনুরোধ পাঠান।"),
              t("We call you, explain the terms and list the papers you need.", "আমরা কল করে শর্ত ও দরকারি কাগজপত্র জানাই।"),
              t("The financing partner decides. We tell you the result.", "সিদ্ধান্ত নেয় ফাইন্যান্সিং পার্টনার। ফল আমরা জানিয়ে দিই।"),
            ].map((text) => (
              <li key={text} className="py-5">
                {text}
              </li>
            ))}
          </ol>
          {pick(settings.emiPartner) && (
            <p className="border-t py-5">
              <span className="block text-sm text-muted-foreground">{t("Partner", "পার্টনার")}</span>
              {pick(settings.emiPartner)}
            </p>
          )}
          {pick(settings.emiNotes) && (
            <div className="border-t py-5">
              <span className="block text-sm text-muted-foreground">{t("Who can apply", "কারা আবেদন করতে পারেন")}</span>
              <Rich>{pick(settings.emiNotes)}</Rich>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

/** One photo with a request. It is made smaller here and uploaded together with the form. */
function PhotoField({ label, value, onChange, className }) {
  const { t } = useT();
  const [error, setError] = useState("");
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Field label={label} error={error} hint={t("JPG, PNG or WebP", "JPG, PNG বা WebP")}>
        <Input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="h-auto py-2"
          onChange={async (e) => {
            const file = e.target.files[0];
            setError("");
            if (!file) return onChange(null);
            try {
              const blob = await readPhoto(file, 1400);
              onChange({ name: file.name, blob, src: URL.createObjectURL(blob) });
            } catch {
              onChange(null);
              setError(t("We cannot read that file. Choose a photo.", "ফাইলটি পড়া যাচ্ছে না। একটি ছবি বেছে নিন।"));
            }
          }}
        />
      </Field>
      {value && <img src={value.src} alt={value.name} className="max-h-40 rounded-lg border object-contain" />}
    </div>
  );
}

function RegisterForm() {
  const { t } = useT();
  const r = useRules();
  const { products, branches } = useStore();
  const send = useSend();
  const { pick } = useT();
  const options = useProductOptions();
  const [sent, setSent] = useState(null);
  const today = new Date().toISOString().slice(0, 10);
  const f = useForm(
    { ...useMe(), pid: "", serial: "", invoice: "", date: "", branch: "", file: null },
    (v) => ({
      name: r.required(v.name),
      mobile: r.mobile(v.mobile),
      pid: r.required(v.pid),
      serial: r.required(v.serial),
      date: r.required(v.date) ?? (v.date > today ? t("Choose today or an earlier date", "আজ বা আগের তারিখ দিন") : null),
    }),
    async (v) =>
      setSent(
        await send("warranty", {
          ...v,
          mobile: normalizeMobile(v.mobile),
          product: products.find((p) => p.id === v.pid).name.en,
        }),
      ),
  );
  if (sent)
    return (
      <Done
        title={t("Registration sent", "রেজিস্ট্রেশন জমা হয়েছে")}
        onReset={() => setSent(null)}
        resetLabel={t("Register another", "আরেকটি রেজিস্টার করুন")}
      >
        {t("Reference {0}. Keep it for any future claim.", "রেফারেন্স {0}। ভবিষ্যতে দাবির জন্য রেখে দিন।", sent)}
      </Done>
    );
  return (
    <form noValidate onSubmit={f.submit} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <Field label={t("Name", "নাম")} error={f.errors.name}>
        <Input {...f.bind("name")} />
      </Field>
      <Field label={t("Mobile number", "মোবাইল নম্বর")} error={f.errors.mobile}>
        <Input type="tel" placeholder="01XXXXXXXXX" {...f.bind("mobile")} />
      </Field>
      <Field label={t("Product", "পণ্য")} error={f.errors.pid}>
        <Select
          value={f.values.pid}
          onValueChange={(v) => f.set("pid", v)}
          placeholder={t("Choose", "বেছে নিন")}
          options={options}
        />
      </Field>
      <Field
        label={t("Serial number", "সিরিয়াল নম্বর")}
        error={f.errors.serial}
        hint={t("Printed on the product label", "পণ্যের লেবেলে লেখা থাকে")}
      >
        <Input {...f.bind("serial")} />
      </Field>
      <Field label={t("Purchase date", "কেনার তারিখ")} error={f.errors.date}>
        <Input type="date" max={today} {...f.bind("date")} />
      </Field>
      <Field label={t("Invoice number (optional)", "ইনভয়েস নম্বর (ঐচ্ছিক)")}>
        <Input {...f.bind("invoice")} />
      </Field>
      <Field label={t("Bought from (optional)", "যেখান থেকে কেনা (ঐচ্ছিক)")}>
        <Select
          value={f.values.branch}
          onValueChange={(v) => f.set("branch", v)}
          placeholder={t("Choose", "বেছে নিন")}
          options={[
            ...branches.filter((b) => b.active).map((b) => ({ value: b.id, label: pick(b.name) })),
            { value: "website", label: t("This website", "এই ওয়েবসাইট") },
            { value: "dealer", label: t("Another seller", "অন্য বিক্রেতা") },
          ]}
        />
      </Field>
      <PhotoField
        label={t("Photo of the invoice (optional)", "ইনভয়েসের ছবি (ঐচ্ছিক)")}
        value={f.values.file}
        onChange={(v) => f.set("file", v)}
      />
      <Button type="submit" size="lg" className="justify-self-start" disabled={f.busy}>
        {t("Register product", "পণ্য রেজিস্টার করুন")}
      </Button>
    </form>
  );
}

function ClaimForm() {
  const { t } = useT();
  const r = useRules();
  const send = useSend();
  const [sent, setSent] = useState(null);
  const issues = [
    ["Does not charge", "চার্জ হয় না"],
    ["Backup is low", "ব্যাকআপ কম"],
    ["Does not turn on", "চালু হয় না"],
    ["Physical damage", "ভাঙা বা ক্ষতিগ্রস্ত"],
    ["Something else", "অন্য সমস্যা"],
  ];
  const f = useForm(
    { ...useMe(), ref: "", issue: "", text: "", file: null },
    (v) => ({
      name: r.required(v.name),
      mobile: r.mobile(v.mobile),
      ref: r.required(v.ref),
      issue: r.required(v.issue),
      text: r.required(v.text),
    }),
    async (v) => setSent(await send("claim", { ...v, mobile: normalizeMobile(v.mobile), product: v.ref })),
  );
  if (sent)
    return (
      <Done title={t("Claim sent", "দাবি জমা হয়েছে")} onReset={() => setSent(null)} resetLabel={t("New claim", "নতুন দাবি")}>
        {t("Reference {0}. See its status in your account.", "রেফারেন্স {0}। অবস্থা দেখুন আপনার অ্যাকাউন্টে।", sent)}
      </Done>
    );
  return (
    <form noValidate onSubmit={f.submit} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <Field label={t("Name", "নাম")} error={f.errors.name}>
        <Input {...f.bind("name")} />
      </Field>
      <Field label={t("Mobile number", "মোবাইল নম্বর")} error={f.errors.mobile}>
        <Input type="tel" placeholder="01XXXXXXXXX" {...f.bind("mobile")} />
      </Field>
      <Field label={t("Registration, invoice or serial number", "রেজিস্ট্রেশন, ইনভয়েস বা সিরিয়াল নম্বর")} error={f.errors.ref}>
        <Input placeholder="WR-1001" {...f.bind("ref")} />
      </Field>
      <Field label={t("Problem", "সমস্যা")} error={f.errors.issue}>
        <Select
          value={f.values.issue}
          onValueChange={(v) => f.set("issue", v)}
          placeholder={t("Choose", "বেছে নিন")}
          options={issues.map(([en, bn]) => ({ value: en, label: t(en, bn) }))}
        />
      </Field>
      <Field className="sm:col-span-2" label={t("What happened?", "কী হয়েছে?")} error={f.errors.text}>
        <Textarea {...f.bind("text")} />
      </Field>
      <PhotoField
        className="sm:col-span-2"
        label={t("Photo of the problem (optional)", "সমস্যার ছবি (ঐচ্ছিক)")}
        value={f.values.file}
        onChange={(v) => f.set("file", v)}
      />
      <Button type="submit" size="lg" className="justify-self-start" disabled={f.busy}>
        {t("Send claim", "দাবি পাঠান")}
      </Button>
    </form>
  );
}

export function Support() {
  const { t, pick } = useT();
  const [params, setParams] = useSearchParams();
  const p = useStore((s) => s.pages.find((x) => x.id === "warranty"));
  useSeo(t("Warranty & support", "ওয়ারেন্টি ও সাপোর্ট"));
  const tabs = useMemo(
    () => [
      ["register", t("Register a product", "পণ্য রেজিস্টার")],
      ["claim", t("Make a claim", "দাবি করুন")],
      ["terms", t("What is covered", "কী কী পাওয়া যাবে")],
    ],
    [t],
  );
  return (
    <>
      <PageHead
        art={categoryArt["lithium-batteries"].art}
        title={t("Warranty & support", "ওয়ারেন্টি ও সাপোর্ট")}
        intro={t("Register your product, or tell us about a problem.", "পণ্য রেজিস্টার করুন, অথবা সমস্যা জানান।")}
      />
      <div className="wrap pt-10">
        <Tabs
          value={params.get("tab") ?? "register"}
          onValueChange={(tab) => setParams({ tab }, { replace: true, preventScrollReset: true })}
        >
          <TabsList>
            {tabs.map(([v, l]) => (
              <TabsTrigger key={v} value={v}>
                {l}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="register">
            <RegisterForm />
          </TabsContent>
          <TabsContent value="claim">
            <ClaimForm />
          </TabsContent>
          <TabsContent value="terms">
            <div className="max-w-[70ch]">
              {p?.body.map(({ heading, text }) => (
                <section key={heading.en} className="mb-6">
                  <h2 className="text-xl">{pick(heading)}</h2>
                  <Rich className="mt-1 text-lg">{pick(text)}</Rich>
                </section>
              ))}
              <Link to="/policy/warranty" className="font-medium text-primary underline">
                {t("Full warranty terms", "ওয়ারেন্টির সব শর্ত")}
              </Link>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
