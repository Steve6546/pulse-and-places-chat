import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bookmark, Copy, FileText, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Markdown } from "@/components/nexus/markdown";
import { LibraryTabs } from "@/components/layout/library-tabs";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { savedQuery } from "@/hooks/use-chat";
import { deleteSavedMessage, getMessageText, updateSavedNote } from "@/lib/chat-api";
import { copyToClipboard, downloadTextFile, MAX_CLIPBOARD_CHARS } from "@/lib/message-composer";
import type { SavedMessage } from "@/lib/nexus-types";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/app/saved")({
  component: SavedPage,
});

function SavedPage() {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: saved = [] } = useQuery(savedQuery());
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<SavedMessage | null>(null);
  const [fullText, setFullText] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return saved;
    return saved.filter(
      (row) => row.content.toLowerCase().includes(q) || row.note.toLowerCase().includes(q),
    );
  }, [saved, query]);

  const remove = useMutation({
    mutationFn: deleteSavedMessage,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["saved"] });
      setOpen(null);
      toast.success(t("Deleted"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const saveNote = useMutation({
    mutationFn: () => updateSavedNote(open?.id ?? "", note),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["saved"] });
      toast.success(t("Save"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  async function openSaved(row: SavedMessage) {
    setOpen(row);
    setNote(row.note);
    setFullText(null);
    try {
      const text = await getMessageText(row.source_id, row.source_type === "direct");
      setFullText(text);
    } catch {
      setFullText(row.content);
    }
  }

  return (
    <div className="nexus-scroll h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl p-4 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{t("Saved messages")}</h1>
            <p className="text-xs text-muted-foreground">
              {saved.length} {t("Saved")} · {t("Pinned and saved messages are always protected")}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-3.5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search messages")}
              className="h-9 bg-card ps-8 text-xs"
            />
          </div>
        </div>

        <LibraryTabs active="saved" />

        {filtered.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-border p-12 text-center">
            <Bookmark className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="text-sm font-medium">{t("No saved messages")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Save important messages to find them here.")}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {filtered.map((row) => (
              <button
                key={row.id}
                className="w-full rounded-xl border border-border bg-card p-3 text-start transition-colors hover:border-foreground/25"
                onClick={() => void openSaved(row)}
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-elevated px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                    {row.source_type === "direct" ? t("Direct messages") : t("Channels")}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {formatMessageTime(row.created_at)}
                  </span>
                  {row.attachment_count > 0 && (
                    <span className="text-[10px] text-muted-foreground">
                      {row.attachment_count} {t("Attachments")}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-xs leading-5">
                  {row.content}
                </p>
                {row.note && (
                  <p className="mt-1.5 rounded-md bg-panel px-2 py-1 text-[10px] text-muted-foreground">
                    {row.note}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(open)} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className="flex h-[85dvh] flex-col sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t("Saved messages")}</DialogTitle>
            <DialogDescription>
              {open ? formatMessageTime(open.created_at) : ""} ·{" "}
              {open?.source_type === "direct" ? t("Direct messages") : t("Channels")}
            </DialogDescription>
          </DialogHeader>
          <div className="nexus-scroll min-h-0 flex-1 overflow-y-auto rounded-xl border border-border bg-panel p-4">
            <Markdown text={fullText ?? open?.content ?? ""} />
          </div>
          <div className="grid gap-2">
            <Input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t("Note")}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  const text = fullText ?? open?.content ?? "";
                  if (text.length > MAX_CLIPBOARD_CHARS) {
                    downloadTextFile(text, `nexus-saved-${open?.id ?? "message"}.txt`);
                    toast.success(t("Large text downloaded as a file"));
                    return;
                  }
                  void copyToClipboard(text).then(() => toast.success(t("Copied")));
                }}
              >
                <Copy className="size-4" /> {t("Copy text")}
              </Button>
              <Button variant="outline" onClick={() => saveNote.mutate()}>
                {t("Save")}
              </Button>
              <Button variant="destructive" onClick={() => open && remove.mutate(open.id)}>
                <Trash2 className="size-4" /> {t("Delete")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
