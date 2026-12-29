import { cn } from "@/lib/utils";

const part = (slot, base, Tag = "div") => {
  const Part = ({ className, ...props }) => <Tag data-slot={slot} className={cn(base, className)} {...props} />;
  Part.displayName = slot;
  return Part;
};

export const Card = part("card", "rounded-xl border bg-card text-card-foreground");
export const CardHeader = part("card-header", "grid gap-1.5 p-6");
export const CardTitle = part("card-title", "text-lg font-medium leading-snug", "h3");
export const CardDescription = part("card-description", "text-sm text-muted-foreground", "p");
export const CardContent = part("card-content", "p-6 pt-0");
export const CardFooter = part("card-footer", "flex items-center p-6 pt-0");
