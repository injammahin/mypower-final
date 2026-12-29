import * as M from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export const DropdownMenu = M.Root;
export const DropdownMenuTrigger = M.Trigger;
export const DropdownMenuContent = ({ className, ...props }) => (
  <M.Portal>
    <M.Content
      sideOffset={8}
      align="end"
      className={cn(
        "z-[65] min-w-52 rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=open]:fade-in-0",
        className,
      )}
      {...props}
    />
  </M.Portal>
);
export const DropdownMenuItem = ({ className, ...props }) => (
  <M.Item
    className={cn(
      "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 outline-none data-[highlighted]:bg-muted",
      className,
    )}
    {...props}
  />
);
/** An item without its own look, for menus with pictures. */
export const DropdownMenuPlainItem = (props) => <M.Item {...props} />;
