import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ProductArt } from "./ProductArt";

export function Crumbs({ items }) {
  const { t } = useT();
  const { pathname } = useLocation();
  const list = [[t("Home", "হোম"), "/"], ...items.filter(Boolean)];
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: list.map(([name, to], i) => ({ "@type": "ListItem", position: i + 1, name, item: window.location.origin + (to ?? pathname) })),
  };
  return (
    <Breadcrumb aria-label={t("Breadcrumb", "পথ")}>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link to="/">{t("Home", "হোম")}</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        {items.filter(Boolean).map(([label, to]) => (
          <Fragment key={label}>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {to ? (
                <BreadcrumbLink asChild>
                  <Link to={to}>{label}</Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    </Breadcrumb>
  );
}

/**
 * The dark band at the top of a page. `scene` puts a photo on the right that fades into the band.
 * `art` puts a product there, standing in the light.
 */
export function PageHead({ title, intro, crumbs, art, scene, children }) {
  const wide = art?.type === "battery";
  const picture = art || scene;
  return (
    <div className={cn("dark no-print relative overflow-hidden text-foreground", art && !scene ? "stage-side" : "bg-[#0a1621]")}>
      {scene && (
        <div className="relative h-72 sm:absolute sm:inset-y-0 sm:right-0 sm:h-auto sm:w-[58%]" aria-hidden="true">
          <img
            src={scene.src}
            srcSet={scene.srcSet}
            sizes="(min-width: 640px) 58vw, 100vw"
            alt=""
            fetchPriority="high"
            className="size-full object-cover object-[50%_42%] duration-1000 animate-in fade-in-0"
          />
          <div className="absolute inset-0 bg-[linear-gradient(0deg,#0a1621_2%,transparent_60%)] sm:bg-[linear-gradient(90deg,#0a1621_0%,rgb(10_22_33/0.55)_34%,transparent_75%)]" />
        </div>
      )}
      <div className={cn("wrap relative", art && !scene && "grid items-center gap-x-10 sm:grid-cols-2")}>
        <div className={cn("py-10 lg:py-16", scene && "-mt-14 sm:mt-0 sm:w-1/2", art && !scene && "pb-2 sm:pb-10 lg:pb-16")}>
          {crumbs ?? <Crumbs items={[[title]]} />}
          <h1
            className={cn(
              "mt-5 font-normal leading-[1.08] tracking-[-0.03em] [:lang(bn)_&]:leading-[1.3] [:lang(bn)_&]:tracking-normal",
              picture ? "text-[clamp(2.25rem,1.6rem+2.4vw,3.75rem)]" : "text-[clamp(2rem,1.5rem+1.8vw,3rem)]",
            )}
          >
            {title}
          </h1>
          {intro && <p className="mt-3 max-w-[52ch] text-[#b4c3cf] lg:text-lg">{intro}</p>}
          {children}
        </div>
        {art && !scene && (
          <div className="relative h-44 sm:h-full sm:min-h-64 lg:min-h-88" aria-hidden="true">
            <ProductArt
              key={art.img ?? art.photo}
              art={art}
              loading="eager"
              sizes="(min-width: 640px) 40vw, 92vw"
              className={cn("absolute inset-0 duration-700 animate-in fade-in-0", wide ? "p-0 pb-6 sm:p-2" : "p-0 py-5 sm:py-8", art.photo && "object-contain")}
            />
          </div>
        )}
      </div>
    </div>
  );
}
