import { Link } from "react-router-dom";
import { ProductArt } from "@/components/site/ProductArt";
import { Button } from "@/components/ui/button";
import { useSeo, useT } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useT();
  useSeo("404");
  return (
    <div className="wrap grid justify-items-center gap-4 py-24 text-center">
      <div className="tile size-52">
        <ProductArt art={{ type: "cable" }} />
      </div>
      <h1 className="h-section">{t("This page is unplugged", "এই পেজটি সংযুক্ত নেই")}</h1>
      <p className="text-muted-foreground">
        {t("The link may be old, or the product was removed.", "লিংকটি পুরোনো হতে পারে, অথবা পণ্যটি সরানো হয়েছে।")}
      </p>
      <div className="flex gap-3">
        <Button asChild>
          <Link to="/shop">{t("Shop all", "সব পণ্য")}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/">{t("Home", "হোম")}</Link>
        </Button>
      </div>
    </div>
  );
}
