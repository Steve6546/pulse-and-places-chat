import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Menu,
  ChevronDown,
  ChevronRight,
  Copy,
  Hash,
  LayoutGrid,
  Link2,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { useOnlineUsers } from "@/components/nexus/presence";
import { ChannelDialog } from "@/components/chat/channel-dialog";
import { ServerSettingsDialog, type ServerSettingsTab } from "@/components/chat/server-settings";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  channelsQuery,
  channelUnreadQuery,
  membersQuery,
  profileQuery,
  serverQuery,
  threadsQuery,
} from "@/hooks/use-chat";
import {
  deleteServer,
  leaveServer,
  myPermissions,
  openDirectConversation,
  pinConversation,
  searchPeople,
} from "@/lib/chat-api";
import { formatMessageTime } from "@/lib/format";
import type { ChannelRow } from "@/lib/nexus-types";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function SidebarShell({
  title,
  subtitle,
  action,
  onClose,
  children,
  coverUrl,
  iconUrl,
}: {
  title: string;
  subtitle?: string | undefined;
  action?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  coverUrl?: string | null | undefined;
  iconUrl?: string | null | undefined;
}) {
  return (
    <aside className="app-sidebar flex h-full min-h-0 w-full flex-col border-e border-border bg-panel">
      {coverUrl && (
        <div className="relative h-20 shrink-0 overflow-hidden border-b border-border bg-elevated">
          <img src={coverUrl} alt="" className="size-full object-cover opacity-80" />
          <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/30 to-transparent" />
        </div>
      )}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3">
        {iconUrl && (
          <Avatar
            name={title}
            url={iconUrl}
            size={34}
            rounded="xl"
            className={cn("border border-border", coverUrl && "-mt-7 ring-2 ring-panel")}
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          {subtitle && <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
        <button
          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
          onClick={onClose}
          aria-label="Close"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="nexus-scroll min-h-0 flex-1 overflow-y-auto">{children}</div>
    </aside>
  );
}

function DmSidebar({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const { data: threads } = useQuery(threadsQuery());
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const online = useOnlineUsers();
  const activeId = pathname.split("/")[3] ?? null;

  const filtered = useMemo(() => {
    const list = threads ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (thread) =>
        thread.peer.username.toLowerCase().includes(q) ||
        thread.peer.display_name.toLowerCase().includes(q) ||
        thread.lastMessage.toLowerCase().includes(q),
    );
  }, [threads, query]);

  const [peopleQuery, setPeopleQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setPeopleQuery(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: me } = useQuery(profileQuery());
  const { data: people = [] } = useQuery({
    queryKey: ["people-search", peopleQuery],
    queryFn: () => searchPeople(peopleQuery),
    enabled: peopleQuery.length >= 2,
    staleTime: 30_000,
  });
  const peerIds = new Set((threads ?? []).map((thread) => thread.peer.id));
  const extraPeople = people.filter((person) => person.id !== me?.id && !peerIds.has(person.id));

  const unread = (threads ?? []).reduce((sum, thread) => sum + thread.unread, 0);

  async function startChat(userId: string) {
    try {
      const conversationId = await openDirectConversation(userId);
      onClose();
      void navigate({
        to: "/app/messages/$conversationId",
        params: { conversationId },
      });
    } catch {
      toast.error(t("Something went wrong"));
    }
  }

  async function togglePin(conversationId: string, pinned: boolean) {
    try {
      await pinConversation(conversationId, pinned);
      await queryClient.invalidateQueries({ queryKey: ["threads"] });
    } catch {
      toast.error(t("Something went wrong"));
    }
  }

  return (
    <SidebarShell
      title={t("Messages")}
      subtitle={unread ? `${unread} ${t("Unread")}` : t("Direct messages")}
      onClose={onClose}
    >
      <div className="sticky top-0 z-10 bg-panel p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-3.5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Search people or messages")}
            className="h-9 bg-card ps-8 text-xs"
          />
        </div>
      </div>
      <div className="space-y-0.5 px-1.5 pb-3">
        {filtered.length === 0 && (
          <div className="px-3 py-10 text-center">
            <MessageSquare className="mx-auto mb-2 size-6 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              {query.trim() ? t("No results") : t("No conversations yet")}
            </p>
            {!query.trim() && (
              <Link
                to="/app/friends"
                className="mt-2 inline-block text-xs font-medium text-foreground underline underline-offset-4"
              >
                {t("Start a chat from your friends list")}
              </Link>
            )}
          </div>
        )}
        {filtered.map((thread) => {
          const active = activeId === thread.conversationId;
          const isOnline = online.includes(thread.peer.id);
          return (
            <div key={thread.conversationId} className="group relative">
              <Link
                to="/app/messages/$conversationId"
                params={{ conversationId: thread.conversationId }}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-accent/70",
                  active && "bg-accent",
                )}
              >
                <Avatar
                  name={thread.peer.display_name || thread.peer.username}
                  url={thread.peer.avatar_url}
                  size={38}
                  showPresence
                  online={isOnline}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">
                      {thread.peer.display_name || thread.peer.username}
                    </p>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {thread.lastMessageAt ? formatMessageTime(thread.lastMessageAt) : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <p
                      className={cn(
                        "min-w-0 flex-1 truncate text-[11px] text-muted-foreground",
                        thread.unread > 0 && "font-medium text-foreground",
                      )}
                    >
                      {thread.lastMessage || `@${thread.peer.username}`}
                    </p>
                    {thread.unread > 0 && (
                      <span className="grid min-w-4 shrink-0 place-items-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
                        {thread.unread > 99 ? "99+" : thread.unread}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
              <button
                className="absolute end-1 top-1 hidden rounded-md bg-card p-1 text-muted-foreground shadow-sm hover:text-foreground group-hover:block"
                aria-label={thread.pinnedAt ? t("Unpin conversation") : t("Pin conversation")}
                onClick={() => void togglePin(thread.conversationId, !thread.pinnedAt)}
              >
                <Pin className={cn("size-3", thread.pinnedAt && "fill-current")} />
              </button>
              {thread.pinnedAt && (
                <Pin className="pointer-events-none absolute end-2 bottom-1.5 size-2.5 text-muted-foreground/60 group-hover:hidden" />
              )}
            </div>
          );
        })}
        {extraPeople.length > 0 && (
          <>
            <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("People")}
            </p>
            {extraPeople.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => void startChat(person.id)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-start transition-colors hover:bg-accent/70"
              >
                <Avatar
                  name={person.display_name || person.username}
                  url={person.avatar_url}
                  size={38}
                  showPresence
                  online={online.includes(person.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {person.display_name || person.username}
                  </span>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    @{person.username}
                  </span>
                </span>
                <MessageSquare className="size-3.5 shrink-0 text-muted-foreground" />
              </button>
            ))}
          </>
        )}
      </div>
    </SidebarShell>
  );
}

function ServerSidebar({
  serverId,
  pathname,
  onClose,
}: {
  serverId: string;
  pathname: string;
  onClose: () => void;
}) {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: server } = useQuery(serverQuery(serverId));
  const { data: channels } = useQuery(channelsQuery(serverId));
  const { data: unread } = useQuery(channelUnreadQuery(serverId));
  const { data: members } = useQuery(membersQuery(serverId));
  const { data: me } = useQuery(profileQuery());
  const { data: permissions } = useQuery({
    queryKey: ["permissions", serverId, server?.owner_id],
    queryFn: () => myPermissions(serverId, server?.owner_id ?? ""),
    enabled: Boolean(server?.owner_id),
  });
  const [channelOpen, setChannelOpen] = useState(false);
  const [editChannel, setEditChannel] = useState<ChannelRow | null>(null);
  const [channelDefaults, setChannelDefaults] = useState<{
    kind: "text" | "kanban";
    isPrivate: boolean;
  }>({ kind: "text", isPrivate: false });
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<ServerSettingsTab>("overview");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const online = useOnlineUsers();

  function openSettings(tab: ServerSettingsTab) {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }

  function openChannelDialog(
    channel: ChannelRow | null,
    defaults: { kind: "text" | "kanban"; isPrivate: boolean } = {
      kind: "text",
      isPrivate: false,
    },
  ) {
    setEditChannel(channel);
    setChannelDefaults(defaults);
    setChannelOpen(true);
  }

  function onChannelOpenChange(open: boolean) {
    setChannelOpen(open);
    if (!open) setEditChannel(null);
  }

  async function copyChannelLink(channel: ChannelRow) {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/app/servers/${serverId}/${channel.id}`,
      );
      toast.success(t("Copied"));
    } catch {
      toast.error(t("Could not copy"));
    }
  }

  const unreadMap = new Map((unread ?? []).map((row) => [row.channelId, row.unread]));
  const canManage = Boolean(permissions?.manage_channels);
  const isOwner = Boolean(server && me && server.owner_id === me.id);
  const activeChannelId = pathname.split("/")[4] ?? null;
  const allChannels = channels ?? [];
  const textChannels = allChannels.filter(
    (channel) => channel.kind !== "kanban" && !channel.is_private,
  );
  const boardChannels = allChannels.filter(
    (channel) => channel.kind === "kanban" && !channel.is_private,
  );
  const privateChannels = allChannels.filter((channel) => channel.is_private);
  const onlineCount = (members ?? []).filter((member) => online.includes(member.id)).length;

  async function onLeave() {
    if (!server) return;
    try {
      if (isOwner) await deleteServer(server.id);
      else await leaveServer(server.id);
      await queryClient.invalidateQueries({ queryKey: ["servers"] });
      void navigate({ to: "/app" });
    } catch {
      toast.error(t("Something went wrong"));
    } finally {
      setConfirmLeave(false);
    }
  }

  function renderChannel(channel: ChannelRow) {
    const active = activeChannelId === channel.id;
    const unreadCount = unreadMap.get(channel.id) ?? 0;
    return (
      <div key={channel.id} className="group/channel relative">
        <Link
          to="/app/servers/$serverId/$channelId"
          params={{ serverId, channelId: channel.id }}
          onClick={onClose}
          className={cn(
            "flex items-center gap-2 rounded-lg py-1.5 pe-7 ps-2 text-sm text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground",
            active && "bg-accent text-foreground",
          )}
        >
          {channel.kind === "kanban" ? (
            <LayoutGrid className="size-4 shrink-0 opacity-70" />
          ) : (
            <Hash className="size-4 shrink-0 opacity-70" />
          )}
          <span className="min-w-0 flex-1 truncate">{channel.name}</span>
          {channel.is_private && <Shield className="size-3 shrink-0 opacity-60" />}
          {unreadCount > 0 && (
            <span className="grid min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Link>
        {canManage && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="absolute end-0.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 group-hover/channel:opacity-100"
                aria-label={t("Channel actions")}
              >
                <MoreHorizontal className="size-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={() => openChannelDialog(channel)}>
                <Pencil className="size-4" /> {t("Edit channel")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void copyChannelLink(channel)}>
                <Link2 className="size-4" /> {t("Copy link")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    );
  }

  function renderSection(
    key: string,
    label: string,
    Icon: LucideIcon,
    list: ChannelRow[],
    defaults: { kind: "text" | "kanban"; isPrivate: boolean },
  ) {
    const isCollapsed = collapsed[key] === true;
    return (
      <div className="mb-1">
        <div className="flex items-center gap-1 px-2 pt-2">
          <button
            type="button"
            onClick={() => setCollapsed((current) => ({ ...current, [key]: !isCollapsed }))}
            className="flex min-w-0 flex-1 items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
          >
            {isCollapsed ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
            <Icon className="size-3" />
            <span className="truncate">{label}</span>
            <span className="text-muted-foreground/50">{list.length}</span>
          </button>
          {canManage && (
            <button
              className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              onClick={() => openChannelDialog(null, defaults)}
              aria-label={t("Create channel")}
            >
              <Plus className="size-3.5" />
            </button>
          )}
        </div>
        {!isCollapsed && (
          <div className="mt-0.5 space-y-0.5">
            {list.length === 0 ? (
              <p className="px-2 py-1 text-[11px] text-muted-foreground/70">
                {t("No channels yet")}
              </p>
            ) : (
              list.map(renderChannel)
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <SidebarShell
      title={server?.name ?? "…"}
      subtitle={`${members?.length ?? 0} ${t("Members")} · ${onlineCount} ${t("Online")}`}
      coverUrl={server?.banner_url}
      iconUrl={server?.icon_url}
      onClose={onClose}
      action={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label={t("Menu")}
            >
              <Menu className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem
              onSelect={() => {
                if (server) {
                  void navigator.clipboard.writeText(server.invite_code);
                  toast.success(t("Copied"));
                }
              }}
            >
              <Copy className="size-4" /> {t("Copy link")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openSettings("members")}>
              <UserPlus className="size-4" /> {t("Invite by username")}
            </DropdownMenuItem>
            {canManage && (
              <DropdownMenuItem onSelect={() => openSettings("overview")}>
                <Settings className="size-4" /> {t("Server settings")}
              </DropdownMenuItem>
            )}
            {canManage && (
              <DropdownMenuItem onSelect={() => openSettings("channels")}>
                <Hash className="size-4" /> {t("Channels")}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setConfirmLeave(true)}
            >
              {isOwner ? <Trash2 className="size-4" /> : <LogOut className="size-4" />}
              {isOwner ? t("Delete server") : t("Leave server")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      <div className="px-1.5 pb-3 pt-1">
        {server?.description && (
          <p className="mx-2 mt-2 line-clamp-2 text-[11px] text-muted-foreground">
            {server.description}
          </p>
        )}
        <div className="mx-2 mt-2 flex gap-1">
          <button
            type="button"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card/50 px-2 py-1.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
            onClick={() => openSettings("members")}
          >
            <UserPlus className="size-3.5" /> {t("Invite")}
          </button>
          {canManage && (
            <button
              type="button"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card/50 px-2 py-1.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
              onClick={() => openSettings("overview")}
            >
              <Settings className="size-3.5" /> {t("Settings")}
            </button>
          )}
        </div>
        {renderSection("text", t("Text channels"), Hash, textChannels, {
          kind: "text",
          isPrivate: false,
        })}
        {renderSection("boards", t("Boards"), LayoutGrid, boardChannels, {
          kind: "kanban",
          isPrivate: false,
        })}
        {renderSection("private", t("Private channels"), Shield, privateChannels, {
          kind: "text",
          isPrivate: true,
        })}
      </div>

      <div className="mt-auto border-t border-border p-2">
        <button
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => openSettings("members")}
        >
          <Users className="size-4" /> {members?.length ?? 0} {t("Members")}
          <span className="ms-auto text-[10px] text-muted-foreground">
            {onlineCount} {t("Online")}
          </span>
        </button>
        {server && (
          <ServerSettingsDialog
            server={server}
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            canManage={canManage}
            isOwner={isOwner}
            initialTab={settingsTab}
          />
        )}
        {server && (
          <ChannelDialog
            serverId={serverId}
            open={channelOpen}
            onOpenChange={onChannelOpenChange}
            position={allChannels.length}
            channel={editChannel}
            defaultKind={channelDefaults.kind}
            defaultPrivate={channelDefaults.isPrivate}
            onDeleted={() => {
              if (editChannel && activeChannelId === editChannel.id) {
                void navigate({ to: "/app/servers/$serverId", params: { serverId } });
              }
            }}
          />
        )}
      </div>

      {confirmLeave && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-semibold">
              {isOwner ? t("Delete server") : t("Leave server")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("This cannot be undone.")}</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmLeave(false)}>
                {t("Cancel")}
              </Button>
              <Button variant="destructive" onClick={() => void onLeave()}>
                {isOwner ? t("Delete") : t("Leave server")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </SidebarShell>
  );
}

export function SidebarRouter({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const serverMatch = pathname.match(/^\/app\/servers\/([^/]+)/);
  if (serverMatch?.[1]) {
    return <ServerSidebar serverId={serverMatch[1]} pathname={pathname} onClose={onClose} />;
  }
  if (pathname.startsWith("/app/messages")) {
    return <DmSidebar pathname={pathname} onClose={onClose} />;
  }
  return null;
}
