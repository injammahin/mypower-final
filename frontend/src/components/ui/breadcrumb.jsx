import { Slot } from "@radix-ui/react-slot";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const Breadcrumb = (props) => <nav data-slot="breadcrumb" {...props} />;
export const BreadcrumbList = ({ className, ...props }) => (
  <ol className={cn("flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground", className)} {...props} />
);
export const BreadcrumbItem = ({ className, ...props }) => (
  <li className={cn("inline-flex items-center gap-1.5", className)} {...props} />
);
export const BreadcrumbLink = ({ asChild, className, ...props }) => {
  const Comp = asChild ? Slot : "a";
  return <Comp className={cn("transition-colors hover:text-foreground", className)} {...props} />;
};
export const BreadcrumbPage = ({ className, ...props }) => (
  <span aria-current="page" className={cn("text-foreground", className)} {...props} />
);
export const BreadcrumbSeparator = () => (
  <li role="presentation" aria-hidden="true">
    <ChevronRightIcon className="size-3.5" />
  </li>
);
