import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { BoldIcon, Heading2Icon, Heading3Icon, ImageIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, QuoteIcon, Redo2Icon, RemoveFormattingIcon, UnderlineIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import { PhotoPicker } from "./Photos";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";

/** Older texts have no formatting. Each line becomes a paragraph. */
const toHtml = (s = "") =>
  /<(p|h\d|ul|ol|blockquote|img|br|hr|a|strong)\b/i.test(s)
    ? s
    : s
        .split(/\n+/)
        .filter(Boolean)
        .map((x) => `<p>${x.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`)
        .join("");

function LinkForm({ editor, onClose }) {
  const [url, setUrl] = useState(editor.getAttributes("link").href ?? "");
  const [error, setError] = useState("");
  const save = () => {
    const href = url.trim();
    if (!/^(\/|https?:\/\/|mailto:|tel:)/.test(href)) return setError("Start with / for a page of this website, or https://");
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    onClose();
  };
  return (
    <div className="grid gap-4">
      <Field label="Where should the link go?" hint="For example /offers or https://facebook.com/mypower" error={error}>
        <Input
          autoFocus
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            save();
          }}
        />
      </Field>
      <div className="flex gap-2">
        <Button onClick={save}>Add link</Button>
        <Button
          variant="ghost"
          onClick={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            onClose();
          }}
        >
          Remove link
        </Button>
      </div>
    </div>
  );
}

function Toolbar({ editor }) {
  const [ask, setAsk] = useState(null); // "link" or "photo"
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      ul: e.isActive("bulletList"),
      ol: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      undo: e.can().undo(),
      redo: e.can().redo(),
      empty: e.state.selection.empty,
    }),
  });
  const run = (fn) => () => fn(editor.chain().focus()).run();
  const tools = [
    ["Bold", BoldIcon, on.bold, run((c) => c.toggleBold())],
    ["Italic", ItalicIcon, on.italic, run((c) => c.toggleItalic())],
    ["Underline", UnderlineIcon, on.underline, run((c) => c.toggleUnderline())],
    null,
    ["Big heading", Heading2Icon, on.h2, run((c) => c.toggleHeading({ level: 2 }))],
    ["Small heading", Heading3Icon, on.h3, run((c) => c.toggleHeading({ level: 3 }))],
    null,
    ["Bullet list", ListIcon, on.ul, run((c) => c.toggleBulletList())],
    ["Numbered list", ListOrderedIcon, on.ol, run((c) => c.toggleOrderedList())],
    ["Quote", QuoteIcon, on.quote, run((c) => c.toggleBlockquote())],
    null,
    ["Link: select some words first", LinkIcon, on.link, () => setAsk("link"), on.empty && !on.link],
    ["Add a photo", ImageIcon, false, () => setAsk("photo")],
    ["Remove formatting", RemoveFormattingIcon, false, run((c) => c.unsetAllMarks().clearNodes())],
    null,
    ["Undo", Undo2Icon, false, run((c) => c.undo()), !on.undo],
    ["Redo", Redo2Icon, false, run((c) => c.redo()), !on.redo],
  ];
  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b bg-muted/60 p-1.5">
      {tools.map((x, i) =>
        x ? (
          <button
            key={x[0]}
            type="button"
            title={x[0]}
            aria-label={x[0]}
            aria-pressed={x[2]}
            disabled={x[4]}
            onClick={x[3]}
            className={cn("grid size-9 place-items-center rounded-md hover:bg-card disabled:opacity-35", x[2] ? "bg-card text-teal shadow-sm" : "text-muted-foreground")}
          >
            <Icon icon={x[1]} />
          </button>
        ) : (
          <span key={i} className="mx-1 h-5 w-px bg-border" />
        ),
      )}
      <Dialog open={ask === "link"} onOpenChange={() => setAsk(null)}>
        <DialogContent title="Link">
          <LinkForm editor={editor} onClose={() => setAsk(null)} />
        </DialogContent>
      </Dialog>
      <PhotoPicker open={ask === "photo"} onClose={() => setAsk(null)} onPick={(src) => editor.chain().focus().setImage({ src, alt: "" }).run()} />
    </div>
  );
}

/** A text box with formatting, like a small Word. `value` and `onChange` are HTML. */
export function Editor({ value, onChange, placeholder = "Write here…", label }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false } }), Image, Placeholder.configure({ placeholder })],
    content: toHtml(value),
    editorProps: { attributes: { class: "rich", "aria-label": label, role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });
  if (!editor) return null;
  return (
    <div className="overflow-hidden rounded-lg border border-input bg-card focus-within:border-ring">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}

/** The same text in English and Bangla, one tab each. `value` is { en, bn }. */
export function RichField({ label, hint, value, onChange, className }) {
  const [lang, setLang] = useState("en");
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        <span className="flex rounded-lg border bg-muted p-0.5 text-xs" role="group" aria-label={`Language of ${label}`}>
          {[
            ["en", "English"],
            ["bn", "বাংলা"],
          ].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={lang === k} onClick={() => setLang(k)} className={cn("rounded-md px-3 py-1", lang === k ? "bg-card font-medium text-teal shadow-sm" : "text-muted-foreground")}>
              {l}
            </button>
          ))}
        </span>
      </div>
      <Editor
        key={lang}
        label={`${label} (${lang === "en" ? "English" : "Bangla"})`}
        value={value?.[lang]}
        placeholder={lang === "en" ? "Write in English…" : "বাংলায় লিখুন…"}
        onChange={(html) => onChange({ en: "", bn: "", ...value, [lang]: html })}
      />
      <p className="text-sm text-muted-foreground">{hint ?? "Leave Bangla empty to show the English text."}</p>
    </div>
  );
}
