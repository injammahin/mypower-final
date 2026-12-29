import { StrictMode, Suspense, lazy, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter as Router, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { Toaster } from "sonner";
import "./index.css";
import { Layout } from "@/components/site/Layout";
import { Account, Login, Wishlist } from "@/pages/Account";
import Cart from "@/pages/Cart";
import Checkout from "@/pages/Checkout";
import Compare from "@/pages/Compare";
import Home from "@/pages/Home";
import { About, Branches, Brands, Contact, Credits, Faq, Policy } from "@/pages/Info";
import NotFound from "@/pages/NotFound";
import { OrderConfirmation, Track } from "@/pages/Order";
import ProductPage from "@/pages/Product";
import { Emi, Support } from "@/pages/Services";
import Shop from "@/pages/Shop";
import { Button } from "@/components/ui/button";
import { captureCampaign } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/site/Logo";
import { useStore } from "@/store";

const Admin = lazy(() => import("@/admin/Admin"));

function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, type]);
  return null;
}

/** The shop and the admin panel each remember their own light or dark setting. The admin panel is in English only. */
function Look() {
  const { lang, theme: shopTheme, adminTheme, images, settings } = useStore();
  const admin = useLocation().pathname.startsWith("/admin");
  const theme = admin ? adminTheme : shopTheme;
  useEffect(() => {
    document.documentElement.lang = admin ? "en" : lang;
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.classList.toggle("admin", admin); // rounder corners, see index.css
  }, [lang, theme, admin]);
  useEffect(() => {
    if (images.favicon) document.querySelectorAll('link[rel~="icon"]').forEach((l) => l.setAttribute("href", images.favicon));
    if (!settings?.searchConsole) return;
    const meta = Object.assign(document.createElement("meta"), { name: "google-site-verification", content: settings.searchConsole });
    document.head.append(meta);
    return () => meta.remove();
  }, [images.favicon, settings?.searchConsole]);
  return (
    <Toaster
      position="top-center"
      richColors
      theme={theme}
      toastOptions={{ style: { fontFamily: "inherit", fontSize: "0.9rem", borderRadius: admin ? "12px" : "1px" } }}
    />
  );
}

/** Shown for a moment while the website is fetched, and when the server cannot be reached. */
function Splash() {
  const { failed, load, lang } = useStore();
  const [busy, setBusy] = useState(false);
  const bn = lang === "bn";
  return (
    <div className="grid min-h-dvh place-content-center justify-items-center gap-5 p-6 text-center">
      <LogoMark className={cn("size-14", !failed && "animate-pulse")} />
      {failed && (
        <>
          <p role="alert">{bn ? "সার্ভারে সংযোগ হচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।" : "We cannot reach the server. Check your internet and try again."}</p>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await load();
              setBusy(false);
            }}
          >
            {bn ? "আবার চেষ্টা করুন" : "Try again"}
          </Button>
        </>
      )}
    </div>
  );
}

function App() {
  const ready = useStore((s) => s.ready);
  if (!ready)
    return (
      <Router>
        <Splash />
        <Look />
      </Router>
    );
  return (
    <Router>
      <ScrollToTop />
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={null}>
              <Admin />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop key="shop" />} />
          <Route path="offers" element={<Shop key="offers" offers />} />
          <Route path="category/:slug" element={<Shop key="category" />} />
          <Route path="product/:slug" element={<ProductPage />} />
          <Route path="brands" element={<Brands />} />
          <Route path="brand/:slug" element={<Shop key="brand" brandPage />} />
          <Route path="compare" element={<Compare />} />
          <Route path="cart" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/:no" element={<OrderConfirmation />} />
          <Route path="track" element={<Track />} />
          <Route path="emi" element={<Emi />} />
          <Route path="support" element={<Support />} />
          <Route path="branches" element={<Branches />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="credits" element={<Credits />} />
          <Route path="faq" element={<Faq />} />
          <Route path="policy/:slug" element={<Policy />} />
          <Route path="login" element={<Login />} />
          <Route path="account" element={<Account />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <Look />
    </Router>
  );
}

captureCampaign();
useStore.getState().load();
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
