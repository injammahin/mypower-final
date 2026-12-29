import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().slice(0, 170);

/** The live website data. Without a running backend, the starting data next to this project is used. */
async function content(backend) {
  try {
    const r = await fetch(`${backend}/api/site`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    if (r.ok) return await r.json();
  } catch {
    // falls through
  }
  try {
    const seed = JSON.parse(readFileSync(fileURLToPath(new URL("../../backend/database/seed/site.json", import.meta.url)), "utf8"));
    console.warn("\nSEO files: the backend did not answer, so the starting data was used.");
    return { ...seed.lists, ...seed.settings };
  } catch {
    console.warn("\nSEO files: no backend and no starting data, so only the main pages were written.");
    return { categories: [], brands: [], products: [], pages: [], seo: {}, images: {}, settings: {} };
  }
}

/** Every public page with the Bangla title and description a new visitor sees. */
function pages(s) {
  const on = s.categories.filter((c) => c.active);
  const list = [
    ["/", "", "ইজি বাইকের LiFePO₄ লিথিয়াম ব্যাটারি, মোবাইল ফোন, অডিও, স্মার্টওয়াচ ও এক্সেসরিজ।"],
    ["/shop", "সব পণ্য"],
    ["/offers", "অফার"],
    ["/brands", "ব্র্যান্ড"],
    ["/emi", "কিস্তি"],
    ["/support", "ওয়ারেন্টি ও সাপোর্ট"],
    ["/branches", "শাখা"],
    ["/about", "আমাদের সম্পর্কে"],
    ["/contact", "যোগাযোগ"],
    ["/faq", "সাধারণ প্রশ্ন"],
    ...on.map((c) => [`/category/${c.slug}`, c.seoTitle?.bn || c.name.bn, c.seoText?.bn || c.intro.bn]),
    ...s.brands.filter((b) => b.active).map((b) => [`/brand/${b.slug}`, b.name, b.intro.bn]),
    ...s.products.filter((p) => p.status === "published").map((p) => [`/product/${p.slug}`, p.seoTitle?.bn || p.name.bn, p.seoText?.bn || p.short.bn]),
    ...s.pages.filter((p) => p.status !== "hidden").map((p) => [`/policy/${p.id}`, p.seoTitle?.bn || p.title.bn, p.seoText?.bn || p.body[0]?.text.bn]),
  ];
  return list.map(([url, title, text]) => [url, s.seo?.[url]?.title?.bn || title, plain(s.seo?.[url]?.text?.bn || text)]);
}

/**
 * After `npm run build`: writes sitemap.xml, robots.txt and one HTML file per public page.
 * Link previews (WhatsApp, Facebook) do not run JavaScript, so each page needs its own title and description in the file.
 * The list comes from the backend, so build again after adding products or pages. The backend also serves a live /api/sitemap.
 */
export const seoFiles = (site, backend) => ({
  name: "mypower-seo-files",
  apply: "build",
  async writeBundle({ dir }) {
    const data = await content(backend);
    const name = data.settings?.siteName?.en || "MyPower Technology";
    const share = data.images?.share ? site + data.images.share : `${site}/share.jpg`;
    const write = (file, text) => {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      writeFileSync(path.join(dir, file), text);
    };
    const html = readFileSync(path.join(dir, "index.html"), "utf8");
    const list = pages(data);
    for (const [url, title, text] of list) {
      const heading = title ? `${title} | ${name}` : name;
      const about = text || list[0][2];
      const head = [
        `<link rel="canonical" href="${site}${url}" />`,
        ...Object.entries({ title: heading, description: about, url: site + url, type: "website", image: share }).map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}" />`),
      ].join("\n    ");
      write(
        path.join(url, "index.html"),
        html
          .replace(/<title>.*?<\/title>/, () => `<title>${esc(heading)}</title>\n    ${head}`)
          .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(about))
          .replace('<div id="root"></div>', () => `<div id="root"></div>\n    <noscript><h1>${esc(title || name)}</h1><p>${esc(about)}</p></noscript>`),
      );
    }
    write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${list.map(([u]) => `  <url><loc>${site}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
    write("robots.txt", `User-agent: *\n${["/admin", "/account", "/cart", "/checkout", "/order/", "/login", "/wishlist", "/compare", "/track"].map((x) => `Disallow: ${x}`).join("\n")}\n\nSitemap: ${site}/sitemap.xml\n`);
  },
});
