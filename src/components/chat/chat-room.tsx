import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowDown,
  Hash,
  LayoutGrid,
  Lock,
  MessageSquare,
  PanelRight,
  Pin,
  Search,
  Settings,
  Shield,
  Users,
  X,
  FileText,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { useIsOnline, useOnlineUsers } from "@/components/nexus/presence";
import { MessageItem } from "@/components/chat/message-item";
import { Composer } from "@/components/chat/composer";
import { Button } from "@/components/ui/button";
import {
  deleteMessage,
  markRoomRead,
  saveMessage,
  setMessagePin,
  toggleReaction,
  getPeerReadAt,
} from "@/lib/chat-api";
import { profileQuery, pinnedQuery, useMessageHistory, useRoomChannel } from "@/hooks/use-chat";
import type { DirectThread, Message, ServerMember } from "@/lib/nexus-types";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(iso: string, t: (key: string) => string): string {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return t("Today");
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return t("Yesterday");
  return date.toLocaleDateString();
}

function useHiddenMessages(userId: string) {
  const key = `nexus.hidden:${userId}`;
  const [hidden, setHidden] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(window.localStorage.getItem(key) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  function hide(id: string) {
    setHidden((current) => {
      const next = [...current, id];
      window.localStorage.setItem(key, JSON.stringify(next));
      return next;
    });
  }
  return { hidden, hide };
}

export function ChatRoom({
  roomId,
  direct,
  title,
  subtitle,
  channelKind = "text",
  isPrivate = false,
  members = [],
  canManage = false,
  peer = null,
  onManage,
}: {
  roomId: string;
  direct: boolean;
  title: string;
  subtitle?: string | undefined;
  channelKind?: string | undefined;
  isPrivate?: boolean | undefined;
  members?: ServerMember[] | undefined;
  canManage?: boolean | undefined;
  peer?: DirectThread["peer"] | null | undefined;
  onManage?: (() => void) | undefined;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const { data: me } = useQuery(profileQuery());
  const history = useMessageHistory(roomId, direct);
  const { data: pinned = [] } = useQuery(pinnedQuery(roomId, direct));
  const { data: peerReadAt } = useQuery({
    queryKey: ["peer-read", roomId],
    queryFn: () => getPeerReadAt(roomId),
    enabled: direct,
    refetchInterval: 20_000,
  });
  const [reply, setReply] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const initial = useRef(false);
  const { hidden, hide } = useHiddenMessages(me?.id ?? "anon");

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["messages", roomId, direct] });
    void queryClient.invalidateQueries({ queryKey: ["pinned", roomId, direct] });
    void queryClient.invalidateQueries({ queryKey: ["threads"] });
    void queryClient.invalidateQueries({ queryKey: ["channel-unread"] });
    void queryClient.invalidateQueries({ queryKey: ["peer-read", roomId] });
  };

  const { sendTyping, typingUsers, broadcastRead } = useRoomChannel(
    direct ? `dm:${roomId}` : `chat:${roomId}`,
    refresh,
  );

  const visible = useMemo(
    () => history.messages.filter((message) => !hidden.includes(message.id)),
    [history.messages, hidden],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return visible;
    return visible.filter(
      (message) =>
        message.content.toLowerCase().includes(q) ||
        message.author?.username.toLowerCase().includes(q) ||
        message.attachments.some((attachment) => attachment.file_name.toLowerCase().includes(q)),
    );
  }, [visible, query]);

  const peerOnline = useIsOnline(peer?.id ?? "", peer?.last_seen_at);
  const onlineUsers = useOnlineUsers();
  const lastId = visible[visible.length - 1]?.id;

  useEffect(() => {
    initial.current = false;
  }, [roomId]);

  useEffect(() => {
    const element = scroll.current;
    if (!element || history.isPending) return;
    if (!initial.current) {
      element.scrollTop = element.scrollHeight;
      initial.current = true;
      setShowJump(false);
      return;
    }
    if (!lastId) return;
    const nearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 180;
    if (nearBottom) element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
  }, [history.isPending, lastId]);

  function jumpToLatest() {
    const element = scroll.current;
    if (!element) return;
    element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    setShowJump(false);
  }

  useEffect(() => {
    const latest = visible[visible.length - 1];
    if (!latest) return;
    void markRoomRead(roomId, direct ? "direct" : "channel", latest.created_at);
    broadcastRead();
    void queryClient.invalidateQueries({ queryKey: ["threads"] });
    void queryClient.invalidateQueries({ queryKey: ["channel-unread"] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId, roomId]);

  async function loadOlder() {
    const element = scroll.current;
    if (!element) return;
    const before = element.scrollHeight;
    await history.fetchOlder();
    requestAnimationFrame(() => {
      if (!scroll.current) return;
      scroll.current.scrollTop += scroll.current.scrollHeight - before;
    });
  }

  const pin = useMutation({
    mutationFn: (message: Message) => setMessagePin(message.id, direct, !message.pinned_at),
    onSuccess: (_data, message) => {
      toast.success(message.pinned_at ? t("Message unpinned") : t("Message pinned"));
      refresh();
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const react = useMutation({
    mutationFn: ({ message, emoji }: { message: Message; emoji: string }) =>
      toggleReaction(message.id, emoji, direct),
    onSuccess: refresh,
    onError: () => toast.error(t("Something went wrong")),
  });

  const save = useMutation({
    mutationFn: (message: Message) => saveMessage(message),
    onSuccess: () => {
      toast.success(t("Message saved"));
      void queryClient.invalidateQueries({ queryKey: ["saved"] });
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const remove = useMutation({
    mutationFn: async ({ message, forEveryone }: { message: Message; forEveryone: boolean }) => {
      if (forEveryone) {
        await deleteMessage(message.id, direct);
      } else {
        hide(message.id);
      }
    },
    onSuccess: (_data, variables) => {
      if (variables.forEveryone) {
        toast.success(t("Message deleted"));
        refresh();
      }
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const attachments = visible.flatMap((message) => message.attachments);

  return (
    <section className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {direct && peer ? (
            <Avatar
              name={peer.display_name || peer.username}
              url={peer.avatar_url}
              size={30}
              showPresence
              online={peerOnline}
            />
          ) : (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-elevated text-muted-foreground">
              {channelKind === "kanban" ? (
                <LayoutGrid className="size-4" />
              ) : isPrivate ? (
                <Lock className="size-4" />
              ) : (
                <Hash className="size-4" />
              )}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold">{title}</h1>
            <p className="truncate text-[11px] text-muted-foreground">
              {direct && peer
                ? peerOnline
                  ? t("Online")
                  : `${t("Last seen {time}", { time: formatMessageTime(peer.last_seen_at) })}`
                : subtitle || t("Members")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {searchOpen ? (
            <div className="flex items-center gap-1 rounded-lg border border-border bg-panel px-2">
              <Search className="size-3.5 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("Search messages")}
                className="h-8 w-32 bg-transparent text-xs outline-none sm:w-44"
              />
              <button
                className="p-1 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setSearchOpen(false);
                  setQuery("");
                }}
                aria-label={t("Close")}
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : (
            <HeaderButton label={t("Search messages")} onClick={() => setSearchOpen(true)}>
              <Search className="size-4" />
            </HeaderButton>
          )}
          <HeaderButton label={t("Details")} onClick={() => setDetailsOpen(true)}>
            <PanelRight className="size-4" />
          </HeaderButton>
          {onManage && (
            <HeaderButton label={t("Edit channel")} onClick={onManage}>
              <Settings className="size-4" />
            </HeaderButton>
          )}
        </div>
      </header>

      <div
        ref={scroll}
        onScroll={() => {
          const element = scroll.current;
          if (element) {
            setShowJump(element.scrollHeight - element.scrollTop - element.clientHeight > 240);
          }
        }}
        className="nexus-scroll min-h-0 flex-1 overflow-y-auto pb-4"
      >
        <div className="flex justify-center py-3">
          {history.hasOlder && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={history.isFetchingOlder}
              onClick={() => void loadOlder()}
            >
              {history.isFetchingOlder ? t("Saving…") : t("Load older messages")}
            </Button>
          )}
        </div>
        {history.isPending ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">{t("Saving…")}</p>
        ) : history.isError ? (
          <div className="px-5 py-6">
            <p className="text-sm text-muted-foreground">{t("Something went wrong")}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => void history.refetch()}
            >
              {t("Retry")}
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mx-auto mt-16 max-w-sm px-5 text-center">
            <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl border border-border bg-panel">
              {direct ? (
                <MessageSquare className="size-6 text-muted-foreground" />
              ) : channelKind === "kanban" ? (
                <LayoutGrid className="size-6 text-muted-foreground" />
              ) : (
                <Hash className="size-6 text-muted-foreground" />
              )}
            </div>
            <h2 className="text-base font-semibold">
              {query ? t("No results") : t("No messages yet")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {query ? t("Try again") : t("Start the conversation")}
            </p>
          </div>
        ) : (
          filtered.map((message, index) => {
            const previous = filtered[index - 1];
            const grouped =
              Boolean(previous) &&
              previous?.author_id === message.author_id &&
              new Date(message.created_at).getTime() -
                new Date(previous?.created_at ?? message.created_at).getTime() <
                5 * 60 * 1000;
            const showDay = !previous || dayKey(previous.created_at) !== dayKey(message.created_at);
            return (
              <div key={message.id}>
                {showDay && (
                  <div className="my-4 flex items-center gap-3 px-5">
                    <span className="h-px flex-1 bg-border" />
                    <span className="text-[10px] font-medium text-muted-foreground">
                      {dayLabel(message.created_at, t)}
                    </span>
                    <span className="h-px flex-1 bg-border" />
                  </div>
                )}
                <MessageItem
                  message={message}
                  grouped={grouped}
                  replyTo={filtered.find((item) => item.id === message.reply_to_id)}
                  isMine={message.author_id === me?.id}
                  direct={direct}
                  peerReadAt={peerReadAt}
                  peerOnline={peerOnline}
                  canManage={canManage}
                  onReply={(target) => {
                    setReply(target);
                    setEditing(null);
                  }}
                  onEdit={(target) => {
                    setEditing(target);
                    setReply(null);
                  }}
                  onDelete={(target, forEveryone) =>
                    remove.mutate({ message: target, forEveryone })
                  }
                  onPin={(target) => pin.mutate(target)}
                  onSave={(target) => save.mutate(target)}
                  onReact={(target, emoji) => react.mutate({ message: target, emoji })}
                />
              </div>
            );
          })
        )}
        <div className="h-2" />
      </div>

      {showJump && (
        <button
          type="button"
          onClick={jumpToLatest}
          className="absolute bottom-28 start-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-medium text-foreground shadow-lg transition-colors hover:bg-accent"
        >
          <ArrowDown className="size-3.5" /> {t("Latest messages")}
        </button>
      )}

      <div className="px-3 sm:px-5">
        {typingUsers.filter((user) => user.id !== me?.id).length > 0 && (
          <div className="flex items-center gap-1.5 pb-1 text-[11px] text-muted-foreground">
            <span className="flex gap-0.5">
              <span className="typing-dot size-1 rounded-full bg-current" />
              <span className="typing-dot size-1 rounded-full bg-current" />
              <span className="typing-dot size-1 rounded-full bg-current" />
            </span>
            {typingUsers
              .filter((user) => user.id !== me?.id)
              .map((user) => user.name)
              .join(", ")}{" "}
            {t("typing…")}
          </div>
        )}
      </div>

      <Composer
        roomId={roomId}
        direct={direct}
        title={title}
        replyTo={reply}
        editing={editing}
        onCancelReply={() => setReply(null)}
        onCancelEdit={() => setEditing(null)}
        onSent={() => {
          setTimeout(() => {
            scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: "smooth" });
          }, 120);
        }}
        onTyping={() => {
          if (me) sendTyping({ id: me.id, name: me.display_name || me.username });
        }}
      />

      {detailsOpen && (
        <div className="fixed inset-0 z-[70] bg-black/50" onClick={() => setDetailsOpen(false)}>
          <aside
            className="absolute inset-y-0 end-0 flex w-full max-w-sm flex-col border-s border-border bg-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <span className="text-sm font-semibold">
                {direct ? t("Profile") : t("Channel details")}
              </span>
              <button
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                onClick={() => setDetailsOpen(false)}
                aria-label={t("Close")}
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="nexus-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              {direct && peer && (
                <div className="text-center">
                  <Avatar
                    name={peer.display_name || peer.username}
                    url={peer.avatar_url}
                    size={72}
                    showPresence
                    online={peerOnline}
                    className="mx-auto"
                  />
                  <p className="mt-3 font-semibold">{peer.display_name || peer.username}</p>
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    @{peer.username}
                  </p>
                  <Link
                    to="/app/u/$userId"
                    params={{ userId: peer.id }}
                    className="mt-2 inline-block text-xs font-medium underline underline-offset-4"
                  >
                    {t("View profile")}
                  </Link>
                </div>
              )}

              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Pin className="size-3.5" /> {t("Pinned messages")} ({pinned.length})
                </h3>
                {pinned.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t("Nothing here yet")}</p>
                ) : (
                  <div className="space-y-1.5">
                    {pinned.map((message) => (
                      <button
                        key={message.id}
                        className="w-full rounded-lg border border-border bg-card p-2 text-start hover:border-foreground/20"
                        onClick={() => {
                          document
                            .getElementById(`message-${message.id}`)
                            ?.scrollIntoView({ behavior: "smooth", block: "center" });
                          setDetailsOpen(false);
                        }}
                      >
                        <p className="truncate text-[11px] font-medium">
                          {message.author?.display_name || message.author?.username}
                        </p>
                        <p className="line-clamp-2 text-[11px] text-muted-foreground">
                          {message.content}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {!direct && (
                <section>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Users className="size-3.5" /> {t("Members")} ({members.length})
                  </h3>
                  <div className="space-y-0.5">
                    {members.slice(0, 40).map((member) => (
                      <Link
                        key={member.id}
                        to="/app/u/$userId"
                        params={{ userId: member.id }}
                        className="flex items-center gap-2 rounded-lg px-1 py-1.5 hover:bg-accent/60"
                      >
                        <Avatar
                          name={member.display_name || member.username}
                          url={member.avatar_url}
                          size={28}
                          showPresence
                          online={
                            onlineUsers.includes(member.id) ||
                            Date.now() - new Date(member.last_seen_at).getTime() < 3 * 60 * 1000
                          }
                        />
                        <span className="min-w-0 flex-1 truncate text-xs">
                          {member.display_name || member.username}
                        </span>
                        {member.roles.map((role) => (
                          <span
                            key={role.id}
                            className="rounded-full border border-border px-1.5 py-0.5 text-[9px]"
                            style={{ color: role.color }}
                          >
                            {role.name}
                          </span>
                        ))}
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <FileText className="size-3.5" /> {t("Files")} ({attachments.length})
                </h3>
                {attachments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t("No files yet")}</p>
                ) : (
                  <div className="space-y-1">
                    {attachments.slice(0, 20).map((attachment) => (
                      <a
                        key={attachment.id}
                        href={attachment.url ?? undefined}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="flex items-center gap-2 rounded-lg border border-border bg-card p-2 text-xs hover:border-foreground/20"
                      >
                        <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate">{attachment.file_name}</span>
                      </a>
                    ))}
                  </div>
                )}
              </section>

              {!direct && canManage && (
                <div className="rounded-lg border border-border bg-card p-3 text-[11px] text-muted-foreground">
                  <Shield className="mb-1 size-3.5" /> {t("Manage channels")}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}

function HeaderButton({
  label,
  onClick,
  badge,
  children,
}: {
  label: string;
  onClick: () => void;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "relative grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
      )}
    >
      {children}
      {badge ? <span className="absolute end-0 top-0 size-1.5 rounded-full bg-foreground" /> : null}
    </button>
  );
}
