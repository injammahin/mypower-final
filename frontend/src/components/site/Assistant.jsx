import { ArrowUpIcon, ArrowUpRightIcon, RotateCcwIcon, SparklesIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { askAssistant } from "@/lib/assistant";
import { useT } from "@/lib/i18n";
import { cn, taka, track } from "@/lib/utils";
import { useStore } from "@/store";
import { useCatalog } from "@/store/catalog";
import { waLink } from "./Layout";
import { ProductArt } from "./ProductArt";
import { useShopActions } from "./ProductCard";

/* This card is the one place with soft corners: 12px outside, 8px for what sits inside it. */
const chipClass = "rounded-[8px] border bg-background px-3 py-2 text-left text-sm transition-colors hover:border-foreground/40 hover:bg-muted";

function ProductRow({ product, onAdd, onGo }) {
  const { t, pick } = useT();
  const v = product.variants.find((x) => x.stock > 0) ?? product.variants[0];
  return (
    <li className="flex items-center gap-3 border-b p-2.5 last:border-b-0">
      <Link to={`/product/${product.slug}`} onClick={onGo} className="tile size-14 shrink-0 rounded-[6px]" tabIndex={-1} aria-hidden="true">
        <ProductArt art={product.art} sizes="4rem" className="p-2" />
      </Link>
      <span className="min-w-0 grow text-sm">
        <Link to={`/product/${product.slug}`} onClick={onGo} className="line-clamp-2 leading-snug underline-offset-4 hover:underline">
          {pick(product.name)}
        </Link>
        <span className="mt-0.5 block tabular-nums text-muted-foreground">{taka(v.sale ?? v.price)}</span>
      </span>
      <Button variant="outline" size="sm" className="rounded-[8px] px-3" disabled={!v.stock} onClick={() => onAdd(product, v)}>
        {v.stock ? t("Add", "যোগ করুন") : t("Sold out", "স্টক শেষ")}
      </Button>
    </li>
  );
}

/** Floating chat. The answers come from `askAssistant`, which follows rules and uses only shop data. */
export function Assistant({ raised }) {
  const { t, lang } = useT();
  const { products, faqs, settings, texts } = useStore();
  const catalog = useCatalog();
  const { addToCart } = useShopActions();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([]);
  const memory = useRef({});
  const chat = useRef(0); // goes up on "start again", so a late answer from the old chat is dropped
  const scroller = useRef(null);
  const input = useRef(null);
  const launcher = useRef(null);

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (messages.length) scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  const close = () => {
    setOpen(false);
    launcher.current?.focus({ preventScroll: true });
  };
  // On phones the panel covers the page, so following a link closes it.
  const onGo = () => window.matchMedia("(max-width: 639px)").matches && setOpen(false);
  const say = (message) => setMessages((m) => [...m, message]);

  const add = (product, variant, bn = lang === "bn") => {
    const ok = addToCart(product, variant, 1, { quiet: true });
    if (!ok) return;
    memory.current = { products: [product.id] };
    say({
      from: "bot",
      text: bn ? `${product.name.bn} কার্টে যোগ হয়েছে।` : `${product.name.en} is in your cart.`,
      links: [
        [bn ? "কার্ট দেখুন" : "View cart", "/cart"],
        [bn ? "চেকআউট" : "Checkout", "/checkout"],
      ],
    });
  };

  const send = async (value) => {
    const question = value.trim();
    if (!question || busy) return;
    const id = chat.current;
    setText("");
    say({ from: "me", text: question });
    setBusy(true);
    track("assistant_message");
    let a;
    try {
      a = await askAssistant(question, { products, faqs, settings, texts, lang, catalog }, memory.current);
    } catch {
      a = { text: t("Something went wrong. Please try again.", "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।") };
    }
    if (id !== chat.current) return;
    setBusy(false);
    if (a.products) memory.current = { products: a.products };
    if (a.add) add(a.add.product, a.add.variant, a.bn);
    else say({ from: "bot", ...a });
  };

  const starters = [
    t("Help me choose a battery", "ব্যাটারি বাছতে সাহায্য করুন"),
    t("Headphones under ৳3,000", "৩০০০ টাকার মধ্যে হেডফোন"),
    t("What is the warranty?", "ওয়ারেন্টি কত দিনের?"),
    t("Can I pay in instalments?", "কিস্তিতে কেনা যাবে?"),
  ];

  return (
    <>
      <button
        ref={launcher}
        type="button"
        aria-expanded={open}
        aria-label={t("Ask the shop assistant", "শপ অ্যাসিস্ট্যান্টকে জিজ্ঞেস করুন")}
        onClick={() => {
          setOpen(!open);
          if (!open) track("assistant_open");
        }}
        className={cn(
          "group grid size-12 place-items-center rounded-full border border-white/20 bg-[#0a1b2e] text-xl text-white shadow-md transition-[background-color,transform] hover:bg-[#16304b] sm:size-14 sm:text-2xl",
          raised && "-translate-y-16",
        )}
      >
        <Icon icon={open ? XIcon : SparklesIcon} />
      </button>

      {/* Rendered on <body>, so the sticky header can never cover it. It grows with the chat and stops below the header. */}
      {open &&
        createPortal(
        <section
          role="dialog"
          aria-label={t("Shop assistant", "শপ অ্যাসিস্ট্যান্ট")}
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="no-print fixed inset-x-0 bottom-0 z-[60] flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[12px] border bg-background text-foreground shadow-[0_24px_64px_-16px_rgb(10_27_46/0.4)] duration-300 animate-in fade-in-0 slide-in-from-bottom-4 sm:inset-x-auto sm:bottom-6 sm:right-24 sm:max-h-[min(calc(100dvh-10rem),40rem)] sm:w-[24rem] sm:rounded-[12px]"
        >
          <header className="dark flex shrink-0 items-center gap-3 bg-[#0a1621] px-5 py-3.5 text-foreground">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal/15 text-lg text-teal">
              <Icon icon={SparklesIcon} />
            </span>
            <div className="mr-auto">
              <h2 className="text-base leading-tight">{t("MyPower assistant", "মাই পাওয়ার অ্যাসিস্ট্যান্ট")}</h2>
              <p className="text-xs text-muted-foreground">{t("Demo. Answers from shop data.", "ডেমো। শপের তথ্য থেকে উত্তর দেয়।")}</p>
            </div>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="size-9"
                aria-label={t("Start again", "নতুন করে শুরু করুন")}
                onClick={() => {
                  chat.current += 1;
                  memory.current = {};
                  setBusy(false);
                  setMessages([]);
                  input.current?.focus();
                }}
              >
                <Icon icon={RotateCcwIcon} />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="-mr-2 size-9" aria-label={t("Close", "বন্ধ করুন")} onClick={close}>
              <Icon icon={XIcon} className="text-lg" />
            </Button>
          </header>

          <div ref={scroller} className="min-h-0 grow overflow-y-auto overscroll-contain p-5">
            {messages.length === 0 ? (
              <>
                <p className="w-fit max-w-[90%] rounded-[12px] rounded-tl-[2px] bg-muted px-4 py-3 text-sm leading-relaxed">
                  {t(
                    "Hello! I can find a product, help you choose a battery, or explain delivery and warranty.",
                    "আসসালামু আলাইকুম! পণ্য খুঁজতে, ব্যাটারি বাছতে, বা ডেলিভারি ও ওয়ারেন্টি নিয়ে সাহায্য করতে পারি।",
                  )}
                </p>
                <p className="mb-2 mt-5 text-xs text-muted-foreground">{t("People often ask", "অনেকে যা জানতে চান")}</p>
                <div className="grid gap-2">
                  {starters.map((s) => (
                    <button key={s} type="button" className={cn(chipClass, "flex items-center justify-between gap-3 px-3.5 py-2.5")} onClick={() => send(s)}>
                      {s}
                      <Icon icon={ArrowUpRightIcon} className="shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <ol role="log" aria-live="polite" className="grid gap-5">
                {messages.map((m, i) =>
                  m.from === "me" ? (
                    <li key={i} className="max-w-[85%] justify-self-end rounded-[12px] rounded-br-[2px] bg-primary px-4 py-2.5 text-sm text-primary-foreground [overflow-wrap:anywhere]">
                      {m.text}
                    </li>
                  ) : (
                    <li key={i} className="grid min-w-0 gap-3 text-sm duration-300 animate-in fade-in-0">
                      <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                      {m.products && !m.quietProducts && (
                        <ul className="overflow-hidden rounded-[8px] border">
                          {m.products
                            .map((id) => products.find((p) => p.id === id))
                            .filter(Boolean)
                            .map((p) => (
                              <ProductRow key={p.id} product={p} onAdd={add} onGo={onGo} />
                            ))}
                        </ul>
                      )}
                      {m.sampleNote && (
                        <p className="text-xs text-muted-foreground">
                          {t("Sample items: names, specs and prices are placeholders.", "নমুনা পণ্য: নাম, স্পেসিফিকেশন ও দাম চূড়ান্ত নয়।")}
                        </p>
                      )}
                      {m.links && (
                        <p className="flex flex-wrap gap-x-5 gap-y-1">
                          {m.links.map(([label, to]) => {
                            const cls = "py-1 underline decoration-input underline-offset-4 transition-colors hover:decoration-foreground";
                            return to.startsWith("/") ? (
                              <Link key={to} to={to} onClick={onGo} className={cls}>
                                {label}
                              </Link>
                            ) : to === "whatsapp" ? (
                              <a key={to} href={waLink(settings.phone)} target="_blank" rel="noreferrer" className={cls}>
                                {label}
                              </a>
                            ) : (
                              <a key={to} href={to} className={cls}>
                                {label}
                              </a>
                            );
                          })}
                        </p>
                      )}
                      {m.chips && i === messages.length - 1 && !busy && (
                        <div className="flex flex-wrap gap-2">
                          {m.chips.map((c) => (
                            <button key={c} type="button" className={chipClass} onClick={() => send(c)}>
                              {c}
                            </button>
                          ))}
                        </div>
                      )}
                    </li>
                  ),
                )}
                {busy && (
                  <li className="flex gap-1.5 py-2" aria-label={t("Writing an answer", "উত্তর লেখা হচ্ছে")}>
                    {[0, 150, 300].map((d) => (
                      <span key={d} className="size-1.5 animate-pulse rounded-full bg-muted-foreground" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </li>
                )}
              </ol>
            )}
          </div>

          <form
            className="m-3 mt-0 flex shrink-0 items-center gap-1 rounded-[10px] border border-input bg-background p-1 transition-colors focus-within:border-foreground/50"
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
          >
            <input
              ref={input}
              value={text}
              maxLength={300}
              onChange={(e) => setText(e.target.value)}
              aria-label={t("Your question", "আপনার প্রশ্ন")}
              placeholder={t("Ask about a product or an order", "পণ্য বা অর্ডার নিয়ে জিজ্ঞেস করুন")}
              className="h-10 min-w-0 grow bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            />
            <Button type="submit" size="icon" className="size-10 rounded-[8px]" disabled={!text.trim() || busy} aria-label={t("Send", "পাঠান")}>
              <Icon icon={ArrowUpIcon} className="text-lg" />
            </Button>
          </form>
        </section>,
        document.body,
      )}
    </>
  );
}
