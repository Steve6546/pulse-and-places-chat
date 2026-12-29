import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Maximize2, Paperclip, SendHorizontal, Smile, Trash2, X, RotateCcw } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  deleteStoredMedia,
  editMessage,
  getMessageText,
  sendMessage,
  uploadAttachment,
  type PendingAttachment,
} from "@/lib/chat-api";
import { messageLimitError, messageMetrics } from "@/lib/message-composer";
import { formatBytes } from "@/components/chat/attachments";
import type { Message } from "@/lib/nexus-types";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const EMOJIS = [
  "😀",
  "😂",
  "😍",
  "🥰",
  "😎",
  "🤔",
  "😢",
  "😡",
  "👍",
  "👎",
  "❤️",
  "🔥",
  "🎉",
  "✨",
  "💯",
  "🙏",
  "👏",
  "💪",
  "🤝",
  "😊",
  "😉",
  "😘",
  "🥳",
  "😇",
  "✅",
  "⚡",
  "🚀",
  "🧠",
];

const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_FILE = 25 * 1024 * 1024;
const LOCAL_DRAFT_LIMIT = 100_000;
const draftCache = new Map<string, string>();

type Pending = {
  id: string;
  file: File;
  preview: string | null;
  progress: number;
  path: string | null;
  error: string | null;
  width: number | null;
  height: number | null;
};

function sendShortcut(): "enter" | "ctrl-enter" {
  if (typeof window === "undefined") return "enter";
  return window.localStorage.getItem("nexus.sendShortcut") === "ctrl-enter"
    ? "ctrl-enter"
    : "enter";
}

async function imageSize(file: File): Promise<{ width: number | null; height: number | null }> {
  if (!file.type.startsWith("image/")) return { width: null, height: null };
  try {
    const bitmap = await createImageBitmap(file);
    const size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return { width: null, height: null };
  }
}

export function Composer({
  roomId,
  direct,
  title,
  replyTo,
  editing,
  onCancelReply,
  onCancelEdit,
  onSent,
  onTyping,
}: {
  roomId: string;
  direct: boolean;
  title: string;
  replyTo: Message | null;
  editing: Message | null;
  onCancelReply: () => void;
  onCancelEdit: () => void;
  onSent: () => void;
  onTyping: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [bodyProgress, setBodyProgress] = useState<number | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const draftKey = `nexus.draft:${roomId}`;
  const sending = useRef(false);
  const typingAt = useRef(0);

  useEffect(() => {
    setPending((current) => {
      for (const item of current) {
        if (item.preview) URL.revokeObjectURL(item.preview);
      }
      return [];
    });
    setBodyProgress(null);
    if (!editing) {
      setText(draftCache.get(draftKey) ?? window.localStorage.getItem(draftKey) ?? "");
    }
    const timer = setTimeout(() => input.current?.focus(), 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  useEffect(() => {
    if (!editing) {
      setLoadingEdit(false);
      return;
    }
    setText(editing.content);
    input.current?.focus();
    if (!editing.long_body) {
      setLoadingEdit(false);
      return;
    }
    let active = true;
    setLoadingEdit(true);
    void getMessageText(editing.id, editing.direct)
      .then((full) => {
        if (active) setText(full);
      })
      .catch(() => {
        if (active) toast.error(t("Something went wrong"));
      })
      .finally(() => {
        if (active) setLoadingEdit(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  useEffect(() => {
    if (editing) return;
    draftCache.set(draftKey, text);
    const timer = setTimeout(() => {
      try {
        if (text && text.length <= LOCAL_DRAFT_LIMIT) window.localStorage.setItem(draftKey, text);
        else window.localStorage.removeItem(draftKey);
      } catch {
        // Quota errors must never discard the in-memory draft.
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [text, draftKey, editing]);

  useEffect(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = "auto";
    const height = Math.min(element.scrollHeight, 240);
    element.style.height = `${Math.max(44, height)}px`;
    element.style.overflowY = element.scrollHeight > 240 ? "auto" : "hidden";
  }, [text]);

  const metrics = useMemo(() => messageMetrics(text), [text]);
  const limitError = useMemo(
    () => (text.trim() ? messageLimitError(text, metrics) : null),
    [text, metrics],
  );
  const uploading = pending.some((item) => !item.path && !item.error);
  const ready = pending.every((item) => item.path);

  function updatePending(id: string, patch: Partial<Pending>) {
    setPending((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  async function startUpload(item: Pending) {
    try {
      const path = await uploadAttachment(item.file, (progress) =>
        updatePending(item.id, { progress }),
      );
      updatePending(item.id, { path, progress: 100, error: null });
    } catch {
      updatePending(item.id, { error: t("Upload failed") });
    }
  }

  async function addFiles(files: File[]) {
    if (!files.length) return;
    const accepted: Pending[] = [];
    for (const file of files) {
      const isImage = file.type.startsWith("image/");
      const limit = isImage ? MAX_IMAGE : MAX_FILE;
      if (file.size > limit) {
        toast.error(`${file.name}: ${formatBytes(limit)}`);
        continue;
      }
      const size = await imageSize(file);
      accepted.push({
        id: crypto.randomUUID(),
        file,
        preview: isImage ? URL.createObjectURL(file) : null,
        progress: 0,
        path: null,
        error: null,
        ...size,
      });
    }
    if (!accepted.length) return;
    setPending((current) => [...current, ...accepted]);
    for (const item of accepted) void startUpload(item);
  }

  function removePending(item: Pending) {
    if (item.path) void deleteStoredMedia(`attachments:${item.path}`);
    if (item.preview) URL.revokeObjectURL(item.preview);
    setPending((current) => current.filter((entry) => entry.id !== item.id));
  }

  function retryPending(item: Pending) {
    updatePending(item.id, { error: null, progress: 0 });
    void startUpload({ ...item, error: null });
  }

  const send = useMutation({
    mutationFn: async (draft: string) => {
      if (editing) {
        await editMessage(editing.id, draft, direct, {
          previousBodyPath: editing.long_body?.path ?? null,
          onBodyProgress: setBodyProgress,
        });
        return;
      }
      const attachments: PendingAttachment[] = pending.flatMap((item) =>
        item.path
          ? [
              {
                path: item.path,
                file_name: item.file.name,
                mime_type: item.file.type || "application/octet-stream",
                size_bytes: item.file.size,
                width: item.width,
                height: item.height,
              },
            ]
          : [],
      );
      await sendMessage({
        roomId,
        direct,
        content: draft.trim() ? draft : "📎",
        replyToId: replyTo?.id ?? null,
        attachments,
        onBodyProgress: setBodyProgress,
      });
    },
    onSuccess: async (_result, draft) => {
      sending.current = false;
      setBodyProgress(null);
      setText((current) => (current === draft ? "" : current));
      draftCache.delete(draftKey);
      window.localStorage.removeItem(draftKey);
      setPending((current) => {
        for (const item of current) if (item.preview) URL.revokeObjectURL(item.preview);
        return [];
      });
      onCancelReply();
      onCancelEdit();
      setEditorOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["messages", roomId, direct] });
      await queryClient.invalidateQueries({ queryKey: ["pinned", roomId, direct] });
      onSent();
    },
    onError: () => {
      sending.current = false;
      setBodyProgress(null);
      toast.error(t("Something went wrong"));
    },
  });

  function submit() {
    if (sending.current || loadingEdit) return;
    if (!text.trim() && !pending.length) return;
    if (limitError) {
      toast.error(limitError);
      return;
    }
    if (uploading) {
      toast.error(t("Uploading…"));
      return;
    }
    if (!ready) {
      toast.error(t("Upload failed"));
      return;
    }
    sending.current = true;
    send.mutate(text);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key !== "Enter") return;
    if (event.shiftKey) return;
    const mode = sendShortcut();
    if (mode === "enter" || event.ctrlKey || event.metaKey) {
      event.preventDefault();
      submit();
    }
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = [...event.clipboardData.files];
    if (files.length) {
      event.preventDefault();
      void addFiles(files);
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void addFiles([...event.dataTransfer.files]);
  }

  const canSend =
    (text.trim().length > 0 || pending.length > 0) && !uploading && !limitError && !loadingEdit;

  return (
    <div
      className={cn(
        "relative shrink-0 border-t border-border bg-background px-3 pb-2 pt-2 sm:px-5",
        dragging && "bg-accent/40",
      )}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-xl border-2 border-dashed border-foreground/30 bg-background/80 text-xs font-medium">
          {t("Drop files here")}
        </div>
      )}
      {replyTo && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-border bg-panel px-3 py-1.5 text-xs">
          <span className="shrink-0 text-muted-foreground">
            {t("Replying to")} {replyTo.author?.display_name || replyTo.author?.username}
          </span>
          <span className="min-w-0 flex-1 truncate text-muted-foreground">{replyTo.content}</span>
          <button
            className="rounded p-1 text-muted-foreground hover:text-foreground"
            onClick={onCancelReply}
            aria-label={t("Cancel reply")}
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
      {editing && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-border bg-panel px-3 py-1.5 text-xs">
          <span className="shrink-0 font-medium">{t("Edit message")}</span>
          <span className="min-w-0 flex-1 truncate text-muted-foreground">{editing.content}</span>
          <button
            className="rounded p-1 text-muted-foreground hover:text-foreground"
            onClick={onCancelEdit}
            aria-label={t("Discard")}
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {pending.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {pending.map((item) => (
            <div
              key={item.id}
              className="relative w-24 overflow-hidden rounded-lg border border-border bg-panel"
            >
              {item.preview ? (
                <img src={item.preview} alt="" className="h-16 w-full object-cover" />
              ) : (
                <div className="grid h-16 place-items-center px-1 text-center text-[10px] text-muted-foreground">
                  {item.file.name}
                </div>
              )}
              <div className="p-1">
                <p className="truncate text-[9px] text-muted-foreground">
                  {formatBytes(item.file.size)}
                </p>
                {item.error ? (
                  <button
                    className="flex items-center gap-0.5 text-[9px] text-destructive"
                    onClick={() => retryPending(item)}
                  >
                    <RotateCcw className="size-2.5" /> {t("Retry")}
                  </button>
                ) : item.path ? (
                  <p className="text-[9px] text-success">100%</p>
                ) : (
                  <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-foreground transition-all"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}
              </div>
              <button
                className="absolute end-0.5 top-0.5 grid size-4 place-items-center rounded-full bg-background/80 text-muted-foreground hover:text-foreground"
                onClick={() => removePending(item)}
                aria-label={t("Remove attachment")}
              >
                <X className="size-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-1.5 rounded-xl border border-border bg-panel px-1.5 py-1.5 focus-within:border-foreground/30">
        <input
          ref={fileInput}
          type="file"
          multiple
          className="hidden"
          onChange={(event) => {
            void addFiles([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
        <button
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => fileInput.current?.click()}
          aria-label={t("Attach files")}
        >
          <Paperclip className="size-4" />
        </button>
        <Popover>
          <PopoverTrigger asChild>
            <button
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label={t("Add reaction")}
            >
              <Smile className="size-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-2" align="start">
            <div className="grid grid-cols-7 gap-0.5">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  className="grid size-8 place-items-center rounded-md text-lg hover:bg-accent"
                  onClick={() => setText((current) => current + emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        <textarea
          ref={input}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            const now = Date.now();
            if (now - typingAt.current > 1400) {
              typingAt.current = now;
              onTyping();
            }
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          rows={1}
          placeholder={t("Message {name}…", { name: title })}
          aria-label={t("Send message")}
          dir="auto"
          disabled={loadingEdit}
          className="nexus-scroll min-h-11 flex-1 resize-none border-0 bg-transparent px-1 py-2.5 text-[13.5px] leading-6 text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
        />

        <button
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => setEditorOpen(true)}
          aria-label={t("Open full editor")}
        >
          <Maximize2 className="size-4" />
        </button>
        <Button
          size="icon"
          className="size-9 shrink-0 rounded-lg"
          disabled={!canSend || send.isPending}
          onClick={submit}
          aria-label={t("Send message")}
        >
          <SendHorizontal className="size-4 rtl:-scale-x-100" />
        </Button>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 px-1 text-[10px] text-muted-foreground">
        <span>
          {metrics.characters > 0
            ? `${metrics.words.toLocaleString()} ${t("Words")} · ${metrics.characters.toLocaleString()} ${t("Characters")}`
            : sendShortcut() === "enter"
              ? t("Enter to send")
              : t("Ctrl + Enter to send")}
        </span>
        <span className={limitError ? "text-destructive" : ""}>
          {bodyProgress !== null && bodyProgress < 100
            ? `${t("Preparing long message…")} ${bodyProgress}%`
            : loadingEdit
              ? t("Loading full message…")
              : (limitError ?? (text.length > 12000 ? t("Draft saved") : ""))}
        </span>
      </div>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="flex h-[88dvh] flex-col sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t("Full editor")}</DialogTitle>
            <DialogDescription>{t("Enter to send")} · Shift + Enter</DialogDescription>
          </DialogHeader>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            dir="auto"
            disabled={loadingEdit}
            className="nexus-scroll min-h-0 flex-1 resize-none rounded-xl border border-border bg-panel p-4 text-sm leading-7 outline-none disabled:opacity-60"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {metrics.words.toLocaleString()} {t("Words")} · {metrics.characters.toLocaleString()}{" "}
              {t("Characters")}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditorOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button onClick={submit} disabled={!canSend || send.isPending}>
                {send.isPending ? t("Saving…") : t("Send")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
