import * as T from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export const Tabs = T.Root;
export const TabsList = ({ className, ...props }) => (
  <T.List className={cn("flex gap-6 overflow-x-auto border-b [scrollbar-width:none]", className)} {...props} />
);
export const TabsTrigger = ({ className, ...props }) => (
  <T.Trigger
    className={cn(
      "-mb-px shrink-0 border-b-2 border-transparent pb-3 pt-2 font-medium text-muted-foreground hover:text-foreground focus-visible:outline-offset-[-3px] data-[state=active]:border-primary data-[state=active]:text-foreground",
      className,
    )}
    {...props}
  />
);
export const TabsContent = ({ className, ...props }) => <T.Content className={cn("pt-6", className)} {...props} />;
