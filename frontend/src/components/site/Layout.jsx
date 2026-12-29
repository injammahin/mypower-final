import { Icon } from "@/components/ui/icon";
import { faWhatsapp } from "@fortawesome/free-brands-svg-icons";
import { ArrowRightIcon, MenuIcon, ShoppingBagIcon, ChevronDownIcon, ClockIcon, ArrowLeftRightIcon, MailIcon, HeartIcon, MapPinIcon, SearchIcon, MoonIcon, PhoneIcon, SunIcon, TruckIcon, UserIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, SheetContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuPlainItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { loadTrackers } from "@/lib/analytics";
import { useSiteName, useT } from "@/lib/i18n";
import { cn, track } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";
import { Assistant } from "./Assistant";
import { CategoryPicture } from "./CategoryPicture";
import { CartSheet } from "./CartSheet";
import { Logo } from "./Logo";
import { SearchDialog } from "./SearchDialog";

export const waLink = (phone, text = "") =>
  `https://wa.me/88${phone.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

const Count = ({ n }) =>
  n > 0 ? (
    <span className="absolute -right-0.5 -top-0.5 grid size-4.5 place-items-center rounded-full bg-primary text-[0.65rem] text-primary-foreground">
      {n}
    </span>
  ) : null;

function LangSwitch() {
  const { lang } = useT();
  const setLang = useStore((s) => s.setLang);
  return (
    <div
      className="flex overflow-hidden rounded-md border border-input text-xs"
      role="group"
      aria-label="Language"
    >
      {[
        ["bn", "বাংলা"],
        ["en", "English"],
      ].map(([k, label]) => (
        <button
          key={k}
          type="button"
          aria-pressed={lang === k}
          onClick={() => setLang(k)}
          className={cn("px-2.5 py-1 leading-tight", lang === k ? "bg-primary text-primary-foreground" : "hover:text-foreground")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** The links of Admin > Menus: "header", "shop", "help" or "company", as [address, label]. */
function useMenu(name) {
  const { pick } = useT();
  return (useStore((s) => s.menus[name]) ?? []).map((x) => [x.to, pick(x.label)]);
}

/** A link inside the site, or a new tab for a full web address. */
const Go = ({ to, as: Tag = Link, className, ...props }) =>
  /^https?:/.test(to) ? (
    <a href={to} target="_blank" rel="noreferrer" className={typeof className === "function" ? className({}) : className} {...props} />
  ) : (
    <Tag to={to} className={className} {...props} />
  );

/** Every active category with its picture and its child categories. */
function CategoryMenu() {
  const { t, pick } = useT();
  const { top, children } = useCatalog();
  const item = "outline-none data-[highlighted]:text-white";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-1.5 px-3 py-2 text-sm text-white/80 transition-colors hover:text-white data-[state=open]:text-white">
        {t("Shop", "শপ")}
        <Icon icon={ChevronDownIcon} className="text-xs" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        alignOffset={-120}
        sideOffset={18}
        className="dark w-[min(94vw,66rem)] border-white/10 bg-[#0a1621] p-6 text-foreground shadow-[0_40px_80px_-20px_rgb(0_0_0/0.6)]"
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-5">
          {top.map((c) => (
            <div key={c.slug}>
              <DropdownMenuPlainItem asChild className={cn("group block", item)}>
                <Link to={`/category/${c.slug}`}>
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-xl">
                    <CategoryPicture category={c} sizes="12rem" className="transition-transform duration-700 ease-out group-data-[highlighted]:scale-[1.05]" />
                  </span>
                  <span className="mt-3 block text-[0.95rem]">{pick(c.name)}</span>
                </Link>
              </DropdownMenuPlainItem>
              {children(c.slug).map((x) => (
                <DropdownMenuPlainItem key={x.slug} asChild className={cn("mt-1.5 block text-sm text-[#9fb1bf]", item)}>
                  <Link to={`/category/${x.slug}`}>{pick(x.name)}</Link>
                </DropdownMenuPlainItem>
              ))}
            </div>
          ))}
        </div>
        <DropdownMenuPlainItem asChild className={cn("mt-6 flex items-center justify-between border-t border-white/10 pt-5 text-sm text-[#9fb1bf]", item)}>
          <Link to="/shop">
            {t("See all products", "সব পণ্য দেখুন")}
            <Icon icon={ArrowRightIcon} />
          </Link>
        </DropdownMenuPlainItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Header({ openCart, openSearch }) {
  const { t, pick } = useT();
  const nav = useMenu("header");
  const siteName = useSiteName();
  const { top, children } = useCatalog();
  const [menu, setMenu] = useState(false);
  const { cart, compare, wishlist, settings, theme, setTheme, me } = useStore();
  const count = cart.reduce((n, l) => n + l.qty, 0);
  const { pathname } = useLocation();
  useEffect(() => setMenu(false), [pathname]);
  const themeName = theme === "dark" ? t("Light theme", "লাইট থিম") : t("Dark theme", "ডার্ক থিম");
  const searchLabel = t("Search products", "পণ্য খুঁজুন");

  return (
    <>
      <div className="dark no-print bg-[#060c13] text-[#9fb1bf]">
        <div className="wrap flex h-10 items-center justify-between gap-4 text-sm">
          <a
            href={`tel:${settings.phone}`}
            onClick={() => track("click_to_call", { placement: "header" })}
            className="flex shrink-0 items-center gap-2 text-foreground"
          >
            <Icon icon={PhoneIcon} className="text-teal" />
            {settings.phone}
          </a>
          <p className="hidden truncate md:block">{pick(settings.notice)}</p>
          <div className="flex items-center gap-5">
            <Link to="/track" className="hidden items-center gap-2 transition-colors hover:text-foreground sm:flex">
              <Icon icon={TruckIcon} />
              {t("Track order", "অর্ডার ট্র্যাক")}
            </Link>
            <LangSwitch />
          </div>
        </div>
      </div>
      <header className="dark no-print sticky top-0 z-50 border-b border-white/8 bg-[#0a1621] text-foreground">
        <div className="wrap flex h-16 items-center gap-1 lg:h-[4.75rem]">
          <Button variant="ghost" size="icon" className="-ml-2 xl:hidden" aria-label={t("Open menu", "মেনু খুলুন")} onClick={() => setMenu(true)}>
            <Icon icon={MenuIcon} className="text-xl" />
          </Button>
          <Link to="/" aria-label={siteName} className="mr-auto xl:mr-6">
            <Logo />
          </Link>
          <nav className="mr-auto hidden items-center xl:flex" aria-label={t("Main", "প্রধান")}>
            <CategoryMenu />
            {nav.map(([to, label]) => (
              <Go
                as={NavLink}
                key={to}
                to={to}
                className={({ isActive }) => cn("px-3 py-2 text-sm text-white/80 transition-colors hover:text-white", isActive && "text-white underline decoration-teal underline-offset-8")}
              >
                {label}
              </Go>
            ))}
          </nav>
          <button
            type="button"
            onClick={openSearch}
            className="mr-2 hidden h-10 w-56 items-center gap-3 rounded-lg border border-white/15 bg-white/5 px-3.5 text-left text-sm text-[#9fb1bf] transition-colors hover:border-white/35 lg:flex 2xl:w-72"
          >
            <Icon icon={SearchIcon} className="text-base" />
            {searchLabel}
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden sm:inline-flex"
            aria-label={themeName}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Icon icon={theme === "dark" ? SunIcon : MoonIcon} className="text-lg" />
          </Button>
          <Button asChild variant="ghost" size="icon" className="relative hidden sm:inline-flex">
            <Link to="/compare" aria-label={t("Compare", "তুলনা")}>
              <Icon icon={ArrowLeftRightIcon} className="text-lg" />
              <Count n={compare.length} />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" className="relative hidden sm:inline-flex">
            <Link to="/wishlist" aria-label={t("Wishlist", "উইশলিস্ট")}>
              <Icon icon={HeartIcon} className="text-lg" />
              <Count n={wishlist.length} />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon">
            <Link to={me ? (me.role ? "/admin" : "/account") : "/login"} aria-label={t("Account", "অ্যাকাউন্ট")}>
              <Icon icon={UserIcon} className="text-lg" />
            </Link>
          </Button>
          <Button variant="ghost" size="icon" className="relative -mr-2" aria-label={t("Cart, {0} items", "কার্ট, {0}টি পণ্য", count)} onClick={openCart}>
            <Icon icon={ShoppingBagIcon} className="text-lg" />
            <Count n={count} />
          </Button>
        </div>
        <Dialog open={menu} onOpenChange={setMenu}>
          <SheetContent side="left" title={t("Menu", "মেনু")}>
            <nav className="grow overflow-y-auto p-3">
              {top.map((c) => (
                <div key={c.slug} className="border-b py-1.5">
                  <Link to={`/category/${c.slug}`} className="flex items-center gap-4 p-2 hover:bg-muted">
                    <span className="relative size-14 shrink-0 overflow-hidden rounded-lg">
                      <CategoryPicture category={c} sizes="4rem" />
                    </span>
                    {pick(c.name)}
                  </Link>
                  {children(c.slug).length > 0 && (
                    <p className="flex flex-wrap gap-x-4 pb-1 pl-20 text-sm text-muted-foreground">
                      {children(c.slug).map((x) => (
                        <Link key={x.slug} to={`/category/${x.slug}`} className="py-1 hover:text-foreground">
                          {pick(x.name)}
                        </Link>
                      ))}
                    </p>
                  )}
                </div>
              ))}
              <div className="pt-3">
                {[
                  ["/shop", t("All products", "সব পণ্য")],
                  ...nav,
                  ["/track", t("Track order", "অর্ডার ট্র্যাক")],
                  ["/compare", t("Compare", "তুলনা")],
                  ["/wishlist", t("Wishlist", "উইশলিস্ট")],
                  ["/contact", t("Contact", "যোগাযোগ")],
                ].map(([to, label]) => (
                  <Go key={to} to={to} className="block px-3 py-2 hover:bg-muted">
                    {label}
                  </Go>
                ))}
              </div>
            </nav>
            <div className="border-t p-4">
              <Button variant="outline" className="w-full" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                <Icon icon={theme === "dark" ? SunIcon : MoonIcon} />
                {themeName}
              </Button>
            </div>
          </SheetContent>
        </Dialog>
      </header>
      {/* On small screens search has its own row. It scrolls away with the page. */}
      <div className="dark no-print bg-[#0a1621] pb-3 pt-2.5 lg:hidden">
        <div className="wrap">
          <button
            type="button"
            onClick={openSearch}
            className="flex h-11 w-full items-center gap-3 rounded-lg border border-white/15 bg-white/5 px-4 text-left text-[#9fb1bf]"
          >
            <Icon icon={SearchIcon} />
            {searchLabel}
          </button>
        </div>
      </div>
    </>
  );
}

/** Asks before any tracking script loads. Shows only when the admin has set a tracking ID. */
function Consent() {
  const { t } = useT();
  const { settings, consent, setConsent } = useStore();
  const wanted = settings.ga4 || settings.pixel;
  useEffect(() => {
    if (wanted && consent === "yes") loadTrackers(settings);
  }, [wanted, consent, settings]);
  if (!wanted || consent) return null;
  return (
    <div role="region" aria-label={t("Cookies", "কুকি")} className="no-print fixed inset-x-3 bottom-3 z-[55] mx-auto grid max-w-2xl items-center gap-4 rounded-xl border bg-card p-5 shadow-lg sm:grid-cols-[1fr_auto]">
      <p className="text-sm">
        {t("May we use cookies to count visits and measure our ads? The shop works either way.", "ভিজিট গণনা ও বিজ্ঞাপনের ফল দেখতে কুকি ব্যবহার করতে পারি? না চাইলেও শপ ঠিকমতো চলবে।")}{" "}
        <Link to="/policy/privacy" className="underline underline-offset-4">
          {t("Privacy policy", "গোপনীয়তা নীতি")}
        </Link>
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => setConsent("no")}>
          {t("No", "না")}
        </Button>
        <Button onClick={() => setConsent("yes")}>{t("Allow", "অনুমতি দিন")}</Button>
      </div>
    </div>
  );
}

function Footer() {
  const { t, pick } = useT();
  const { settings, pages } = useStore();
  const siteName = useSiteName();
  const { top } = useCatalog();
  const [shop, help, company] = [useMenu("shop"), useMenu("help"), useMenu("company")];
  const links = (list) =>
    list.map(([to, label]) => (
      <Go key={to} className={link} to={to}>
        {label}
      </Go>
    ));
  const social = Object.entries(settings.social).filter(([, url]) => /^https:\/\//.test(url));
  const link = "block py-1.5 text-sm text-foreground/90 transition-colors hover:text-teal";
  return (
    <footer className="dark no-print mt-24 bg-[#060c13] text-foreground lg:mt-32">
      <div className="wrap grid gap-x-10 gap-y-12 pb-16 pt-16 sm:grid-cols-2 lg:grid-cols-[1.8fr_1fr_1fr_1fr] lg:pt-24">
        <div>
          <Logo />
          <p className="mt-8 max-w-[14ch] text-2xl leading-snug lg:text-3xl">{t("Your trusted partner", "আপনার বিশ্বস্ত প্রতিষ্ঠান")}</p>
          <address className="mt-8 grid gap-2 text-sm not-italic text-muted-foreground">
            <a className="hover:text-foreground" href={`tel:${settings.phone}`}>
              <Icon icon={PhoneIcon} className="mr-3 w-4 text-muted-foreground" />
              {settings.phone}
            </a>
            <a className="hover:text-foreground" href={`mailto:${settings.email}`}>
              <Icon icon={MailIcon} className="mr-3 w-4 text-muted-foreground" />
              {settings.email}
            </a>
            <span className="flex">
              <Icon icon={MapPinIcon} className="mr-3 mt-1 w-4 text-muted-foreground" />
              {pick(settings.address)}
            </span>
            {pick(settings.hours) && (
              <span className="flex">
                <Icon icon={ClockIcon} className="mr-3 mt-1 w-4 text-muted-foreground" />
                {pick(settings.hours)}
              </span>
            )}
          </address>
          {social.length > 0 && (
            <p className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm capitalize">
              {social.map(([k, url]) => (
                <a key={k} href={url} target="_blank" rel="noreferrer" className="hover:text-teal">
                  {k}
                </a>
              ))}
            </p>
          )}
        </div>
        <nav aria-label={t("Shop", "কেনাকাটা")}>
          <h2 className="mb-4 text-sm text-muted-foreground">{t("Shop", "কেনাকাটা")}</h2>
          {top.map((c) => (
            <Link key={c.slug} className={link} to={`/category/${c.slug}`}>
              {pick(c.name)}
            </Link>
          ))}
          {links(shop)}
        </nav>
        <nav aria-label={t("Help", "সহায়তা")}>
          <h2 className="mb-4 text-sm text-muted-foreground">{t("Help", "সহায়তা")}</h2>
          {links(help)}
        </nav>
        <nav aria-label={t("Company", "প্রতিষ্ঠান")}>
          <h2 className="mb-4 text-sm text-muted-foreground">{t("Company", "প্রতিষ্ঠান")}</h2>
          {links(company)}
          {pages
            .filter((p) => p.status !== "hidden")
            .map((p) => (
              <Link key={p.id} className={link} to={`/policy/${p.id}`}>
                {pick(p.title)}
              </Link>
            ))}
        </nav>
      </div>
      <div className="border-t">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 py-5 pb-24 text-sm text-muted-foreground sm:grid sm:grid-cols-[1fr_auto_1fr] sm:pb-5">
          <span>© {new Date().getFullYear()} {siteName}</span>
          <span className="order-last w-full sm:order-none sm:w-auto">
            {t("Developed by", "ডেভেলপ করেছে")}{" "}
            <a href="https://nexolioit.com/" target="_blank" rel="noopener" className="font-medium text-foreground transition-colors hover:text-teal">
              NexolioIT
            </a>
          </span>
          <Link to="/credits" className="ml-auto hover:text-foreground">
            {t("Photo credits", "ছবির কৃতজ্ঞতা")}
          </Link>
        </div>
      </div>
    </footer>
  );
}

export function Layout() {
  const { t } = useT();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { phone, assistant, whatsapp } = useStore((s) => s.settings);

  useEffect(() => {
    const open = () => setCartOpen(true);
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("mypower:open-cart", open);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("mypower:open-cart", open);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    setCartOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  return (
    <>
      <a
        href="#main"
        className="sr-only z-[90] rounded border bg-muted p-3 font-medium text-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main").focus();
        }}
      >
        {t("Skip to content", "মূল অংশে যান")}
      </a>
      <Header openCart={() => setCartOpen(true)} openSearch={() => setSearchOpen(true)} />
      <main id="main" tabIndex={-1} className="min-h-[60vh] outline-none">
        <Outlet />
      </main>
      <Footer />
      <Consent />
      <CartSheet open={cartOpen} onOpenChange={setCartOpen} />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} onGo={navigate} />
      {!pathname.startsWith("/checkout") && (
        <div className="no-print fixed bottom-4 right-4 z-40 grid gap-3 sm:bottom-6 sm:right-6">
          {/* Product pages have a buy bar along the bottom, so the button sits above it. */}
          {assistant !== false && <Assistant raised={pathname.startsWith("/product")} />}
          {whatsapp !== false && !/^\/(checkout|product|compare)/.test(pathname) && (
            <a
              href={waLink(phone)}
              target="_blank"
              rel="noreferrer"
              onClick={() => track("click_whatsapp", { placement: "floating" })}
              aria-label={t("Chat on WhatsApp", "হোয়াটসঅ্যাপে কথা বলুন")}
              className="grid size-12 place-items-center rounded-full sm:size-14 bg-[#128c4a] text-2xl text-white shadow-md transition-colors hover:bg-[#0f7a41]"
            >
              <Icon icon={faWhatsapp} />
            </a>
          )}
        </div>
      )}
    </>
  );
}
