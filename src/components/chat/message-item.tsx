import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Check,
  CheckCheck,
  Copy,
  CornerUpLeft,
  Download,
  Info,
  Link2,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Trash2,
  UserRound,
  Bookmark,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { Markdown } from "@/components/nexus/markdown";
import { AttachmentGallery } from "@/components/chat/attachments";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getMessageText } from "@/lib/chat-api";
import { copyToClipboard, downloadTextFile, MAX_CLIPBOARD_CHARS } from "@/lib/message-composer";
import type { Message } from "@/lib/nexus-types";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const REACTIONS = ["👍", "❤️", "😂", "🎉", "🔥", "👏", "😮", "🙏"];

function ReadTicks({
  message,
  peerReadAt,
  peerOnline,
}: {
  message: Message;
  peerReadAt?: string | null | undefined;
  peerOnline?: boolean | undefined;
}) {
  const read =
    Boolean(peerReadAt) &&
    new Date(peerReadAt as string).getTime() >= new Date(message.created_at).getTime();
  if (read) return <CheckCheck className="size-3.5 text-foreground" />;
  if (peerOnline) return <CheckCheck className="size-3.5 text-muted-foreground" />;
  return <Check className="size-3.5 text-muted-foreground" />;
}

function FullMessageDialog({
  message,
  open,
  onOpenChange,
}: {
  message: Message;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const [offset, setOffset] = useState(0);
  const [text, setText] = useState<string | null>(null);
  const [stored, setStored] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const chunkSize = 12000;
  const pageCount = Math.max(1, Math.ceil(message.content_length / chunkSize));
  const page = Math.floor(offset / chunkSize) + 1;

  async function fullText() {
    if (stored !== null) return stored;
    if (message.content_length <= message.content.length) {
      setStored(message.content);
      return message.content;
    }
    const full = await getMessageText(message.id, message.direct);
    setStored(full);
    return full;
  }

  async function load(nextOffset: number) {
    setLoading(true);
    try {
      const full = await fullText();
      setText(full.slice(nextOffset, nextOffset + chunkSize));
      setOffset(nextOffset);
    } catch {
      toast.error(t("Something went wrong"));
    } finally {
      setLoading(false);
    }
  }

  async function copyAll() {
    try {
      const full = await fullText();
      if (full.length > MAX_CLIPBOARD_CHARS) {
        downloadTextFile(full, `nexus-message-${message.id}.txt`);
        toast.success(t("Large text downloaded as a file"));
        return;
      }
      await copyToClipboard(full);
      toast.success(t("Copied"));
    } catch {
      toast.error(t("Something went wrong"));
    }
  }

  async function downloadAll() {
    try {
      downloadTextFile(await fullText(), `nexus-message-${message.id}.txt`);
      toast.success(t("Download started"));
    } catch {
      toast.error(t("Something went wrong"));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next && text === null) void load(0);
        if (!next) {
          setText(null);
          setStored(null);
          setOffset(0);
        }
      }}
    >
      <DialogContent className="flex max-h-[88dvh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("Full text")}</DialogTitle>
          <DialogDescription>
            {message.content_length.toLocaleString()} {t("Characters")}
            {message.long_body ? ` · ${t("Text file")}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="nexus-scroll min-h-0 flex-1 overflow-y-auto rounded-xl border border-border bg-panel p-4">
          {loading && text === null ? (
            <p className="text-sm text-muted-foreground">{t("Uploading…")}</p>
          ) : (
            <Markdown text={text ?? message.content} />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs disabled:opacity-40"
              disabled={offset === 0 || loading}
              onClick={() => void load(0)}
            >
              {t("First")}
            </button>
            <button
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs disabled:opacity-40"
              disabled={offset === 0 || loading}
              onClick={() => void load(Math.max(0, offset - chunkSize))}
            >
              {t("Previous")}
            </button>
            <span className="px-1 text-[11px] text-muted-foreground">
              {t("Part {n} of {total}", { n: page, total: pageCount })}
            </span>
            <button
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs disabled:opacity-40"
              disabled={offset + chunkSize >= message.content_length || loading}
              onClick={() => void load(offset + chunkSize)}
            >
              {t("Next")}
            </button>
            <button
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs disabled:opacity-40"
              disabled={offset + chunkSize >= message.content_length || loading}
              onClick={() => void load(Math.max(0, (pageCount - 1) * chunkSize))}
            >
              {t("Last")}
            </button>
          </div>
          <div className="ms-auto flex items-center gap-2">
            <button
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
              disabled={loading}
              onClick={() => void copyAll()}
            >
              <Copy className="size-3.5" /> {t("Copy")}
            </button>
            <button
              className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
              disabled={loading}
              onClick={() => void downloadAll()}
            >
              <Download className="size-3.5" /> {t("Download")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MessageItem({
  message,
  grouped,
  replyTo,
  isMine,
  direct,
  peerReadAt,
  peerOnline,
  canManage = false,
  onReply,
  onEdit,
  onDelete,
  onPin,
  onSave,
  onReact,
}: {
  message: Message;
  grouped: boolean;
  replyTo?: Message | undefined;
  isMine: boolean;
  direct: boolean;
  peerReadAt?: string | null | undefined;
  peerOnline?: boolean | undefined;
  canManage?: boolean | undefined;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message, forEveryone: boolean) => void;
  onPin: (message: Message) => void;
  onSave: (message: Message) => void;
  onReact: (message: Message, emoji: string) => void;
}) {
  const t = useT();
  const navigate = useNavigate();
  const [fullOpen, setFullOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const name = message.author?.display_name || message.author?.username || t("Unknown");
  const long = message.content_length > message.content.length || message.content.length > 1200;
  const preview =
    long && message.content.length > 1200 ? `${message.content.slice(0, 1200)}…` : message.content;

  async function copyFull() {
    try {
      const text =
        message.content_length > message.content.length
          ? await getMessageText(message.id, message.direct)
          : message.content;
      if (text.length > MAX_CLIPBOARD_CHARS) {
        downloadTextFile(text, `nexus-message-${message.id}.txt`);
        toast.success(t("Large text downloaded as a file"));
        return;
      }
      await copyToClipboard(text);
      toast.success(t("Copied"));
    } catch {
      toast.error(t("Could not copy"));
    }
  }

  async function downloadFull() {
    try {
      const text =
        message.content_length > message.content.length
          ? await getMessageText(message.id, message.direct)
          : message.content;
      downloadTextFile(text, `nexus-message-${message.id}.txt`);
      toast.success(t("Download started"));
    } catch {
      toast.error(t("Something went wrong"));
    }
  }

  async function copyLink() {
    const link = `${window.location.origin}${window.location.pathname}#message-${message.id}`;
    try {
      await copyToClipboard(link);
      toast.success(t("Copied"));
    } catch {
      toast.error(t("Could not copy"));
    }
  }

  function openProfile() {
    if (message.author_id) {
      void navigate({ to: "/app/u/$userId", params: { userId: message.author_id } });
    }
  }

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            id={`message-${message.id}`}
            className={cn(
              "group/message relative mx-2 my-0.5 rounded-xl border px-2.5 py-2 transition-colors sm:mx-4",
              isMine
                ? "border-foreground/15 bg-foreground/[0.06] hover:bg-foreground/[0.09]"
                : "border-border/70 bg-card/40 hover:bg-accent/40",
              !grouped && "mt-3",
            )}
          >
            {message.reply_to_id && (
              <button
                type="button"
                onClick={() => {
                  document
                    .getElementById(`message-${message.reply_to_id}`)
                    ?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
                className="mb-1 ms-12 flex max-w-xl items-center gap-1.5 truncate rounded-md border-s-2 border-muted-foreground/40 bg-panel/60 px-2 py-1 text-start text-[11px] text-muted-foreground hover:text-foreground"
              >
                <CornerUpLeft className="size-3 shrink-0" />
                <span className="font-medium">
                  {replyTo?.author?.display_name || replyTo?.author?.username || t("Reply")}
                </span>
                <span className="truncate">{replyTo?.content ?? t("Message deleted")}</span>
              </button>
            )}
            <div className="flex gap-3">
              <div className="w-9 shrink-0">
                <button
                  onClick={openProfile}
                  aria-label={name}
                  className={cn("block rounded-full", grouped && "opacity-90")}
                >
                  <Avatar name={name} url={message.author?.avatar_url} size={36} rounded="full" />
                </button>
              </div>
              <div className="min-w-0 flex-1 pe-7">
                {!grouped && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={openProfile} className="text-sm font-semibold hover:underline">
                      {name}
                    </button>
                    {isMine && (
                      <span className="rounded bg-elevated px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
                        {t("You")}
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground">
                      {formatMessageTime(message.created_at)}
                    </span>
                    {message.edited_at && (
                      <span className="text-[10px] text-muted-foreground">({t("edited")})</span>
                    )}
                    {message.pinned_at && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-1.5 py-0.5 text-[9px] text-muted-foreground">
                        <Pin className="size-2.5" /> {t("Pinned")}
                      </span>
                    )}
                  </div>
                )}
                <div className="text-[13.5px] text-foreground/90">
                  <Markdown text={preview} />
                </div>
                {long && (
                  <button
                    className="mt-1 text-[11px] font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
                    onClick={() => setFullOpen(true)}
                  >
                    {t("Read full message")} · {message.content_length.toLocaleString()}{" "}
                    {t("Characters")}
                  </button>
                )}
                {message.attachments.length > 0 && (
                  <AttachmentGallery attachments={message.attachments} />
                )}
                {message.reactions.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {message.reactions.map((reaction) => (
                      <button
                        key={reaction.emoji}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors",
                          reaction.mine
                            ? "border-foreground/40 bg-foreground/10 text-foreground"
                            : "border-border bg-panel text-muted-foreground hover:text-foreground",
                        )}
                        onClick={() => onReact(message, reaction.emoji)}
                      >
                        <span>{reaction.emoji}</span>
                        <span>{reaction.count}</span>
                      </button>
                    ))}
                  </div>
                )}
                {direct && isMine && (
                  <div className="mt-0.5 flex items-center justify-start gap-1 text-[10px] text-muted-foreground">
                    <ReadTicks message={message} peerReadAt={peerReadAt} peerOnline={peerOnline} />
                    <span>
                      {peerReadAt &&
                      new Date(peerReadAt).getTime() >= new Date(message.created_at).getTime()
                        ? t("Seen")
                        : peerOnline
                          ? t("Delivered")
                          : t("Sent")}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("Message actions")}
                  className="absolute end-1 top-1 z-10 grid size-7 place-items-center rounded-md text-muted-foreground/45 transition-colors hover:bg-accent hover:text-foreground focus-visible:bg-accent focus-visible:text-foreground"
                >
                  <MoreHorizontal className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <div className="grid grid-cols-8 gap-0.5 p-1">
                  {REACTIONS.map((emoji) => (
                    <DropdownMenuItem
                      key={emoji}
                      className="justify-center px-0 py-1 text-base"
                      onSelect={() => onReact(message, emoji)}
                    >
                      {emoji}
                    </DropdownMenuItem>
                  ))}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => onReply(message)}>
                  <CornerUpLeft className="size-4" /> {t("Reply")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void copyFull()}>
                  <Copy className="size-4" /> {t("Copy text")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void copyLink()}>
                  <Link2 className="size-4" /> {t("Copy link")}
                </DropdownMenuItem>
                {long && (
                  <DropdownMenuItem onSelect={() => void downloadFull()}>
                    <Download className="size-4" /> {t("Download text file")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => onSave(message)}>
                  <Bookmark className="size-4" /> {t("Save message")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => onPin(message)}>
                  {message.pinned_at ? <PinOff className="size-4" /> : <Pin className="size-4" />}
                  {message.pinned_at ? t("Unpin") : t("Pin")}
                </DropdownMenuItem>
                {isMine && (
                  <DropdownMenuItem onSelect={() => onEdit(message)}>
                    <Pencil className="size-4" /> {t("Edit")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={openProfile}>
                  <UserRound className="size-4" /> {t("View profile")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setInfoOpen(true)}>
                  <Info className="size-4" /> {t("Message info")}
                </DropdownMenuItem>
                {(isMine || canManage) && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onSelect={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="size-4" /> {t("Delete")}
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-56">
          <ContextMenuItem onSelect={() => onReply(message)}>
            <CornerUpLeft className="size-4" /> {t("Reply")}
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => void copyFull()}>
            <Copy className="size-4" /> {t("Copy text")}
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => void copyLink()}>
            <Link2 className="size-4" /> {t("Copy link")}
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => onSave(message)}>
            <Bookmark className="size-4" /> {t("Save message")}
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => onPin(message)}>
            {message.pinned_at ? <PinOff className="size-4" /> : <Pin className="size-4" />}
            {message.pinned_at ? t("Unpin") : t("Pin")}
          </ContextMenuItem>
          {message.attachments.length > 0 && (
            <ContextMenuItem
              onSelect={() => {
                const urls = message.attachments.map((attachment) => attachment.url ?? "");
                void copyToClipboard(urls.join("\n")).then(() => toast.success(t("Copied")));
              }}
            >
              <Download className="size-4" /> {t("Copy all")}
            </ContextMenuItem>
          )}
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={openProfile}>
            <UserRound className="size-4" /> {t("View profile")}
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => setInfoOpen(true)}>
            <Info className="size-4" /> {t("Message info")}
          </ContextMenuItem>
          {isMine && (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem onSelect={() => onEdit(message)}>
                <Pencil className="size-4" /> {t("Edit")}
              </ContextMenuItem>
            </>
          )}
          {(isMine || canManage) && (
            <ContextMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" /> {t("Delete")}
            </ContextMenuItem>
          )}
        </ContextMenuContent>
      </ContextMenu>

      <FullMessageDialog message={message} open={fullOpen} onOpenChange={setFullOpen} />

      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Message info")}</DialogTitle>
            <DialogDescription>{t("Sent at")}</DialogDescription>
          </DialogHeader>
          <dl className="grid gap-2 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t("Message ID")}</dt>
              <dd className="font-mono" dir="ltr">
                {message.id}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t("Sent at")}</dt>
              <dd>{formatMessageTime(message.created_at)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t("Characters")}</dt>
              <dd>{message.content_length.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t("Attachments")}</dt>
              <dd>{message.attachments.length}</dd>
            </div>
          </dl>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("Are you sure?")}</DialogTitle>
            <DialogDescription>{t("This cannot be undone.")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <button
              className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent"
              onClick={() => {
                onDelete(message, false);
                setDeleteOpen(false);
              }}
            >
              {t("Delete for me only")}
            </button>
            {(isMine || canManage) && (
              <button
                className="rounded-lg bg-destructive px-3 py-2 text-sm font-medium text-destructive-foreground hover:opacity-90"
                onClick={() => {
                  onDelete(message, true);
                  setDeleteOpen(false);
                }}
              >
                {t("Delete for everyone")}
              </button>
            )}
            <button
              className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
              onClick={() => setDeleteOpen(false)}
            >
              {t("Cancel")}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
