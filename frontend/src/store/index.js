import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { isOpen } from "@/data/content";
import { attribution } from "@/lib/analytics";
import { api, setToken, whenSignedOut } from "@/lib/api";
import { readPhoto, track } from "@/lib/utils";
import { inside } from "./catalog";

/**
 * Everything on the website comes from the database through the API. This store keeps the copy that the pages show.
 * Only the visitor's own things (cart, language, wishlist, sign-in) are kept in the browser.
 */

// Falls back to memory when the browser blocks localStorage.
const memory = {};
const guard = (fn, other) => (...a) => {
  try {
    return fn(...a);
  } catch {
    return other(...a);
  }
};
const safeStorage = {
  getItem: guard((k) => localStorage.getItem(k), (k) => memory[k] ?? null),
  setItem: guard((k, v) => localStorage.setItem(k, v), (k, v) => void (memory[k] = v)),
  removeItem: guard((k) => localStorage.removeItem(k), (k) => void delete memory[k]),
};

// Records ------------------------------------------------------------------------

const staffOnly = ["orders", "requests", "movements", "audit", "media", "coupons"];
const newestFirst = new Set(["orders", "requests", "reviews", "movements", "audit", "media"]);
const idOf = (list, x) => (list === "orders" ? x.no : x.id);

/** Brings an answer of the admin API, { upsert, remove, set }, into the store. */
function merge(s, { upsert = {}, remove = {}, set = {}, full }) {
  const out = { ...set };
  for (const [list, rows] of Object.entries(upsert)) {
    // Lists that visitors see too stay as they are when this person's role may not open them.
    if (full && (rows.length || staffOnly.includes(list))) {
      out[list] = rows;
      continue;
    }
    if (!rows.length) continue;
    const next = new Map(rows.map((x) => [idOf(list, x), x]));
    const kept = s[list].map((x) => {
      const id = idOf(list, x);
      const y = next.get(id) ?? x;
      next.delete(id);
      return y;
    });
    out[list] = newestFirst.has(list) ? [...next.values(), ...kept] : [...kept, ...next.values()];
  }
  for (const [list, ids] of Object.entries(remove)) out[list] = (out[list] ?? s[list]).filter((x) => !ids.includes(idOf(list, x)));
  return out;
}

/** Units promised to open orders but not sent yet. Sample orders never took any stock. */
export const reservedUnits = (orders, vid, branch) =>
  orders
    .filter((o) => !o.demo && isOpen(o))
    .flatMap((o) => o.items)
    .filter((i) => i.vid === vid)
    .reduce((n, i) => n + (branch ? (i.from?.[branch] ?? 0) : i.qty), 0);

export function paidOf(order) {
  const sum = (type) => (order.payment.log ?? []).filter((x) => x.type === type).reduce((n, x) => n + x.amount, 0);
  // Older orders have a status but no payment lines.
  const paid = order.payment.log?.length ? sum("received") : order.payment.status === "paid" ? order.totals.total : 0;
  return { paid, refunded: sum("refund") };
}

// Who may do what ------------------------------------------------------------------

/** `permission` is "menu.action", such as "products.update". The server checks the same thing again on every request. */
export const can = (s, permission) => !!s.me?.role && (s.me.role.super || s.me.role.permissions.includes(permission));
/** No branches chosen means every branch. */
export const mayTouch = (s, branch) => !!s.me?.role && (s.me.role.super || !s.me.branches.length || s.me.branches.includes(branch));

// Cart -----------------------------------------------------------------------------

/** Joins cart lines with live products and calculates every total. The server calculates the same numbers again before it takes an order. */
export function computeCart(s, { district, pickup = false } = {}) {
  const { cart, products, coupon: c, settings, categories } = s;
  const lines = cart.flatMap((l) => {
    const product = products.find((p) => p.id === l.pid && p.status === "published");
    const variant = product?.variants.find((v) => v.id === l.vid);
    return variant ? [{ ...l, product, variant, price: variant.sale ?? variant.price }] : [];
  });
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0);
  let discount = 0;
  if (c) {
    const base = lines
      .filter((l) => !c.categories?.length || c.categories.some((slug) => inside(categories, l.product, slug)))
      .reduce((n, l) => n + l.price * l.qty, 0);
    if (base && base >= (c.minOrder ?? 0)) {
      discount = c.type === "percent" ? Math.round((base * c.value) / 100) : c.value;
      if (c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
      discount = Math.min(discount, base);
    }
  }
  const isBattery = (l) => inside(categories, l.product, "lithium-batteries");
  const hasBattery = lines.some(isBattery);
  const hasParcel = lines.some((l) => !isBattery(l));
  const batteryByPhone = !pickup && hasBattery && settings.feeBattery === "";
  const delivery = pickup
    ? 0
    : !district
      ? null
      : (hasParcel ? +(district === "Dhaka" ? settings.feeDhaka : settings.feeOutside) : 0) +
        (hasBattery && !batteryByPhone ? +settings.feeBattery : 0);
  const vatRate = +settings.vat || 0;
  const vat = Math.round(((subtotal - discount) * vatRate) / 100);
  const total = subtotal - discount + vat + (delivery ?? 0);
  return {
    lines,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotal,
    discount,
    coupon: discount ? c.code : null,
    vat,
    vatRate,
    delivery,
    pickup,
    batteryByPhone,
    hasBattery,
    onlyBattery: hasBattery && !hasParcel,
    advance: hasBattery && +settings.batteryAdvance > 0 ? Math.min(+settings.batteryAdvance, total) : 0,
    total,
  };
}

export const useCart = (options) => computeCart(useStore(), options);
const cartLines = (s) => s.cart.map(({ pid, vid, qty }) => ({ pid, vid, qty }));

// Store ------------------------------------------------------------------------------

const signedOut = { token: null, me: null, myOrders: [], myRequests: [], access: null, orders: [], requests: [], movements: [], audit: [], media: [], coupons: [], staff: [], roles: [], customers: [], gateway: null, stateAt: null };

export const useStore = create(
  persist(
    (set, get) => {
      /** Sends a change to the server and shows what changed. Answers { error } when it was not saved. */
      const send = async (method, path, body) => {
        const r = await api[method](path, body);
        if (!r.error) set((s) => merge(s, r));
        return r;
      };
      const path = encodeURIComponent;
      const keepOrder = (r) => {
        if (!r.error)
          set((s) => ({
            myOrders: [r.order, ...s.myOrders.filter((o) => o.no !== r.order.no)],
            orderKeys: r.token ? Object.fromEntries([[r.order.no, r.token], ...Object.entries(s.orderKeys).filter(([k]) => k !== r.order.no)].slice(0, 20)) : s.orderKeys,
          }));
        return r;
      };
      const session = async (r) => {
        if (r.error) return r;
        setToken(r.token);
        set({ token: r.token, me: r.me, myOrders: r.myOrders, myRequests: r.myRequests, access: r.access });
        if (r.me.role) await get().refresh();
        return r;
      };

      return {
        // The website, filled by `load`
        ready: false,
        failed: false,
        categories: [],
        brands: [],
        products: [],
        faqs: [],
        branches: [],
        banners: [],
        pages: [],
        reviews: [],
        settings: null,
        home: null,
        seo: {},
        texts: {},
        menus: {},
        images: {},
        about: null,
        credits: [],
        swatches: {},
        practicePayment: false,
        // The signed-in person, and what the admin panel shows to staff
        ...signedOut,
        // The visitor's own things, kept in this browser
        lang: "bn",
        theme: "light",
        adminTheme: "light",
        adminSlim: false, // the small icon menu
        weak: false, // signed in with a password anyone could guess
        cart: [],
        coupon: null,
        compare: [],
        wishlist: [],
        recent: [],
        searches: [],
        consent: null, // "yes" or "no" to analytics cookies
        orderKeys: {}, // order number -> key that opens it without an account

        load: async () => {
          const { token } = get();
          setToken(token);
          const [site, mine] = await Promise.all([api.get("site"), token ? api.get("me") : null]);
          if (site.error) return set({ failed: true });
          const { token: still } = get(); // a refused token was already cleared
          set({ ...site, ...(mine && !mine.error && still ? mine : {}), failed: false });
          if (mine?.me?.role) await get().refresh();
          set({ ready: true });
        },
        /** Fetches what changed since the last time. `all` starts over, so deleted records disappear too. */
        refresh: async (all) => {
          const { stateAt } = get();
          const r = await api.get(`admin/state${stateAt && !all ? `?since=${encodeURIComponent(stateAt)}` : ""}`);
          if (!r.error) set((s) => ({ ...merge(s, r), stateAt: r.at }));
          return r;
        },

        setLang: (lang) => set({ lang }),
        setTheme: (theme) => set({ theme }),
        setAdminTheme: (adminTheme) => set({ adminTheme }),
        setAdminSlim: (adminSlim) => set({ adminSlim }),
        setConsent: (consent) => set({ consent }),

        // Cart ---------------------------------------------------------------
        addToCart: (product, variant, qty = 1) => {
          const line = get().cart.find((l) => l.vid === variant.id);
          const wanted = (line?.qty ?? 0) + qty;
          if (wanted > variant.stock) return false;
          set((s) => ({
            cart: line
              ? s.cart.map((l) => (l.vid === variant.id ? { ...l, qty: wanted } : l))
              : [...s.cart, { pid: product.id, vid: variant.id, qty }],
          }));
          track("add_to_cart", { item_id: variant.sku, quantity: qty, price: variant.sale ?? variant.price, currency: "BDT" });
          return true;
        },
        setQty: (vid, qty) => set((s) => ({ cart: s.cart.map((l) => (l.vid === vid ? { ...l, qty } : l)) })),
        removeFromCart: (vid) => {
          set((s) => ({ cart: s.cart.filter((l) => l.vid !== vid) }));
          track("remove_from_cart", { item_id: vid });
        },
        clearCart: () => set({ cart: [], coupon: null }),
        /** Answers { error: "min", minOrder } and the like when the code cannot be used now. */
        applyCoupon: async (code) => {
          const r = await api.post("coupon", { code, cart: cartLines(get()) });
          if (!r.error) set({ coupon: r.coupon });
          return r;
        },
        removeCoupon: () => set({ coupon: null }),

        // Lists --------------------------------------------------------------
        toggleWish: (pid) =>
          set((s) => ({ wishlist: s.wishlist.includes(pid) ? s.wishlist.filter((x) => x !== pid) : [...s.wishlist, pid] })),
        /** Returns "added", "removed", "full" or "category". Only one category can be compared at a time. */
        toggleCompare: (pid) => {
          const { compare, products, settings } = get();
          if (compare.includes(pid)) {
            set({ compare: compare.filter((x) => x !== pid) });
            return "removed";
          }
          const cat = (id) => products.find((p) => p.id === id)?.category;
          if (compare.length && cat(compare[0]) !== cat(pid)) return "category";
          if (compare.length >= settings.maxCompare) return "full";
          set({ compare: [...compare, pid] });
          track("compare_products", { item_ids: [...compare, pid] });
          return "added";
        },
        clearCompare: () => set({ compare: [] }),
        viewed: (pid) => set((s) => ({ recent: [pid, ...s.recent.filter((x) => x !== pid)].slice(0, 8) })),
        searched: (q) =>
          set((s) => ({ searches: q ? [q, ...s.searches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6) : [] })),

        // Orders of the visitor ------------------------------------------------
        /** `key` belongs to one visit of the checkout, so a double click or a retry cannot make a second order. */
        placeOrder: async (order) => {
          const s = get();
          const r = await api.post("orders", { ...order, cart: cartLines(s), coupon: s.coupon?.code ?? null, source: attribution() });
          if (r.error) {
            // Something changed since the page was opened, so show the live prices, stock and coupon.
            if (["stock", "price", "empty"].includes(r.code)) {
              const site = await api.get("site");
              if (!site.error) set(site);
              if (s.coupon && (await get().applyCoupon(s.coupon.code)).error) set({ coupon: null });
            }
            return r;
          }
          keepOrder(r);
          set({ cart: [], coupon: null });
          track("purchase", {
            transaction_id: r.order.no,
            value: r.order.totals.total,
            currency: "BDT",
            items: r.order.items.map((i) => ({ item_id: i.sku, quantity: i.qty, price: i.price })),
          });
          return r;
        },
        fetchOrder: async (no) => keepOrder(await api.get(`orders/${path(no)}?token=${path(get().orderKeys[no] ?? "")}`)),
        trackOrder: async (no, mobile) => keepOrder(await api.post("track", { no, mobile })),
        /** Opens SSLCommerz. Answers { practice: true } while no real store is connected. */
        payOrder: (no) => api.post(`orders/${path(no)}/pay`, { token: get().orderKeys[no] }),
        practicePay: async (no) => keepOrder(await api.post(`orders/${path(no)}/practice`, { token: get().orderKeys[no] })),
        /** What a customer may do to their own order: cancel it before we confirm it, or ask to return it. */
        customerOrder: async (no, status, note) => keepOrder(await api.post(`orders/${path(no)}/ask`, { token: get().orderKeys[no], status, note })),

        // Forms ----------------------------------------------------------------
        addRequest: async (kind, { file, ...data }) => {
          if (file?.blob) {
            const up = await api.photo("photo", file.blob, file.name);
            if (up.error) return up;
            data.file = { name: file.name, src: up.src };
          }
          const r = await send("post", "requests", { kind, source: attribution(), ...data });
          if (r.error) return r;
          track("generate_lead", { form_type: kind });
          if (get().token) api.get("me").then((m) => m.error || set({ myRequests: m.myRequests }));
          return r;
        },
        addReview: (review) => api.post("reviews", review),

        // Account ----------------------------------------------------------------
        signIn: async (login, password) => {
          const r = await session(await api.post("login", { login, password }));
          if (!r.error) set({ weak: password.length < 8 || /^(\d+|password.*)$/i.test(password) });
          return r;
        },
        register: async (values) => session(await api.post("register", values)),
        signOut: async () => {
          await api.post("logout");
          setToken(null);
          set(signedOut);
          const site = await api.get("site"); // drops the drafts that only staff may see
          if (!site.error) set(site);
        },
        patchProfile: async (patch) => {
          const r = await api.patch("me", patch);
          if (!r.error) set({ me: r.me });
          return r;
        },
        changePassword: async (old, password) => {
          const r = await api.post("me/password", { old, password });
          if (!r.error) set({ weak: false });
          return r;
        },

        // Admin panel ----------------------------------------------------------------
        setOrderStatus: (no, status, note = "") => send("post", `admin/orders/${path(no)}/status`, { status, note }),
        assignBranch: (no, branch) => send("post", `admin/orders/${path(no)}/branch`, { branch }),
        patchOrder: (no, patch) => send("patch", `admin/orders/${path(no)}`, patch),
        recordPayment: (no, x) => send("post", `admin/orders/${path(no)}/payment`, x),
        refundOrder: (no, x) => send("post", `admin/orders/${path(no)}/refund`, x),
        patchRequest: (id, patch) => send("patch", `admin/requests/${path(id)}`, patch),
        deleteRequest: (id) => send("del", `admin/requests/${path(id)}`),
        setReview: (id, status) => send("post", `admin/reviews/${path(id)}`, { status }),
        deleteReview: (id) => send("del", `admin/reviews/${path(id)}`),
        saveProduct: (product) => send("post", "admin/products", { product }),
        setProductStatus: (id, status) => send("post", `admin/products/${path(id)}/status`, { status }),
        deleteProduct: (id) => send("del", `admin/products/${path(id)}`),
        adjustStock: (vid, branch, delta, reason, note = "") => send("post", "admin/stock/adjust", { vid, branch, delta, reason, note }),
        transferStock: (vid, from, to, qty) => send("post", "admin/stock/transfer", { vid, from, to, qty }),
        /** Adds or replaces one record of a list: categories, brands, coupons, branches, banners, pages, faqs, staff or roles. */
        saveIn: (list, item) => send("post", ["staff", "roles"].includes(list) ? `admin/${list}` : `admin/list/${list}`, { item }),
        removeFrom: (list, id) => send("del", `${["staff", "roles"].includes(list) ? "admin" : "admin/list"}/${list}/${path(id)}`),
        /** Saves the order of the ids shown together. */
        sortIn: (list, ids) => send("post", `admin/sort/${list}`, { ids }),
        /** Saves one part of the website: settings, home, seo, texts, menus, images, about, credits or swatches. */
        saveSetting: (key, value) => send("post", `admin/setting/${key}`, { value }),
        saveGateway: (x) => send("post", "admin/gateway", x),
        /** Makes the picked photo web-sized and saves it in the photo library. Answers { src }. */
        uploadPhoto: async (file, max = 1600) => {
          let blob;
          try {
            blob = await readPhoto(file, max);
          } catch {
            return { error: "That file is not a photo we can read. Use JPG, PNG or WebP." };
          }
          return send("post", "admin/media", api.form(blob, file.name));
        },
        deletePhoto: (id) => send("del", `admin/media/${path(id)}`),
        patchCustomer: async (id, patch) => {
          const r = await send("post", `admin/customers/${path(id)}`, patch);
          if (!r.error && "active" in patch) set((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, active: patch.active } : c)) }));
          return r;
        },
      };
    },
    {
      name: "mypower",
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ lang, theme, adminTheme, adminSlim, weak, cart, coupon, compare, wishlist, recent, searches, consent, orderKeys, token }) => ({
        lang,
        theme,
        adminTheme,
        adminSlim,
        weak,
        cart,
        coupon,
        compare,
        wishlist,
        recent,
        searches,
        consent,
        orderKeys,
        token,
      }),
    },
  ),
);

whenSignedOut(() => {
  setToken(null);
  useStore.setState(signedOut);
});

// Two open tabs share the cart and the sign-in.
if (typeof window !== "undefined")
  window.addEventListener("storage", async (e) => {
    if (e.key !== "mypower" || !e.newValue) return;
    const before = useStore.getState().token;
    await useStore.persist.rehydrate();
    if (useStore.getState().token !== before) window.location.reload();
  });
