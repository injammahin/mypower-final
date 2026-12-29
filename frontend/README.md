# MyPower Technology: storefront and admin panel

React 19, Vite, Tailwind CSS 4, shadcn/ui components on Radix, Lucide icons and the Geist and Anek Bangla fonts. The data comes from the Laravel 12 API in `../backend`.

## Run it

Needs Node.js 22.12 or newer, PHP 8.2, Composer and MySQL (XAMPP is fine).

```bash
# backend, http://127.0.0.1:8010
cd backend
composer install
copy .env.example .env && php artisan key:generate   # first time only
php artisan migrate --seed                           # first time only: tables, first admin, sample records
composer start
php artisan test

# frontend, http://localhost:5174 (Vite prints the address)
cd frontend
npm install
npm run dev
npm run build          # production site in dist/
npm run texts          # after changing a sentence in the code: refills Admin > Website words
```

- Everyone signs in at `/login`. Staff go to `/admin`, customers to `/account`.
- What a person sees in `/admin` follows their role. The menus and actions a role can have are listed in `backend/config/access.php`, and the server checks every one of them.

## Put it online

`/api/*` and `/uploads/*` must reach the backend. On the static host, put rewrites for those two **before** the rule that sends every route to `index.html` (`vercel.json`, `public/_redirects`). In the backend `.env`, set `APP_URL`, `FRONTEND_URL`, `APP_ENV=production`, `APP_DEBUG=false` and the database. Back up the database and `backend/public/uploads`. `BACKEND_URL` tells `npm run build` and `npm run dev` where the backend is.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/store/index.js` | Every action, and the data from the API |
| `src/lib/api.js` | Calls to the API |
| `src/data/content.js` | Order and payment statuses |
| `src/data/photos.js` | Built-in product cut-outs and photos |
| `src/data/texts.json` | Every sentence of the website, made by `npm run texts` |
| `src/lib/assistant.js` | The shop assistant's answers. Rule-based, no AI model |
| `src/lib/analytics.js` | Campaign tracking, GA4 and Meta Pixel (only after consent) |
| `seo/plugin.js` | Writes the sitemap, robots.txt and one HTML file per page after a build |
| `src/components`, `src/pages`, `src/admin` | Building blocks, website and admin screens |
| `../backend/config/access.php` | Menus and actions for roles |
| `../backend/app/Http/Controllers/Api` | The API |
| `../backend/app/Support/Gateway.php` | SSLCommerz |
| `../backend/database/seed/site.json` | First content and sample records |

Text is bilingual: `t("English", "বাংলা")`. The admin panel is in English.

Link previews and the sitemap use `https://www.mypowerbd.com`, or the Vercel production address when built there. Set `VITE_SITE_URL` to change it.

## Confirm with MyPower before launch

- **Sample products.** Everything except the three MyPower batteries is placeholder stock (`sample: true`), including names, specs and prices.
- **Photos.** Sample products, categories and the rickshaw use stock photos, and some show other brands' devices. Replace them with approved product photos. Keep `/credits` for as long as the CC BY photos are used.
- **Stock numbers, delivery fees and coupons** are demo values.
- **Guarantee.** 30 + 20 months comes from the leaflets. The written terms are still missing.
- **Cycle life.** The leaflets print `৪০০০+` (4000+). The SRS says 8000+. The site shows neither.
- **Waterproof, app monitoring and range claims** are left out until there is proof, as the SRS asks.
- **৳1,000 battery advance, VAT, branch pickup and the 15 January 2027 opening banner** are built but switched off. Turn them on in the admin once confirmed.
- **EMI.** Charges, lengths and partner names need an agreement first. A request is never shown as an approval.
- **Policies** are short drafts, marked as drafts on the page.
- **Logo** is redrawn from the leaflet. Swap in the original vector file.

## Not built yet

- SMS and email. A customer who forgets a password calls, and staff set a new one under Customers.
- Courier links.
- A real AI model behind the assistant (see the note at the top of `src/lib/assistant.js`).
