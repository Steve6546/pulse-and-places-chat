import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileAudio,
  FileText,
  FileVideo,
  Image as ImageIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { Attachment } from "@/lib/nexus-types";
import { copyToClipboard } from "@/lib/message-composer";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function formatBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function isImage(attachment: Attachment): boolean {
  return attachment.mime_type.startsWith("image/");
}

function FileIcon({ mime }: { mime: string }) {
  if (mime.startsWith("video/")) return <FileVideo className="size-5" />;
  if (mime.startsWith("audio/")) return <FileAudio className="size-5" />;
  if (mime.includes("zip") || mime.includes("archive")) return <FileArchive className="size-5" />;
  return <FileText className="size-5" />;
}

export async function downloadAttachment(attachment: Attachment): Promise<void> {
  if (!attachment.url) throw new Error("missing url");
  const response = await fetch(attachment.url);
  const blob = await response.blob();
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = attachment.file_name || "attachment";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
}

export async function copyImage(attachment: Attachment): Promise<void> {
  if (!attachment.url) throw new Error("missing url");
  const response = await fetch(attachment.url);
  const blob = await response.blob();
  const type = blob.type.startsWith("image/") ? blob.type : "image/png";
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    await copyToClipboard(attachment.url);
    return;
  }
  await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
}

export function AttachmentGallery({
  attachments,
  compact = false,
}: {
  attachments: Attachment[];
  compact?: boolean;
}) {
  const t = useT();
  const [lightbox, setLightbox] = useState<number | null>(null);
  const images = attachments.filter(isImage);
  const files = attachments.filter((attachment) => !isImage(attachment));

  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(null);
      if (event.key === "ArrowLeft" && images.length > 1) {
        setLightbox((current) =>
          current === null ? null : (current - 1 + images.length) % images.length,
        );
      }
      if (event.key === "ArrowRight" && images.length > 1) {
        setLightbox((current) => (current === null ? null : (current + 1) % images.length));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, images.length]);

  async function copyAll() {
    const urls = attachments.map((attachment) => attachment.url ?? "").filter(Boolean);
    if (!urls.length) return;
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const items = await Promise.all(
          attachments.map(async (attachment) => {
            if (!attachment.url || !isImage(attachment)) return null;
            const response = await fetch(attachment.url);
            const blob = await response.blob();
            return new ClipboardItem({ [blob.type || "image/png"]: blob });
          }),
        );
        const images = items.filter((item): item is ClipboardItem => item !== null);
        if (images.length === attachments.length) {
          await navigator.clipboard.write(images);
          toast.success(t("Copied"));
          return;
        }
      }
      await copyToClipboard(urls.join("\n"));
      toast.success(t("Copied"));
    } catch {
      try {
        await copyToClipboard(urls.join("\n"));
        toast.success(t("Copied"));
      } catch {
        toast.error(t("Could not copy"));
      }
    }
  }

  async function downloadAll() {
    for (const attachment of attachments) {
      try {
        await downloadAttachment(attachment);
      } catch {
        toast.error(`${t("Download")}: ${attachment.file_name}`);
      }
    }
  }

  return (
    <div className="mt-1.5 space-y-2">
      {attachments.length > 1 && (
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <button
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-accent hover:text-foreground"
            onClick={() => void copyAll()}
          >
            <Copy className="size-3" /> {t("Copy all")}
          </button>
          <button
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-accent hover:text-foreground"
            onClick={() => void downloadAll()}
          >
            <Download className="size-3" /> {t("Download all")}
          </button>
        </div>
      )}

      {images.length > 0 && (
        <div
          className={cn(
            "grid gap-1.5",
            images.length === 1
              ? "max-w-md grid-cols-1"
              : images.length === 2
                ? "max-w-lg grid-cols-2"
                : "max-w-xl grid-cols-2 sm:grid-cols-3",
          )}
        >
          {images.map((attachment, index) => (
            <div
              key={attachment.id}
              className={cn(
                "group/image relative overflow-hidden rounded-xl border border-border bg-panel",
                compact && "max-h-40",
              )}
            >
              <button
                type="button"
                className="block w-full"
                onClick={() => setLightbox(index)}
                aria-label={attachment.file_name}
              >
                {attachment.url ? (
                  <img
                    src={attachment.url}
                    alt={attachment.file_name}
                    loading="lazy"
                    className={cn(
                      "w-full object-cover transition-transform duration-200 group-hover/image:scale-[1.02]",
                      images.length === 1 ? "max-h-80" : "aspect-square",
                    )}
                  />
                ) : (
                  <span className="grid aspect-square place-items-center text-muted-foreground">
                    <ImageIcon className="size-6" />
                  </span>
                )}
              </button>
              <div className="absolute inset-x-1 bottom-1 flex justify-end gap-1 opacity-0 transition-opacity group-hover/image:opacity-100">
                <button
                  className="grid size-7 place-items-center rounded-lg bg-background/80 text-foreground backdrop-blur-sm hover:bg-background"
                  aria-label={t("Copy")}
                  onClick={() =>
                    void copyImage(attachment)
                      .then(() => toast.success(t("Copied")))
                      .catch(() => toast.error(t("Could not copy")))
                  }
                >
                  <Copy className="size-3.5" />
                </button>
                <button
                  className="grid size-7 place-items-center rounded-lg bg-background/80 text-foreground backdrop-blur-sm hover:bg-background"
                  aria-label={t("Download")}
                  onClick={() =>
                    void downloadAttachment(attachment).catch(() =>
                      toast.error(t("Something went wrong")),
                    )
                  }
                >
                  <Download className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {files.map((attachment) => (
        <div
          key={attachment.id}
          className="flex max-w-md items-center gap-3 rounded-xl border border-border bg-panel px-3 py-2"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-elevated text-muted-foreground">
            <FileIcon mime={attachment.mime_type} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{attachment.file_name}</p>
            <p className="text-[10px] text-muted-foreground">
              {formatBytes(attachment.size_bytes)}
            </p>
          </div>
          <a
            href={attachment.url ?? undefined}
            target="_blank"
            rel="noreferrer noopener"
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label={t("Open")}
          >
            <ExternalLink className="size-3.5" />
          </a>
          <button
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label={t("Download")}
            onClick={() =>
              void downloadAttachment(attachment).catch(() =>
                toast.error(t("Something went wrong")),
              )
            }
          >
            <Download className="size-3.5" />
          </button>
        </div>
      ))}

      {lightbox !== null && images[lightbox] && (
        <div
          className="fixed inset-0 z-[80] flex flex-col bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex items-center justify-between text-xs text-white/70">
            <span className="truncate">
              {images[lightbox].file_name} · {formatBytes(images[lightbox].size_bytes)}
            </span>
            <div className="flex items-center gap-1">
              <button
                className="grid size-8 place-items-center rounded-lg hover:bg-white/10"
                onClick={() =>
                  void copyImage(images[lightbox] as Attachment)
                    .then(() => toast.success(t("Copied")))
                    .catch(() => toast.error(t("Could not copy")))
                }
                aria-label={t("Copy")}
              >
                <Copy className="size-4" />
              </button>
              <button
                className="grid size-8 place-items-center rounded-lg hover:bg-white/10"
                onClick={() =>
                  void downloadAttachment(images[lightbox] as Attachment).catch(() =>
                    toast.error(t("Something went wrong")),
                  )
                }
                aria-label={t("Download")}
              >
                <Download className="size-4" />
              </button>
              <a
                href={images[lightbox].url ?? undefined}
                target="_blank"
                rel="noreferrer noopener"
                className="grid size-8 place-items-center rounded-lg hover:bg-white/10"
                aria-label={t("Open in new tab")}
              >
                <ExternalLink className="size-4" />
              </a>
              <button
                className="grid size-8 place-items-center rounded-lg hover:bg-white/10"
                onClick={() => setLightbox(null)}
                aria-label={t("Close")}
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {images.length > 1 && (
              <button
                className="absolute start-0 z-10 grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
                onClick={() =>
                  setLightbox((current) =>
                    current === null ? null : (current - 1 + images.length) % images.length,
                  )
                }
                aria-label={t("Previous")}
              >
                <ChevronLeft className="size-5" />
              </button>
            )}
            <img
              src={images[lightbox].url ?? undefined}
              alt={images[lightbox].file_name}
              className="max-h-full max-w-full rounded-lg object-contain"
            />
            {images.length > 1 && (
              <button
                className="absolute end-0 z-10 grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
                onClick={() =>
                  setLightbox((current) =>
                    current === null ? null : (current + 1) % images.length,
                  )
                }
                aria-label={t("Next")}
              >
                <ChevronRight className="size-5" />
              </button>
            )}
          </div>
          <p className="text-center text-xs text-white/50">
            {(lightbox + 1).toLocaleString()} / {images.length.toLocaleString()}
          </p>
        </div>
      )}
    </div>
  );
}
