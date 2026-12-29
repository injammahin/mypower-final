import { cn } from "@/lib/utils";
import { useStore } from "@/store";

export const LogoMark = ({ className }) => (
  <svg viewBox="0 0 64 64" className={cn("size-11", className)} aria-hidden="true">
    <rect x="1.25" y="1.25" width="61.5" height="61.5" rx="13" fill="#0d1f36" stroke="#17b3c6" strokeWidth="2.5" />
    <path d="M20.5 20.5a18 18 0 1 0 23 0" fill="none" stroke="#17b3c6" strokeWidth="5.5" />
    <path d="M35.5 9 22.5 31h8.2l-3.4 16L41 26.5h-8.4z" fill="#fff" />
  </svg>
);

/** The logo from Admin > Photos, or the drawn one until someone uploads a file. */
export function Logo({ className, sub = true }) {
  const own = useStore((s) => s.images.logo);
  if (own) return <img src={own} alt="" className={cn("h-11 w-auto max-w-48 object-contain", className)} />;
  return (
  <span className={cn("flex items-center gap-2 sm:gap-2.5", className)}>
    <LogoMark />
    <span className="grid font-logo leading-none">
      <span className="text-[1.25rem] sm:text-[1.45rem] font-medium tracking-tight">
        My<span className="text-teal">Power</span>
      </span>
      {sub && (
        <span className="mt-1 text-[0.6rem] font-medium tracking-[0.27em] sm:tracking-[0.36em]" aria-hidden="true">
          TECHNOLOGY
        </span>
      )}
    </span>
  </span>
  );
}
