import { Icon } from "@/components/ui/icon";
import { MapPinIcon, PencilIcon, PlusIcon, LogOutIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AddressFields, blankAddress, checkAddress } from "./Checkout";
import { OrderBody } from "./Order";
import { useForm, useRules, useServerError } from "@/components/site/EnquiryForm";
import { PageHead } from "@/components/site/PageHead";
import { ProductGrid } from "@/components/site/ProductCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Badge } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { orderStatuses, paymentStatuses, statusBn } from "@/data/content";
import { useSeo, useT } from "@/lib/i18n";
import { formatDate, normalizeMobile, taka, uid } from "@/lib/utils";
import { useStore } from "@/store";

const PasswordInput = (props) => <Input type="password" minLength={6} {...props} />;

/** One door for everybody. Customers go to their account; people with a role go to the admin panel. */
export function Login() {
  const { t } = useT();
  const r = useRules();
  const tell = useServerError();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { me, signIn, register } = useStore();
  const [tab, setTab] = useState("in");
  useSeo(t("Sign in", "সাইন ইন"), undefined, { noindex: true });
  const enter = (res, form) => {
    if (res.error) return form.setErrors({ [res.code === "mobile" || res.code === "taken" ? "mobile" : res.code === "email" ? "email" : "password"]: tell(res) });
    navigate(res.me.role ? (state?.from ?? "/admin") : "/account", { replace: true });
  };
  const password = (v) => (v.length >= 6 ? null : t("Use at least 6 characters", "কমপক্ষে ৬ অক্ষর দিন"));
  const f = useForm(
    { login: "", password: "" },
    (v) => ({ login: r.required(v.login), password: r.required(v.password) }),
    async (v) => enter(await signIn(v.login.trim(), v.password), f),
  );
  const n = useForm(
    { name: "", mobile: "", email: "", password: "" },
    (v) => ({ name: r.required(v.name), mobile: r.mobile(v.mobile), email: r.email(v.email), password: password(v.password) }),
    async (v) => enter(await register({ ...v, mobile: normalizeMobile(v.mobile) }), n),
  );
  if (me && !f.busy && !n.busy) return <Navigate to={me.role ? "/admin" : "/account"} replace />;
  return (
    <>
      <PageHead title={t("Sign in or register", "সাইন ইন বা রেজিস্টার")} intro={t("One account for your orders, addresses and warranty.", "অর্ডার, ঠিকানা ও ওয়ারেন্টি সব এক অ্যাকাউন্টে।")} />
      <div className="wrap max-w-md! pt-8">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="in">{t("Sign in", "সাইন ইন")}</TabsTrigger>
            <TabsTrigger value="new">{t("New account", "নতুন অ্যাকাউন্ট")}</TabsTrigger>
          </TabsList>
          <TabsContent value="in">
            <form noValidate onSubmit={f.submit} className="grid gap-4">
              <Field label={t("Mobile number or email", "মোবাইল নম্বর বা ইমেইল")} error={f.errors.login}>
                <Input autoComplete="username" {...f.bind("login")} />
              </Field>
              <Field label={t("Password", "পাসওয়ার্ড")} error={f.errors.password}>
                <PasswordInput autoComplete="current-password" {...f.bind("password")} />
              </Field>
              <Button type="submit" size="lg" disabled={f.busy}>
                {f.busy ? t("Please wait…", "অপেক্ষা করুন…") : t("Sign in", "সাইন ইন")}
              </Button>
              <p className="text-sm text-muted-foreground">{t("Forgot your password? Call us and we will set a new one.", "পাসওয়ার্ড ভুলে গেছেন? কল করুন, আমরা নতুন পাসওয়ার্ড দেব।")}</p>
            </form>
          </TabsContent>
          <TabsContent value="new">
            <form noValidate onSubmit={n.submit} className="grid gap-4">
              <Field label={t("Name", "নাম")} error={n.errors.name}>
                <Input autoComplete="name" {...n.bind("name")} />
              </Field>
              <Field label={t("Mobile number", "মোবাইল নম্বর")} error={n.errors.mobile}>
                <Input type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" {...n.bind("mobile")} />
              </Field>
              <Field label={t("Email (optional)", "ইমেইল (ঐচ্ছিক)")} error={n.errors.email}>
                <Input type="email" autoComplete="email" {...n.bind("email")} />
              </Field>
              <Field label={t("Password", "পাসওয়ার্ড")} error={n.errors.password}>
                <PasswordInput autoComplete="new-password" {...n.bind("password")} />
              </Field>
              <Button type="submit" size="lg" disabled={n.busy}>
                {n.busy ? t("Please wait…", "অপেক্ষা করুন…") : t("Create account", "অ্যাকাউন্ট খুলুন")}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}

/** A new password for the person who is signed in. The admin panel uses it too. */
export function PasswordForm() {
  const { t } = useT();
  const r = useRules();
  const tell = useServerError();
  const changePassword = useStore((s) => s.changePassword);
  const f = useForm(
    { old: "", password: "" },
    (v) => ({ old: r.required(v.old), password: v.password.length >= 6 ? null : t("Use at least 6 characters", "কমপক্ষে ৬ অক্ষর দিন") }),
    async (v) => {
      const res = await changePassword(v.old, v.password);
      if (res.error) return f.setErrors({ old: tell(res) });
      f.setValues({ old: "", password: "" });
      toast.success(t("Password changed", "পাসওয়ার্ড বদলেছে"));
    },
  );
  return (
    <form noValidate onSubmit={f.submit} className="grid max-w-md gap-4">
      <Field label={t("Current password", "বর্তমান পাসওয়ার্ড")} error={f.errors.old}>
        <PasswordInput autoComplete="current-password" {...f.bind("old")} />
      </Field>
      <Field label={t("New password", "নতুন পাসওয়ার্ড")} error={f.errors.password}>
        <PasswordInput autoComplete="new-password" {...f.bind("password")} />
      </Field>
      <Button type="submit" variant="outline" className="justify-self-start" disabled={f.busy}>
        {t("Change password", "পাসওয়ার্ড বদলান")}
      </Button>
    </form>
  );
}

/** `address` is null when closed, {} for a new one, or the saved address to change. */
function AddressDialog({ address, onClose }) {
  const { t } = useT();
  const r = useRules();
  const tell = useServerError();
  const { me, patchProfile } = useStore();
  const list = me.addresses;
  const f = useForm(
    { ...blankAddress, label: "", ...address },
    (v) => ({ label: r.required(v.label), ...checkAddress(v, r) }),
    async (v) => {
      const res = await patchProfile({
        addresses: v.id ? list.map((a) => (a.id === v.id ? v : a)) : [...list, { ...v, id: uid(), isDefault: !list.length }],
      });
      if (res.error) return void toast.error(tell(res));
      onClose();
      toast.success(t("Address saved", "ঠিকানা সেভ হয়েছে"));
    },
  );
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent title={address.id ? t("Change address", "ঠিকানা বদলান") : t("Add address", "ঠিকানা যোগ করুন")} className="max-w-2xl">
        <form noValidate onSubmit={f.submit} className="grid gap-4 sm:grid-cols-2">
          <Field
            className="sm:col-span-2"
            label={t("Label, such as Home or Garage", "নাম, যেমন বাসা বা গ্যারেজ")}
            error={f.errors.label}
          >
            <Input {...f.bind("label")} />
          </Field>
          <AddressFields form={f} />
          <Button type="submit" className="sm:col-span-2" disabled={f.busy}>
            {t("Save address", "ঠিকানা সেভ করুন")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Account() {
  const { t, pick, lang } = useT();
  const r = useRules();
  const tell = useServerError();
  const { me: profile, myOrders: mine, myRequests, signOut, patchProfile } = useStore();
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null);
  useSeo(t("My account", "আমার অ্যাকাউন্ট"), undefined, { noindex: true });
  const f = useForm(
    { name: profile?.name ?? "", email: profile?.email ?? "", consent: !!profile?.consent },
    (v) => ({ name: r.required(v.name), email: r.email(v.email) }),
    async (v) => {
      const res = await patchProfile(v);
      if (res.error) return void toast.error(tell(res));
      toast.success(t("Profile saved", "প্রোফাইল সেভ হয়েছে"));
    },
  );
  if (!profile) return <Navigate to="/login" replace />;
  const asked = myRequests.filter((x) => x.kind !== "enquiry");
  const kinds = {
    emi: t("EMI request", "EMI অনুরোধ"),
    warranty: t("Warranty registration", "ওয়ারেন্টি রেজিস্ট্রেশন"),
    claim: t("Warranty claim", "ওয়ারেন্টি দাবি"),
  };
  const shown = mine.find((o) => o.no === open);
  const row = "flex flex-wrap items-center gap-x-6 gap-y-1 border-b py-4";
  return (
    <>
      <PageHead
        title={profile.name ? t("Hello, {0}", "স্বাগতম, {0}", profile.name) : t("My account", "আমার অ্যাকাউন্ট")}
        intro={profile.mobile || profile.email}
      />
      <div className="wrap pt-8">
        <Tabs defaultValue="orders">
          <TabsList>
            {[
              ["orders", t("Orders", "অর্ডার")],
              ["requests", t("Warranty & EMI", "ওয়ারেন্টি ও EMI")],
              ["addresses", t("Addresses", "ঠিকানা")],
              ["profile", t("Profile", "প্রোফাইল")],
            ].map(([v, l]) => (
              <TabsTrigger key={v} value={v}>
                {l}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="orders">
            {mine.length ? (
              mine.map((o) => (
                <div key={o.no} className={row}>
                  <strong className="tabular-nums">{o.no}</strong>
                  <span className="text-muted-foreground">{formatDate(o.createdAt, lang)}</span>
                  <Badge tone={["delivered", "completed"].includes(o.status) ? "good" : ["cancelled", "returned"].includes(o.status) ? "bad" : "info"}>
                    {pick(orderStatuses[o.status])}
                  </Badge>
                  <span className="text-sm text-muted-foreground">{pick(paymentStatuses[o.payment.status])}</span>
                  <span className="ml-auto font-medium tabular-nums">{taka(o.totals.total)}</span>
                  <Button size="sm" variant="outline" onClick={() => setOpen(o.no)}>
                    {t("View", "দেখুন")}
                  </Button>
                </div>
              ))
            ) : (
              <p className="py-6 text-muted-foreground">
                {t("No orders yet.", "এখনও কোনো অর্ডার নেই।")}{" "}
                <Link to="/shop" className="font-medium text-primary underline">
                  {t("Start shopping", "কেনাকাটা শুরু করুন")}
                </Link>
              </p>
            )}
          </TabsContent>
          <TabsContent value="requests">
            {asked.length ? (
              asked.map((x) => (
                <div key={x.id} className={row}>
                  <strong>{x.id}</strong>
                  <span>{kinds[x.kind]}</span>
                  <span className="text-muted-foreground">
                    {[x.product, x.serial, x.registration].filter(Boolean).join(", ")}
                    {x.reply && <span className="block text-sm text-foreground">{x.reply}</span>}
                  </span>
                  <Badge tone="info" className="ml-auto">
                    {t(x.status, statusBn[x.status])}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="py-6 text-muted-foreground">
                {t(
                  "Nothing here yet. Register a product to keep its warranty on record.",
                  "এখনও কিছু নেই। ওয়ারেন্টি রেকর্ডে রাখতে পণ্য রেজিস্টার করুন।",
                )}{" "}
                <Link to="/support" className="font-medium text-primary underline">
                  {t("Register a product", "পণ্য রেজিস্টার করুন")}
                </Link>
              </p>
            )}
          </TabsContent>
          <TabsContent value="addresses">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {profile.addresses.map((a) => (
                <div key={a.id} className="rounded-xl border bg-card p-5">
                  <p className="flex items-center gap-2 text-lg font-medium">
                    <Icon icon={MapPinIcon} className="text-primary" />
                    {a.label}
                    {a.isDefault && <Badge>{t("Default", "ডিফল্ট")}</Badge>}
                  </p>
                  <p className="my-2">{[a.line, a.area, a.district, a.postcode].filter(Boolean).join(", ")}</p>
                  {(a.recipient || a.phone) && <p className="mb-2 text-sm text-muted-foreground">{[a.recipient, a.phone].filter(Boolean).join(", ")}</p>}
                  <div className="flex gap-2">
                    {!a.isDefault && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          patchProfile({ addresses: profile.addresses.map((x) => ({ ...x, isDefault: x.id === a.id })) })
                        }
                      >
                        {t("Make default", "ডিফল্ট করুন")}
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" aria-label={t("Change address", "ঠিকানা বদলান")} onClick={() => setEditing(a)}>
                      <Icon icon={PencilIcon} />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={t("Delete address", "ঠিকানা মুছুন")}
                      onClick={() =>
                        patchProfile({
                          addresses: profile.addresses
                            .filter((x) => x.id !== a.id)
                            .map((x, i, all) => ({ ...x, isDefault: all.some((y) => y.isDefault) ? x.isDefault : i === 0 })),
                        })
                      }
                    >
                      <Icon icon={Trash2Icon} />
                    </Button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setEditing({})}
                className="grid min-h-36 place-content-center gap-2 rounded-xl border border-dashed border-input hover:bg-muted"
              >
                <Icon icon={PlusIcon} className="text-xl text-primary" />
                {t("Add address", "ঠিকানা যোগ করুন")}
              </button>
            </div>
            {editing && <AddressDialog address={editing} onClose={() => setEditing(null)} />}
          </TabsContent>
          <TabsContent value="profile">
            <form noValidate onSubmit={f.submit} className="grid max-w-md gap-4">
              <Field label={t("Name", "নাম")} error={f.errors.name}>
                <Input {...f.bind("name")} />
              </Field>
              <Field label={t("Email (optional)", "ইমেইল (ঐচ্ছিক)")} error={f.errors.email}>
                <Input type="email" {...f.bind("email")} />
              </Field>
              <label className="flex items-start gap-3">
                <Checkbox className="mt-0.5" checked={f.values.consent} onCheckedChange={(v) => f.set("consent", !!v)} />
                {t("Send me offers by SMS or email", "SMS বা ইমেইলে অফার পাঠাতে পারেন")}
              </label>
              <div className="flex gap-3">
                <Button type="submit">{t("Save profile", "প্রোফাইল সেভ করুন")}</Button>
                <Button variant="outline" onClick={signOut}>
                  <Icon icon={LogOutIcon} />
                  {t("Sign out", "সাইন আউট")}
                </Button>
              </div>
            </form>
            <h2 className="mb-4 mt-10 text-xl">{t("Change password", "পাসওয়ার্ড বদলান")}</h2>
            <PasswordForm />
          </TabsContent>
        </Tabs>
      </div>
      <Dialog open={!!shown} onOpenChange={() => setOpen(null)}>
        {shown && (
          <DialogContent title={shown.no} className="max-w-3xl">
            <OrderBody order={shown} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export function Wishlist() {
  const { t } = useT();
  const { wishlist, products } = useStore();
  const items = products.filter((p) => wishlist.includes(p.id) && p.status === "published");
  useSeo(t("Wishlist", "উইশলিস্ট"), undefined, { noindex: true });
  return (
    <>
      <PageHead title={t("Wishlist", "উইশলিস্ট")} />
      <div className="wrap pt-10">
        {items.length ? (
          <ProductGrid products={items} />
        ) : (
          <p className="py-12 text-center text-lg text-muted-foreground">
            {t("Tap the heart on any product to keep it here.", "যেকোনো পণ্যের হার্টে চাপ দিলে সেটি এখানে থাকবে।")}{" "}
            <Link to="/shop" className="font-medium text-primary underline">
              {t("Shop all", "সব পণ্য")}
            </Link>
          </p>
        )}
      </div>
    </>
  );
}
