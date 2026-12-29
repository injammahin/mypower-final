import { cn } from "@/lib/utils";

const tones = {
  default: "bg-muted text-foreground",
  info: "bg-primary/12 text-primary",
  good: "bg-success/12 text-success",
  bad: "bg-destructive/12 text-destructive",
  pending: "border border-input bg-background text-foreground",
};
export const Badge = ({ tone = "default", className, ...props }) => (
  <span
    className={cn(
      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium",
      tones[tone],
      className,
    )}
    {...props}
  />
);

export const Table = ({ className, ...props }) => (
  <div className="relative w-full overflow-x-auto">
    <table className={cn("w-full border-collapse text-left", className)} {...props} />
  </div>
);
export const Th = ({ className, ...props }) => (
  <th className={cn("whitespace-nowrap border-b px-4 py-3 text-sm font-medium text-muted-foreground", className)} {...props} />
);
export const Td = ({ className, ...props }) => <td className={cn("border-b px-4 py-3 align-middle", className)} {...props} />;
