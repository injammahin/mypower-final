import { Icon } from "@/components/ui/icon";
import { CheckIcon, ClipboardListIcon, CreditCardIcon, HandCoinsIcon, LockIcon, BanknoteIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CouponBox, Totals } from "./Cart";
import { EmptyCart, useOptionText } from "@/components/site/CartSheet";
import { Done, useForm, useRules, useSend, useServerError } from "@/components/site/EnquiryForm";
import { PageHead } from "@/components/site/PageHead";
import { ProductArt } from "@/components/site/ProductArt";
import { Button } from "@/components/ui/button";
import { RadioCard, RadioGroup } from "@/components/ui/controls";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Select } from "@/components/ui/select";
import { divisions } from "@/data/locations";
import { emiLengths, paymentMethods, waysToPay } from "@/data/content";
import { useSeo, useT } from "@/lib/i18n";
import { cn, normalizeMobile, taka, track, uid } from "@/lib/utils";
import { useCart, useStore } from "@/store";

export const blankAddress = { division: "", district: "", area: "", line: "", postcode: "", recipient: "", phone: "" };
/** The rules for an address. Used here and in the account's address book. */
export const checkAddress = (v, r) => ({
  division: r.required(v.division),
  district: r.required(v.district),
  area: r.required(v.area),
  line: r.required(v.line),
  phone: v.phone.trim() ? r.mobile(v.phone) : null,
});

export function AddressFields({ form }) {
  const { t } = useT();
  const { values: v, errors: e, bind, set, setValues } = form;
  return (
    <>
      <Field label={t("Division", "বিভাগ")} error={e.division}>
        <Select
          value={v.division}
          placeholder={t("Choose", "বেছে নিন")}
          onValueChange={(d) => {
            set("division", d);
            setValues((s) => ({ ...s, division: d, district: "" }));
          }}
          options={Object.keys(divisions).map((d) => ({ value: d, label: d }))}
        />
      </Field>
      <Field label={t("District", "জেলা")} error={e.district}>
        <Select
          value={v.district}
          disabled={!v.division}
          placeholder={v.division ? t("Choose", "বেছে নিন") : t("Choose a division first", "আগে বিভাগ বেছে নিন")}
          onValueChange={(d) => set("district", d)}
          options={(divisions[v.division] ?? []).map((d) => ({ value: d, label: d }))}
        />
      </Field>
      <Field label={t("Upazila / area", "উপজেলা / এলাকা")} error={e.area}>
        <Input {...bind("area")} />
      </Field>
      <Field label={t("Postcode (optional)", "পোস্টকোড (ঐচ্ছিক)")} error={e.postcode}>
        <Input inputMode="numeric" autoComplete="postal-code" {...bind("postcode")} />
      </Field>
      <Field className="sm:col-span-2" label={t("House, road, village", "বাসা, রোড, গ্রাম")} error={e.line}>
        <Input autoComplete="street-address" {...bind("line")} />
      </Field>
      <Field label={t("Recipient, if someone else", "প্রাপক, অন্য কেউ হলে")}>
        <Input {...bind("recipient")} />
      </Field>
      <Field label={t("Recipient's mobile", "প্রাপকের মোবাইল")} error={e.phone}>
        <Input type="tel" placeholder="01XXXXXXXXX" {...bind("phone")} />
      </Field>
    </>
  );
}

function Step({ n, title, active, done, onEdit, summary, children }) {
  const { t } = useT();
  return (
    <li className="border-b py-6 first:pt-0">
      <div className="flex items-center gap-4">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full border border-input text-sm",
            active && "border-primary bg-primary text-primary-foreground",
            done && "border-success bg-success text-background",
          )}
        >
          {done ? <Icon icon={CheckIcon} /> : n}
        </span>
        <h2 className={cn("text-xl lg:text-2xl", !active && !done && "text-muted-foreground")}>{title}</h2>
        {done && (
          <Button variant="link" className="ml-auto" onClick={onEdit}>
            {t("Change", "বদলান")}
          </Button>
        )}
      </div>
      {done && <p className="mt-1 pl-13 text-muted-foreground">{summary}</p>}
      {active && <div className="pt-5 sm:pl-13">{children}</div>}
    </li>
  );
}

export default function Checkout() {
  const { t, pick } = useT();
  const navigate = useNavigate();
  const r = useRules();
  const options = useOptionText();
  const { me: profile, settings, branches: allBranches, placeOrder, clearCart } = useStore();
  const tell = useServerError();
  const send = useSend();
  const branches = allBranches.filter((b) => b.active);
  const saved = profile?.addresses ?? [];
  const home = saved.find((a) => a.isDefault) ?? saved[0];
  const [step, setStep] = useState(1);
  const [chosen, setPayment] = useState(null);
  const tenures = emiLengths(settings);
  const [picked, setMonths] = useState(6);
  const months = tenures.includes(picked) ? picked : (tenures[0] ?? 6);
  const [requested, setRequested] = useState(null);
  const [how, setHow] = useState("delivery");
  const [branch, setBranch] = useState(branches[0]?.id);
  const [busy, setBusy] = useState(false);
  const placed = useRef(false); // the cart is empty after ordering, before the next page opens
  const [key] = useState(uid); // one visit, one order
  const pickup = settings.pickup && how === "pickup" && branches.length > 0;
  useSeo(t("Checkout", "চেকআউট"), undefined, { noindex: true });

  const contact = useForm(
    { name: profile?.name ?? "", mobile: profile?.mobile ?? "", email: profile?.email ?? "" },
    (v) => ({ name: r.required(v.name), mobile: r.mobile(v.mobile), email: r.email(v.email) }),
    () => setStep(2),
  );
  const only = (a) => Object.fromEntries(Object.keys(blankAddress).map((k) => [k, a?.[k] ?? ""]));
  const address = useForm(
    { ...only(home), note: "" },
    (v) => (pickup ? {} : checkAddress(v, r)),
    () => {
      track("add_shipping_info", { shipping_tier: pickup ? "pickup" : "standard" });
      setStep(3);
    },
  );
  const cart = useCart({ district: address.values.district, pickup });
  const ways = waysToPay(settings, cart);
  const payment = ways.includes(chosen) ? chosen : ways[0];
  const viaGateway = payment === "online" || payment === "emi";
  useEffect(() => {
    if (cart.lines.length) track("begin_checkout", { value: cart.subtotal, currency: "BDT", items_count: cart.count });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (requested)
    return (
      <>
        <PageHead title={t("Checkout", "চেকআউট")} />
        <div className="wrap max-w-4xl! pt-10">
          <Done title={t("Request submitted", "অনুরোধ জমা হয়েছে")}>
            {t("Your reference is {0}. We call you to confirm the battery, the price and how to pay.", "আপনার রেফারেন্স {0}। ব্যাটারি, দাম ও পেমেন্ট নিশ্চিত করতে আমরা কল করব।", requested)}
          </Done>
        </div>
      </>
    );
  if (!cart.lines.length && !placed.current)
    return (
      <>
        <PageHead title={t("Checkout", "চেকআউট")} />
        <EmptyCart />
      </>
    );

  /** Sends the cart as a request: nothing is paid and no stock is held until staff call back. */
  const sendRequest = async () => {
    setBusy(true);
    const { note } = address.values;
    const id = await send("enquiry", {
      name: contact.values.name.trim(),
      mobile: normalizeMobile(contact.values.mobile),
      product: cart.lines.map((l) => `${l.product.name.en} × ${l.qty}`).join(", "),
      pid: cart.lines[0].product.id,
      price: cart.total,
      message: ["Battery request from checkout", `${pickup ? "Pick up from" : "Address"}: ${pickup ? branches.find((b) => b.id === branch)?.name.en : place}`, contact.values.email, note.trim()].filter(Boolean).join("\n"),
    });
    setBusy(false);
    if (!id) return;
    setRequested(id);
    clearCart();
  };
  const finish = async () => {
    setBusy(true); // one click, one order
    placed.current = true;
    const { note, ...addr } = address.values;
    const res = await placeOrder({
      key,
      expected: cart.total,
      customer: { ...contact.values, name: contact.values.name.trim(), mobile: normalizeMobile(contact.values.mobile) },
      address: { ...addr, phone: normalizeMobile(addr.phone) ?? "" },
      pickup,
      branch: pickup ? branch : null,
      payment,
      months: payment === "emi" ? months : undefined,
      note: note.trim(),
    });
    if (res.error) {
      placed.current = false;
      setBusy(false);
      toast.error(
        res.code === "stock"
          ? t("{0} no longer has enough stock. Change the quantity in your cart.", "{0} এর স্টক কমে গেছে। কার্টে পরিমাণ কমান।", pick(res.name))
          : res.code === "price"
            ? t("The total has changed to {0}. Check the summary, then order again.", "মোট দাম বদলে {0} হয়েছে। হিসাব দেখে আবার অর্ডার করুন।", taka(res.total))
            : tell(res),
      );
      return;
    }
    navigate(`/order/${res.order.no}`, { replace: true, state: { pay: viaGateway } });
  };
  const methodName = (k) =>
    k === "request"
      ? t("Request form", "অনুরোধ ফর্ম")
      : k === "online" && cart.onlyBattery
        ? t("Full payment (SSLCommerz)", "সম্পূর্ণ পেমেন্ট (SSLCommerz)")
        : k === "emi"
          ? t("EMI (SSLCommerz)", "কিস্তি / EMI (SSLCommerz)")
          : pick(paymentMethods[k]);
  const methods = [
    ["cod", BanknoteIcon, pickup ? t("Pay when you collect the product.", "পণ্য নেওয়ার সময় টাকা দিন।") : t("Pay when the product reaches you.", "পণ্য হাতে পেয়ে টাকা দিন।")],
    [
      "online",
      CreditCardIcon,
      t("Card, bKash, Nagad or bank, on SSLCommerz's secure page.", "কার্ড, বিকাশ, নগদ বা ব্যাংক, SSLCommerz এর নিরাপদ পেজে।"),
    ],
    [
      "emi",
      HandCoinsIcon,
      t("Monthly instalments on a bank card. Your bank sets the final terms.", "ব্যাংক কার্ডে মাসিক কিস্তি। চূড়ান্ত শর্ত আপনার ব্যাংক ঠিক করে।"),
    ],
    ["request", ClipboardListIcon, t("Pay nothing now. Send a request and we call you.", "এখন কোনো টাকা নয়। অনুরোধ পাঠান, আমরা কল করব।")],
  ].filter(([k]) => ways.includes(k));
  const v = address.values;
  const place = pickup
    ? t("Pick up from {0}", "{0} থেকে সংগ্রহ", pick(branches.find((b) => b.id === branch)?.name))
    : [v.line, v.area, v.district, v.postcode].filter(Boolean).join(", ");
  const steps = [t("Contact", "যোগাযোগ"), t("Delivery", "ডেলিভারি"), t("Payment", "পেমেন্ট"), t("Review", "যাচাই")];
  const summaries = [`${contact.values.name}, ${contact.values.mobile}`, place, methodName(payment) + (payment === "emi" ? t(", {0} months", ", {0} মাস", months) : "")];
  const stepProps = (n) => ({ n, title: steps[n - 1], active: step === n, done: step > n, onEdit: () => setStep(n), summary: summaries[n - 1] });

  return (
    <>
      <PageHead title={t("Checkout", "চেকআউট")} />
      <div className="wrap grid items-start gap-10 pt-10 lg:grid-cols-[1fr_25rem] lg:gap-16">
        <ol>
          <Step {...stepProps(1)}>
            <form noValidate onSubmit={contact.submit} className="grid gap-4 sm:grid-cols-2">
              <Field label={t("Full name", "পুরো নাম")} error={contact.errors.name}>
                <Input autoComplete="name" {...contact.bind("name")} />
              </Field>
              <Field label={t("Mobile number", "মোবাইল নম্বর")} error={contact.errors.mobile}>
                <Input type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" {...contact.bind("mobile")} />
              </Field>
              <Field className="sm:col-span-2" label={t("Email (optional)", "ইমেইল (ঐচ্ছিক)")} error={contact.errors.email}>
                <Input type="email" autoComplete="email" {...contact.bind("email")} />
              </Field>
              <Button type="submit" size="lg" className="justify-self-start">
                {t("Continue to delivery", "ডেলিভারিতে যান")}
              </Button>
            </form>
          </Step>
          <Step {...stepProps(2)}>
            {settings.pickup && branches.length > 0 && (
              <RadioGroup value={how} onValueChange={setHow} aria-label={t("How to get it", "কীভাবে নেবেন")} className="mb-6 sm:grid-cols-2">
                <RadioCard value="delivery">{t("Deliver to my address", "আমার ঠিকানায় পাঠান")}</RadioCard>
                <RadioCard value="pickup">{t("I will collect it from a branch", "শাখা থেকে নিজে নেব")}</RadioCard>
              </RadioGroup>
            )}
            <form noValidate onSubmit={address.submit} className="grid gap-4 sm:grid-cols-2">
              {pickup ? (
                <Field className="sm:col-span-2" label={t("Branch", "শাখা")} hint={pick(branches.find((b) => b.id === branch)?.address)}>
                  <Select value={branch} onValueChange={setBranch} options={branches.map((b) => ({ value: b.id, label: pick(b.name) }))} />
                </Field>
              ) : (
                <>
                  {saved.length > 0 && (
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                      {saved.map((a) => (
                        <Button key={a.id} variant="outline" size="sm" onClick={() => address.setValues((s) => ({ ...s, ...only(a) }))}>
                          {a.label}
                        </Button>
                      ))}
                    </div>
                  )}
                  <AddressFields form={address} />
                </>
              )}
              <Field className="sm:col-span-2" label={t("Order note (optional)", "অর্ডার নোট (ঐচ্ছিক)")}>
                <Textarea rows={2} {...address.bind("note")} />
              </Field>
              <Button type="submit" size="lg" className="justify-self-start">
                {t("Continue to payment", "পেমেন্টে যান")}
              </Button>
            </form>
          </Step>
          <Step {...stepProps(3)}>
            <RadioGroup value={payment} onValueChange={setPayment} aria-label={t("Payment method", "পেমেন্ট পদ্ধতি")}>
              {methods.map(([k, icon, text]) => (
                <RadioCard key={k} value={k}>
                  <span className="flex items-center gap-3 text-lg">
                    <Icon icon={icon} className="w-6 text-teal" />
                    {methodName(k)}
                  </span>
                  <span className="text-muted-foreground">{text}</span>
                </RadioCard>
              ))}
            </RadioGroup>
            {payment === "emi" && (
              <div className="mt-5">
                <p className="mb-2 font-medium">{t("Months", "মাস")}</p>
                <div role="radiogroup" aria-label={t("Months", "মাস")} className="grid grid-cols-4 gap-2">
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
                <p className="mt-3 text-muted-foreground" aria-live="polite">
                  {t("About, per month", "প্রতি মাসে আনুমানিক")}: {taka((cart.total * (1 + settings.emiCharge / 100)) / months)}
                </p>
              </div>
            )}
            <Button
              size="lg"
              className="mt-6"
              onClick={() => {
                track("add_payment_info", { payment_type: payment });
                setStep(4);
              }}
            >
              {t("Review the order", "অর্ডার যাচাই করুন")}
            </Button>
          </Step>
          <Step {...stepProps(4)} done={false}>
            <p className="text-muted-foreground">
              {t("Check the products, address and total. Prices and stock are checked once more when you order.", "পণ্য, ঠিকানা ও মোট দাম দেখে নিন। অর্ডারের সময় দাম ও স্টক আবার যাচাই হবে।")}
            </p>
            {cart.advance > 0 && !viaGateway && (
              <p className="mt-4 rounded-lg bg-muted p-4">
                {t("A battery order is confirmed after an advance of {0}. We call you about how to pay it.", "{0} অগ্রিম পেলে ব্যাটারির অর্ডার নিশ্চিত হয়। কীভাবে দেবেন তা আমরা কল করে জানাব।", taka(cart.advance))}
              </p>
            )}
            <Button size="lg" className="mt-6 w-full sm:w-auto" disabled={busy} onClick={() => (payment === "request" ? sendRequest() : finish())}>
              <Icon icon={LockIcon} />
              {payment === "request"
                ? t("Submit request", "অনুরোধ জমা দিন")
                : payment === "emi"
                  ? t("Continue to EMI payment", "EMI পেমেন্টে যান")
                  : payment === "online"
                    ? t("Pay {0}", "{0} পেমেন্ট করুন", taka(cart.total))
                    : t("Place order, {0}", "অর্ডার করুন, {0}", taka(cart.total))}
            </Button>
            <p className="mt-4 text-sm text-muted-foreground">
              {t("By ordering you accept the", "অর্ডার করলে আপনি মেনে নিচ্ছেন আমাদের")}{" "}
              <Link to="/policy/terms" className="underline underline-offset-4 hover:text-foreground">
                {t("terms & conditions", "শর্তাবলি")}
              </Link>
              {t(".", "।")}
            </p>
          </Step>
        </ol>
        <aside className="grid gap-5 rounded-xl bg-muted p-6 sm:p-8 lg:sticky lg:top-28">
          <h2 className="text-xl">{t("Order summary", "অর্ডারের হিসাব")}</h2>
          <ul className="grid gap-3">
            {cart.lines.map((l) => (
              <li key={l.vid} className="flex items-center gap-3">
                <span className="tile grid size-16 shrink-0 place-items-center">
                  <ProductArt art={l.product.art} sizes="5rem" />
                </span>
                <span className="min-w-0 grow text-[0.95rem] leading-snug">
                  {pick(l.product.name)}
                  <span className="block text-sm text-muted-foreground">{[options(l.variant.options), `× ${l.qty}`].filter(Boolean).join(" ")}</span>
                </span>
                <span className="tabular-nums">{taka(l.price * l.qty)}</span>
              </li>
            ))}
          </ul>
          <CouponBox />
          <Totals cart={cart} />
        </aside>
      </div>
    </>
  );
}
