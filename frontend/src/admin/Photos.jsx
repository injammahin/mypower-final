import { CheckIcon, ImageIcon, ImagePlusIcon, Loader2Icon, Trash2Icon, UploadCloudIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Ask, Empty, Page, Panel, Search, act, useCan } from "./shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { easyBike, scenes } from "@/data/photos";
import { cn, formatDate } from "@/lib/utils";
import { useStore } from "@/store";

/** Click it, or drop photos on it. */
export function DropZone({ onDone, max, many, className }) {
  const uploadPhoto = useStore((s) => s.uploadPhoto);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef(null);
  const take = async (files) => {
    const list = [...files].slice(0, many ? 20 : 1);
    if (!list.length || busy) return;
    setBusy(true);
    for (const f of list) {
      const r = await uploadPhoto(f, max);
      if (r.error) toast.error(`${f.name}: ${r.error}`);
      else onDone?.(r.src);
    }
    setBusy(false);
  };
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => input.current.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
      className={cn("grid w-full place-items-center gap-1.5 rounded-xl border-2 border-dashed border-input p-6 text-center transition-colors hover:border-teal hover:bg-accent", over && "border-teal bg-accent", className)}
    >
      <Icon icon={busy ? Loader2Icon : UploadCloudIcon} className={cn("text-2xl text-teal", busy && "animate-spin")} />
      <span className="font-medium">{busy ? "Uploading…" : many ? "Click to choose photos, or drop them here" : "Click to choose a photo, or drop it here"}</span>
      <span className="text-sm text-muted-foreground">JPG, PNG or WebP. Big photos are made smaller for you.</span>
      <input ref={input} type="file" multiple={many} accept="image/png,image/jpeg,image/webp" className="hidden" onClick={(e) => e.stopPropagation()} onChange={(e) => take(e.target.files).then(() => input.current && (input.current.value = ""))} />
    </button>
  );
}

/** Upload a new photo, or use one that is already in the library. */
export function PhotoPicker({ open, onClose, onPick, max }) {
  const media = useStore((s) => s.media);
  const pick = (src) => {
    onPick(src);
    onClose();
  };
  return (
    <Dialog open={!!open} onOpenChange={(v) => v || onClose()}>
      <DialogContent title="Choose a photo" className="z-[72] max-w-3xl">
        <DropZone onDone={pick} max={max} />
        {media.length > 0 && (
          <>
            <p className="text-sm font-medium">Or use one you uploaded before</p>
            <ul className="grid max-h-80 grid-cols-3 gap-2.5 overflow-y-auto p-1 sm:grid-cols-5">
              {media.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => pick(m.src)} aria-label={`Use ${m.name}`} title={m.name} className="block aspect-square w-full overflow-hidden rounded-lg border bg-muted hover:border-teal hover:ring-2 hover:ring-teal/40">
                    <img src={m.src} alt="" loading="lazy" className="size-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** One photo of a record: see it, change it, remove it. */
export function PhotoInput({ label = "Photo", hint, value, fallback, onChange, max = 1600, className }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-4 rounded-xl border bg-muted/50 p-3">
        <button type="button" onClick={() => setOpen(true)} aria-label={`${label}: choose a photo`} className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg border bg-card text-muted-foreground hover:border-teal">
          {value || fallback ? <img src={value || fallback} alt="" className={cn("size-full object-contain", !value && "opacity-60")} /> : <Icon icon={ImageIcon} className="text-2xl" />}
        </button>
        <div className="grid min-w-0 gap-1.5">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              <Icon icon={ImagePlusIcon} />
              {value ? "Change" : "Choose photo"}
            </Button>
            {value && (
              <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
                Remove
              </Button>
            )}
          </div>
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        </div>
      </div>
      <PhotoPicker open={open} onClose={() => setOpen(false)} onPick={onChange} max={max} />
    </div>
  );
}

const spots = [
  ["logo", "Logo", "Shown at the top and bottom of every page. A PNG or WebP with a clear background, light enough for a dark bar."],
  ["favicon", "Browser tab icon", "A small square picture."],
  ["share", "Share picture", "Shown when someone shares the website on Facebook or WhatsApp. 1200 × 630 is best."],
  ["about", "About page photo", "The wide photo at the top of the About page.", easyBike],
  ["banner", "Banner photo", "Used for home page banners without their own photo.", easyBike],
  ["offers", "Offers page photo", "The photo at the top of the Offers page.", scenes.audio],
  ["brands", "Brands page photo", "The photo at the top of the Brands page.", scenes.audio],
];

export default function Photos() {
  const { media, images, saveSetting, deletePhoto } = useStore();
  const allowed = useCan();
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState([]);
  const mayAdd = allowed("media.create");
  const list = media.filter((m) => `${m.name} ${m.who}`.toLowerCase().includes(q.toLowerCase()));
  const toggle = (id) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const remove = async () => {
    for (const id of chosen) if (!(await act(deletePhoto(id)))) break;
    setChosen([]);
  };
  return (
    <Page title="Photos" intro="The logo, the photos of the website, and everything your team uploaded.">
      {mayAdd && (
        <Panel title="Photos of the website" className="mb-5">
          <div className="grid gap-5 p-5 md:grid-cols-2 xl:grid-cols-3">
            {spots.map(([key, label, hint, built]) => (
              <PhotoInput key={key} label={label} hint={hint} fallback={built?.thumb ?? built?.src} value={images[key]} max={key === "favicon" ? 256 : key === "logo" ? 600 : 2400} onChange={(src) => act(saveSetting("images", { ...images, [key]: src ?? "" }), src ? `${label} changed` : `${label} is back to the original`)} />
            ))}
          </div>
        </Panel>
      )}
      <Panel
        title={`Photo library (${media.length})`}
        action={
          chosen.length > 0 && allowed("media.delete") ? (
            <Ask title={`Delete ${chosen.length} ${chosen.length === 1 ? "photo" : "photos"}?`} text="A photo that is still used on the website is kept." onYes={remove}>
              <Button size="sm" variant="destructive">
                <Icon icon={Trash2Icon} />
                Delete {chosen.length}
              </Button>
            </Ask>
          ) : null
        }
      >
        <div className="grid gap-5 p-5">
          {mayAdd && <DropZone many />}
          {media.length > 0 && <Search value={q} onChange={setQ} placeholder="Find a photo by name" />}
          {list.length ? (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">
              {list.map((m) => {
                const on = chosen.includes(m.id);
                return (
                  <li key={m.id} className="min-w-0">
                    <button type="button" aria-pressed={on} aria-label={`Select ${m.name}`} onClick={() => toggle(m.id)} className={cn("relative block aspect-square w-full overflow-hidden rounded-xl border bg-muted", on && "border-teal ring-2 ring-teal")}>
                      <img src={m.src} alt="" loading="lazy" className="size-full object-contain" />
                      {on && (
                        <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-teal text-primary-foreground">
                          <Icon icon={CheckIcon} className="text-xs" />
                        </span>
                      )}
                    </button>
                    <p className="mt-1.5 truncate text-sm">{m.name}</p>
                    <p className="text-xs text-muted-foreground">{[formatDate(m.at), m.who].join(", ")}</p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty icon={ImageIcon}>{media.length ? "No photo has that name." : "No photos uploaded yet."}</Empty>
          )}
        </div>
      </Panel>
    </Page>
  );
}
