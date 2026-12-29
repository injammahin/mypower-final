import { cn } from "@/lib/utils";
import { categoryCut, categoryScene } from "@/store/catalog";
import { ProductArt } from "./ProductArt";

/** Fills its (relative) parent: a dark photo when the category has one, otherwise its product in studio light. */
export function CategoryPicture({ category, className, artClassName, sizes }) {
  const scene = categoryScene(category);
  if (scene)
    return (
      <img src={scene.src} srcSet={scene.srcSet} sizes={sizes} alt="" loading="lazy" decoding="async" className={cn("absolute inset-0 size-full object-cover", className)} />
    );
  return (
    <span className="stage absolute inset-0 block">
      <ProductArt art={categoryCut(category)} sizes={sizes} className={cn("absolute inset-0 [filter:none]", className, artClassName)} />
    </span>
  );
}
