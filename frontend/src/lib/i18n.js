import { useCallback, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { say } from "@/lib/texts";
import { useStore } from "@/store";

/** t("Only {0} left", "মাত্র {0}টি আছে", 3) returns the sentence for the active language, as the team last wrote it. */
export function useT() {
  const lang = useStore((s) => s.lang);
  const texts = useStore((s) => s.texts);
  const t = useCallback((en, bn, ...values) => say({ lang, texts }, en, bn, ...values), [lang, texts]);
  /** Reads a value that is either a plain string or { en, bn }. */
  const pick = useCallback((v) => (v && typeof v === "object" ? (v[lang] ?? v.en) : v), [lang]);
  return { t, pick, lang };
}

export function useSiteName() {
  const { pick } = useT();
  return pick(useStore((s) => s.settings?.siteName)) || "MyPower Technology";
}

const SITE = import.meta.env.VITE_SITE_URL || window.location.origin;
const about = {
  en: "MyPower Technology: LiFePO₄ lithium batteries for easy-bikes, plus phones, audio, wearables and accessories in Bangladesh.",
  bn: "মাই পাওয়ার টেকনোলজি: ইজি বাইকের LiFePO₄ লিথিয়াম ব্যাটারি, মোবাইল ফোন, অডিও, স্মার্টওয়াচ ও এক্সেসরিজ।",
};
const tag = (selector, make, value) => {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(make[0]);
    document.head.append(el);
  }
  for (const [k, v] of Object.entries({ ...make[1], ...value })) el.setAttribute(k, v);
};

/**
 * Title, description, canonical link, share picture and structured data of a page.
 * What the admin wrote for this address under Content > SEO wins over the text given here.
 */
export function useSeo(title, description, { image, data, noindex = false } = {}) {
  const { pathname } = useLocation();
  const { pick, lang } = useT();
  const own = useStore((s) => s.seo[pathname]);
  const share = useStore((s) => s.images.share);
  const site = useSiteName();
  const heading = pick(own?.title) || (title ? `${title} | ${site}` : site);
  const text = pick(own?.text) || description || about[lang];
  const json = data ? JSON.stringify(data) : "";
  useEffect(() => {
    const url = SITE + pathname;
    document.title = heading;
    tag('meta[name="description"]', ["meta", { name: "description" }], { content: text });
    tag('meta[name="robots"]', ["meta", { name: "robots" }], { content: noindex ? "noindex" : "index, follow" });
    tag('link[rel="canonical"]', ["link", { rel: "canonical" }], { href: url });
    for (const [k, v] of Object.entries({ title: heading, description: text, url, type: "website", image: image ? new URL(image, SITE).href : new URL(share || "/share.jpg", SITE).href }))
      tag(`meta[property="og:${k}"]`, ["meta", { property: `og:${k}` }], { content: v });
    if (!json) return;
    const script = Object.assign(document.createElement("script"), { type: "application/ld+json", textContent: json });
    document.head.append(script);
    return () => script.remove();
  }, [pathname, heading, text, image, share, json, noindex]);
}
