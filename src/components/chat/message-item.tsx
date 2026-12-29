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
  Pencil,
  Pin,
  PinOff,
  SmilePlus,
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getMessageChunk, getMessageText } from "@/lib/chat-api";
import { copyToClipboard } from "@/lib/message-composer";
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
  const [loading, setLoading] = useState(false);
  const chunkSize = 12000;

  async function load(nextOffset: number) {
    setLoading(true);
    try {
      const chunk = await getMessageChunk(message.id, nextOffset, message.direct);
      setText(chunk);
      setOffset(nextOffset);
    } catch {
      toast.error(t("Something went wrong"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next && text === null) void load(0);
        if (!next) setText(null);
      }}
    >
      <DialogContent className="flex max-h-[88dvh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("Full text")}</DialogTitle>
          <DialogDescription>
            {message.content_length.toLocaleString()} {t("Characters")}
          </DialogDescription>
        </DialogHeader>
        <div className="nexus-scroll min-h-0 flex-1 overflow-y-auto rounded-xl border border-border bg-panel p-4">
          {loading && text === null ? (
            <p className="text-sm text-muted-foreground">{t("Uploading…")}</p>
          ) : (
            <Markdown text={text ?? message.content} />
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:opacity-40"
            disabled={offset === 0 || loading}
            onClick={() => void load(Math.max(0, offset - chunkSize))}
          >
            {t("Previous")}
          </button>
          <button
            className="mx-2 flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-accent disabled:opacity-40"
            disabled={loading}
            onClick={async () => {
              try {
                await copyToClipboard(await getMessageText(message.id, message.direct));
                toast.success(t("Copied"));
              } catch {
                toast.error(t("Something went wrong"));
              }
            }}
          >
            <Copy className="size-3.5" /> {t("Copy")}
          </button>
          <button
            className="rounded-lg border border-border px-3 py-1.5 text-xs disabled:opacity-40"
            disabled={offset + chunkSize >= message.content_length || loading}
            onClick={() => void load(offset + chunkSize)}
          >
            {t("Next")}
          </button>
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
  const [reactionOpen, setReactionOpen] = useState(false);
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
      await copyToClipboard(text);
      toast.success(t("Copied"));
    } catch {
      toast.error(t("Could not copy"));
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
              "group/message relative px-3 py-0.5 transition-colors hover:bg-accent/35 sm:px-5",
              !grouped && "mt-3",
              isMine && "bg-foreground/[0.025]",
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
                {!grouped ? (
                  <button onClick={openProfile} aria-label={name}>
                    <Avatar name={name} url={message.author?.avatar_url} size={36} rounded="full" />
                  </button>
                ) : (
                  <span className="hidden pt-1 text-center text-[10px] text-muted-foreground group-hover/message:block">
                    {formatMessageTime(message.created_at).slice(-5)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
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

            <div className="absolute -top-3 start-2 z-10 hidden items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 shadow-lg group-hover/message:flex">
              <ToolbarButton label={t("Reply")} onClick={() => onReply(message)}>
                <CornerUpLeft className="size-3.5" />
              </ToolbarButton>
              <Popover open={reactionOpen} onOpenChange={setReactionOpen}>
                <PopoverTrigger asChild>
                  <button
                    className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label={t("Add reaction")}
                  >
                    <SmilePlus className="size-3.5" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-1.5" align="end">
                  <div className="flex gap-0.5">
                    {REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        className="grid size-8 place-items-center rounded-md text-lg hover:bg-accent"
                        onClick={() => {
                          onReact(message, emoji);
                          setReactionOpen(false);
                        }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
              <ToolbarButton label={t("Copy")} onClick={() => void copyFull()}>
                <Copy className="size-3.5" />
              </ToolbarButton>
              <ToolbarButton label={t("Save message")} onClick={() => onSave(message)}>
                <Bookmark className="size-3.5" />
              </ToolbarButton>
              <ToolbarButton
                label={message.pinned_at ? t("Unpin") : t("Pin")}
                onClick={() => onPin(message)}
              >
                {message.pinned_at ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
              </ToolbarButton>
              {isMine && (
                <ToolbarButton label={t("Edit")} onClick={() => onEdit(message)}>
                  <Pencil className="size-3.5" />
                </ToolbarButton>
              )}
              {(isMine || canManage) && (
                <ToolbarButton label={t("Delete")} danger onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="size-3.5" />
                </ToolbarButton>
              )}
            </div>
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

function ToolbarButton({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground",
        danger && "hover:text-destructive",
      )}
    >
      {children}
    </button>
  );
}
