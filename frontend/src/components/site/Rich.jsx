import { cn } from "@/lib/utils";

const isHtml = (s) => /<(p|h\d|ul|ol|blockquote|img|br|hr|a|strong)\b/i.test(s);

/** Shows text written in the admin editor. The server cleans the HTML before it saves it. Older plain text keeps its line breaks. */
export function Rich({ children, className, as: Tag = "div" }) {
  const text = children ?? "";
  if (!text) return null;
  return isHtml(text) ? <Tag className={cn("rich", className)} dangerouslySetInnerHTML={{ __html: text }} /> : <Tag className={cn("whitespace-pre-line", className)}>{text}</Tag>;
}
