import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { CircleCheckIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { useT } from "@/lib/i18n";
import { normalizeMobile, taka } from "@/lib/utils";
import { useStore } from "@/store";

/** Shown after any request form is saved. */
export function Done({ title, children, onReset, resetLabel }) {
  return (
    <div role="status" className="rounded-xl border border-success/50 bg-success/10 p-6">
      <p className="flex items-center gap-3 text-xl font-medium">
        <Icon icon={CircleCheckIcon} className="text-2xl text-success" />
        {title}
      </p>
      <div className="mt-2">{children}</div>
      {onReset && (
        <Button variant="outline" className="mt-4" onClick={onReset}>
          {resetLabel}
        </Button>
      )}
    </div>
  );
}

/** Turns an answer such as { error, code } from the server into a sentence for the visitor. */
export function useServerError() {
  const { t } = useT();
  return (r) =>
    ({
      offline: t("We cannot reach the server. Check your internet and try again.", "সার্ভারে সংযোগ হচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।"),
      wrong: t("The mobile, email or password is wrong", "মোবাইল, ইমেইল বা পাসওয়ার্ড ভুল"),
      off: t("This account is switched off. Please contact us.", "এই অ্যাকাউন্টটি বন্ধ আছে। আমাদের সাথে যোগাযোগ করুন।"),
      taken: t("An account with this mobile or email already exists. Sign in instead.", "এই মোবাইল বা ইমেইলে অ্যাকাউন্ট আছে। সাইন ইন করুন।"),
      missing: t("No order matches this number and mobile. Check both.", "এই নম্বর ও মোবাইলে কোনো অর্ডার নেই। দুটোই দেখে নিন।"),
      reason: t("Write a short reason", "ছোট করে কারণ লিখুন"),
      address: t("Check the delivery address or branch", "ডেলিভারির ঠিকানা বা শাখা দেখে নিন"),
      contact: t("Check your name, mobile and email", "নাম, মোবাইল ও ইমেইল দেখে নিন"),
      payment: t("Choose another way to pay", "অন্য পেমেন্ট পদ্ধতি বেছে নিন"),
      empty: t("A product in your cart is no longer sold. Check your cart.", "কার্টের একটি পণ্য আর বিক্রি হচ্ছে না। কার্ট দেখে নিন।"),
    })[r.code] ?? (r.status === 429 ? t("Too many tries. Wait a minute, then try again.", "অনেকবার চেষ্টা হয়েছে। এক মিনিট পর আবার চেষ্টা করুন।") : t(r.error));
}

/** Small form helper: values, errors and a validated submit. `busy` is true while an async submit runs. */
export function useForm(initial, validate, onValid) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k, v) => {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  return {
    values,
    errors,
    busy,
    set,
    setValues,
    setErrors,
    bind: (k) => ({ value: values[k] ?? "", onChange: (e) => set(k, e.target.value) }),
    submit: async (e) => {
      e?.preventDefault();
      if (busy) return;
      const form = e?.currentTarget;
      const found = Object.fromEntries(Object.entries(validate(values)).filter(([, v]) => v));
      setErrors(found);
      if (Object.keys(found).length) requestAnimationFrame(() => form?.querySelector?.('[aria-invalid="true"]')?.focus());
      else {
        setBusy(true);
        await onValid(values);
        setBusy(false);
      }
    },
  };
}

export function useRules() {
  const { t } = useT();
  return {
    required: (v) => (String(v ?? "").trim() ? null : t("Fill in this field", "এই ঘরটি পূরণ করুন")),
    mobile: (v) =>
      normalizeMobile(v)
        ? null
        : t("Enter an 11-digit mobile number, like 01711000000", "১১ সংখ্যার মোবাইল নম্বর দিন, যেমন 01711000000"),
    email: (v) => (!v || /^\S+@\S+\.\S+$/.test(v) ? null : t("Check the email address", "ইমেইল ঠিকানাটি দেখে নিন")),
  };
}

/** Sends a form to the inbox of the team. Answers its reference, or null after showing what went wrong. */
export function useSend() {
  const addRequest = useStore((s) => s.addRequest);
  const tell = useServerError();
  return async (kind, data) => {
    const r = await addRequest(kind, data);
    if (r.error) toast.error(tell(r));
    return r.error ? null : r.id;
  };
}

/** Asks for a battery without paying now. It lands in the admin inbox with the messages. */
export function BatteryRequestForm({ product, price, qty }) {
  const { t, pick } = useT();
  const r = useRules();
  const me = useStore((s) => s.me);
  const send = useSend();
  const [sent, setSent] = useState(null);
  const f = useForm(
    { name: me?.name ?? "", mobile: me?.mobile ?? "", area: "", qty: String(qty), notes: "" },
    (v) => ({
      name: r.required(v.name),
      mobile: r.mobile(v.mobile),
      area: r.required(v.area),
      qty: /^[1-9]\d{0,2}$/.test(v.qty.trim()) ? null : t("Enter a number from 1 to 999", "১ থেকে ৯৯৯ এর মধ্যে সংখ্যা দিন"),
    }),
    async (v) =>
      setSent(
        await send("enquiry", {
          name: v.name.trim(),
          mobile: normalizeMobile(v.mobile),
          product: product.name.en,
          pid: product.id,
          price,
          message: [`Battery request. Quantity: ${v.qty.trim()}`, `Area: ${v.area.trim()}`, v.notes.trim()].filter(Boolean).join("\n"),
        }),
      ),
  );
  if (sent)
    return (
      <Done title={t("Request submitted", "অনুরোধ জমা হয়েছে")}>
        {t("Your reference is {0}. We will call you.", "আপনার রেফারেন্স {0}। আমরা কল করব।", sent)}
      </Done>
    );
  return (
    <form noValidate onSubmit={f.submit} className="grid gap-4">
      <p className="rounded-lg bg-muted p-3">
        {pick(product.name)}: {taka(price)}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Name", "নাম")} error={f.errors.name}>
          <Input autoComplete="name" {...f.bind("name")} />
        </Field>
        <Field label={t("Mobile number", "মোবাইল নম্বর")} error={f.errors.mobile}>
          <Input type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" {...f.bind("mobile")} />
        </Field>
        <Field label={t("District and area", "জেলা ও এলাকা")} error={f.errors.area}>
          <Input {...f.bind("area")} />
        </Field>
        <Field label={t("Quantity", "পরিমাণ")} error={f.errors.qty}>
          <Input inputMode="numeric" {...f.bind("qty")} />
        </Field>
      </div>
      <Field label={t("Notes (optional)", "নোট (ঐচ্ছিক)")}>
        <Textarea rows={3} {...f.bind("notes")} />
      </Field>
      <Button type="submit" size="lg" className="justify-self-start" disabled={f.busy}>
        {t("Submit request", "অনুরোধ জমা দিন")}
      </Button>
    </form>
  );
}

export function EnquiryForm({ product }) {
  const { t, pick } = useT();
  const r = useRules();
  const send = useSend();
  const [sent, setSent] = useState(null);
  const f = useForm(
    {
      name: "",
      mobile: "",
      message: product ? t("I want to know about {0}.", "{0} সম্পর্কে জানতে চাই।", pick(product.name)) : "",
    },
    (v) => ({ name: r.required(v.name), mobile: r.mobile(v.mobile), message: r.required(v.message) }),
    async (v) => setSent(await send("enquiry", { ...v, mobile: normalizeMobile(v.mobile), product: product?.name.en ?? "" })),
  );
  if (sent)
    return (
      <Done
        title={t("Message sent", "মেসেজ পাঠানো হয়েছে")}
        onReset={() => {
          setSent(null);
          f.setValues({ name: "", mobile: "", message: "" });
        }}
        resetLabel={t("Send another", "আরেকটি পাঠান")}
      >
        {t("Your reference is {0}. We will call you.", "আপনার রেফারেন্স {0}। আমরা কল করব।", sent)}
      </Done>
    );
  return (
    <form noValidate onSubmit={f.submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Name", "নাম")} error={f.errors.name}>
          <Input autoComplete="name" {...f.bind("name")} />
        </Field>
        <Field label={t("Mobile number", "মোবাইল নম্বর")} error={f.errors.mobile}>
          <Input type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" {...f.bind("mobile")} />
        </Field>
      </div>
      <Field label={t("Message", "মেসেজ")} error={f.errors.message}>
        <Textarea {...f.bind("message")} />
      </Field>
      <Button type="submit" size="lg" className="justify-self-start" disabled={f.busy}>
        {t("Send message", "মেসেজ পাঠান")}
      </Button>
    </form>
  );
}
