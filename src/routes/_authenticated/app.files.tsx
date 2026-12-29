import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileAudio,
  FileText,
  FileVideo,
  Files as FilesIcon,
  Image as ImageIcon,
  Search,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { copyImage, downloadAttachment, formatBytes } from "@/components/chat/attachments";
import { LibraryTabs } from "@/components/layout/library-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { filesQuery } from "@/hooks/use-chat";
import { copyToClipboard } from "@/lib/message-composer";
import type { FileItem } from "@/lib/nexus-types";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/files")({
  component: FilesPage,
});

function iconFor(mime: string) {
  if (mime.startsWith("video/")) return FileVideo;
  if (mime.startsWith("audio/")) return FileAudio;
  if (mime.includes("zip") || mime.includes("archive")) return FileArchive;
  return FileText;
}

function FilesPage() {
  const t = useT();
  const { data: files = [] } = useQuery(filesQuery());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "images" | "documents">("all");
  const [selected, setSelected] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((file) => {
      if (filter === "images" && !file.mime_type.startsWith("image/")) return false;
      if (filter === "documents" && file.mime_type.startsWith("image/")) return false;
      if (!q) return true;
      return file.file_name.toLowerCase().includes(q) || file.mime_type.includes(q);
    });
  }, [files, query, filter]);

  const storage = files.reduce((sum, file) => sum + file.size_bytes, 0);
  const selectedFiles = files.filter((file) => selected.includes(file.id));

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  async function downloadMany(list: FileItem[]) {
    for (const file of list) {
      try {
        await downloadAttachment(file);
      } catch {
        toast.error(`${t("Download")}: ${file.file_name}`);
      }
    }
  }

  return (
    <div className="nexus-scroll h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl p-4 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{t("Files")}</h1>
            <p className="text-xs text-muted-foreground">
              {files.length} {t("Attachments")} · {(storage / 1024 / 1024).toFixed(1)} MB
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-3.5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search")}
              className="h-9 bg-card ps-8 text-xs"
            />
          </div>
        </div>

        <LibraryTabs active="files" />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border p-0.5">
            {(["all", "images", "documents"] as const).map((value) => (
              <button
                key={value}
                onClick={() => setFilter(value)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] transition-colors",
                  filter === value
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {value === "all"
                  ? t("All files")
                  : value === "images"
                    ? t("Images")
                    : t("Documents")}
              </button>
            ))}
          </div>
          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">
                {t("Selected {n}", { n: selected.length })}
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-8"
                onClick={() =>
                  void copyToClipboard(selectedFiles.map((file) => file.url ?? "").join("\n")).then(
                    () => toast.success(t("Copied")),
                  )
                }
              >
                <Copy className="size-3.5" /> {t("Copy all")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8"
                onClick={() => void downloadMany(selectedFiles)}
              >
                <Download className="size-3.5" /> {t("Download all")}
              </Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => setSelected([])}>
                <X className="size-3.5" /> {t("Clear selection")}
              </Button>
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border p-12 text-center">
            <FilesIcon className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="text-sm font-medium">{t("No files yet")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Images and files shared in chats appear here.")}
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((file) => {
              const isImage = file.mime_type.startsWith("image/");
              const Icon = iconFor(file.mime_type);
              const active = selected.includes(file.id);
              return (
                <div
                  key={file.id}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border bg-card transition-colors",
                    active ? "border-foreground/60" : "border-border hover:border-foreground/25",
                  )}
                >
                  <button
                    className="block w-full"
                    onClick={() => toggle(file.id)}
                    aria-label={t("Select")}
                  >
                    {isImage ? (
                      <img
                        src={file.url ?? undefined}
                        alt={file.file_name}
                        loading="lazy"
                        className="h-32 w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-32 w-full place-items-center bg-panel">
                        <Icon className="size-7 text-muted-foreground" />
                      </div>
                    )}
                  </button>
                  <span
                    className={cn(
                      "absolute end-2 top-2 grid size-5 place-items-center rounded-full border",
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-background/80 text-transparent",
                    )}
                  >
                    <Check className="size-3" />
                  </span>
                  <div className="p-2.5">
                    <p className="truncate text-xs font-medium">{file.file_name}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {formatBytes(file.size_bytes)} · {formatMessageTime(file.created_at)}
                    </p>
                    <div className="mt-2 flex items-center gap-1">
                      <button
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={t("Download")}
                        onClick={() =>
                          void downloadAttachment(file).catch(() =>
                            toast.error(t("Something went wrong")),
                          )
                        }
                      >
                        <Download className="size-3.5" />
                      </button>
                      <button
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={t("Copy")}
                        onClick={() =>
                          void (isImage ? copyImage(file) : copyToClipboard(file.url ?? ""))
                            .then(() => toast.success(t("Copied")))
                            .catch(() => toast.error(t("Could not copy")))
                        }
                      >
                        <Copy className="size-3.5" />
                      </button>
                      <a
                        href={file.url ?? undefined}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={t("Open")}
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                      {file.room_name && (
                        <span className="ms-auto truncate text-[9px] text-muted-foreground">
                          {file.room_name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
