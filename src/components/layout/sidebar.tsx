import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  Bookmark,
  Menu,
  Copy,
  Files,
  Folder,
  Hash,
  Home,
  LayoutGrid,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { useIsOnline, useOnlineUsers } from "@/components/nexus/presence";
import { ChannelDialog } from "@/components/chat/channel-dialog";
import { ServerSettingsDialog } from "@/components/chat/server-settings";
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
  promptsQuery,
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
import type { Profile, ServerRow } from "@/lib/nexus-types";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

function SidebarShell({
  title,
  subtitle,
  action,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  action?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <aside className="app-sidebar flex h-full min-h-0 w-full flex-col border-e border-border bg-panel">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3">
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

function NavItem({
  to,
  icon: Icon,
  label,
  active,
  badge,
  onClick,
}: {
  to: string;
  icon: React.ElementType;
  label: string;
  active: boolean;
  badge?: number;
  onClick?: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground",
        active && "bg-accent text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {badge ? (
        <span className="rounded-full bg-foreground px-1.5 text-[10px] font-bold text-background">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </Link>
  );
}

function HomeSidebar({
  me,
  pathname,
  dmUnread,
  friendRequests,
  onClose,
}: {
  me: Profile;
  pathname: string;
  dmUnread: number;
  friendRequests: number;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <SidebarShell
      title="NEXUS"
      subtitle={me.display_name || me.username}
      onClose={onClose}
      action={
        <Link
          to="/app/settings"
          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label={t("Settings")}
        >
          <Settings className="size-4" />
        </Link>
      }
    >
      <div className="space-y-1 p-2">
        <NavItem to="/app" icon={Home} label={t("Home")} active={pathname === "/app"} />
        <NavItem
          to="/app/messages"
          icon={MessageSquare}
          label={t("Messages")}
          active={pathname.startsWith("/app/messages")}
          badge={dmUnread}
        />
        <NavItem
          to="/app/friends"
          icon={Users}
          label={t("Friends")}
          active={pathname.startsWith("/app/friends")}
          badge={friendRequests}
        />
        <NavItem
          to="/app/prompts"
          icon={BookOpen}
          label={t("Prompts")}
          active={pathname.startsWith("/app/prompts")}
        />
        <NavItem
          to="/app/saved"
          icon={Bookmark}
          label={t("Saved")}
          active={pathname.startsWith("/app/saved")}
        />
        <NavItem
          to="/app/files"
          icon={Files}
          label={t("Files")}
          active={pathname.startsWith("/app/files")}
        />
        <NavItem
          to="/app/search"
          icon={Search}
          label={t("Search")}
          active={pathname.startsWith("/app/search")}
        />
        <NavItem
          to="/app/settings"
          icon={Settings}
          label={t("Settings")}
          active={pathname.startsWith("/app/settings")}
        />
      </div>
      <div className="mx-3 mt-4 rounded-xl border border-border bg-card p-3">
        <div className="flex items-center gap-2 text-xs font-medium">
          <Sparkles className="size-4" /> {t("The calm workspace for builders")}
        </div>
        <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
          {t("Search people, messages, channels…")}
        </p>
        <Link
          to="/app/search"
          className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-panel px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <Search className="size-3.5" /> {t("Search NEXUS")}
        </Link>
      </div>
      <div className="mx-3 mt-3 flex items-center gap-2 rounded-xl border border-border bg-card p-2.5">
        <Avatar
          name={me.display_name || me.username}
          url={me.avatar_url}
          size={32}
          showPresence
          online
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{me.display_name || me.username}</p>
          <p className="truncate text-[10px] text-muted-foreground" dir="ltr">
            @{me.username}
          </p>
        </div>
        <Link
          to="/app/u/$userId"
          params={{ userId: me.id }}
          className="text-[10px] text-muted-foreground hover:text-foreground"
        >
          {t("Profile")}
        </Link>
      </div>
    </SidebarShell>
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
      action={
        <Link
          to="/app/friends"
          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label={t("Friends")}
        >
          <UserPlus className="size-4" />
        </Link>
      }
    >
      <div className="sticky top-0 z-10 bg-panel p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-3.5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Search messages")}
            className="h-9 bg-card ps-8 text-xs"
          />
        </div>
      </div>
      <div className="space-y-0.5 px-1.5 pb-3">
        {filtered.length === 0 && (
          <div className="px-3 py-10 text-center">
            <MessageSquare className="mx-auto mb-2 size-6 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">{t("No conversations yet")}</p>
            <Link
              to="/app/friends"
              className="mt-2 inline-block text-xs font-medium text-foreground underline underline-offset-4"
            >
              {t("Start a chat from your friends list")}
            </Link>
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

function FriendsSidebar({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const t = useT();
  return (
    <SidebarShell title={t("Friends")} subtitle={t("Social, without the noise")} onClose={onClose}>
      <div className="space-y-1 p-2">
        <NavItem
          to="/app/friends"
          icon={Users}
          label={t("All")}
          active={pathname === "/app/friends"}
        />
        <NavItem to="/app/messages" icon={MessageSquare} label={t("Messages")} active={false} />
        <NavItem to="/app/search" icon={Search} label={t("Find people")} active={false} />
        <NavItem to="/app/settings" icon={Shield} label={t("Privacy")} active={false} />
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const unreadMap = new Map((unread ?? []).map((row) => [row.channelId, row.unread]));
  const canManage = Boolean(permissions?.manage_channels);
  const isOwner = Boolean(server && me && server.owner_id === me.id);
  const activeChannelId = pathname.split("/")[4] ?? null;
  const textChannels = (channels ?? []).filter((channel) => channel.kind !== "kanban");
  const boards = (channels ?? []).filter((channel) => channel.kind === "kanban");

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

  return (
    <SidebarShell
      title={server?.name ?? "…"}
      subtitle={server?.description || t("No description")}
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
            <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
              <UserPlus className="size-4" /> {t("Invite by username")}
            </DropdownMenuItem>
            {canManage && (
              <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                <Settings className="size-4" /> {t("Server settings")}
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
      <div className="px-2 pb-2 pt-3">
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t("Channels")}
          </span>
          {canManage && (
            <button
              className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              onClick={() => setChannelOpen(true)}
              aria-label={t("Create channel")}
            >
              <Plus className="size-3.5" />
            </button>
          )}
        </div>
        {textChannels.length === 0 && (
          <p className="px-2 py-2 text-[11px] text-muted-foreground">{t("No channels yet")}</p>
        )}
        {textChannels.map((channel) => (
          <Link
            key={channel.id}
            to="/app/servers/$serverId/$channelId"
            params={{ serverId, channelId: channel.id }}
            onClick={onClose}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground",
              activeChannelId === channel.id && "bg-accent text-foreground",
            )}
          >
            <Hash className="size-4 shrink-0 opacity-70" />
            <span className="min-w-0 flex-1 truncate">{channel.name}</span>
            {channel.is_private && <Shield className="size-3 shrink-0 opacity-60" />}
            {(unreadMap.get(channel.id) ?? 0) > 0 && (
              <span className="grid min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
                {unreadMap.get(channel.id)}
              </span>
            )}
          </Link>
        ))}

        <div className="mt-3 flex items-center justify-between px-1 pb-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t("Kanban")}
          </span>
          {canManage && (
            <button
              className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              onClick={() => setChannelOpen(true)}
              aria-label={t("Create channel")}
            >
              <Plus className="size-3.5" />
            </button>
          )}
        </div>
        {boards.map((channel) => (
          <Link
            key={channel.id}
            to="/app/servers/$serverId/$channelId"
            params={{ serverId, channelId: channel.id }}
            onClick={onClose}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground",
              activeChannelId === channel.id && "bg-accent text-foreground",
            )}
          >
            <LayoutGrid className="size-4 shrink-0 opacity-70" />
            <span className="min-w-0 flex-1 truncate">{channel.name}</span>
          </Link>
        ))}
      </div>

      <div className="mt-auto border-t border-border p-2">
        <button
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => setSettingsOpen(true)}
        >
          <Users className="size-4" /> {members?.length ?? 0} {t("Members")}
          <MoreHorizontal className="ms-auto size-4" />
        </button>
        {server && (
          <ServerSettingsDialog
            server={server}
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            canManage={canManage}
            isOwner={isOwner}
          />
        )}
        {server && (
          <ChannelDialog
            serverId={serverId}
            open={channelOpen}
            onOpenChange={setChannelOpen}
            position={channels?.length ?? 0}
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

function PromptsSidebar({ pathname, onClose }: { pathname: string; onClose: () => void }) {
  const t = useT();
  const { data: prompts } = useQuery(promptsQuery());
  const allTags = useMemo(() => {
    const tags = new Set<string>();
    for (const prompt of prompts ?? []) for (const tag of prompt.tags) tags.add(tag);
    return [...tags].sort();
  }, [prompts]);

  return (
    <SidebarShell
      title={t("Prompts")}
      subtitle={`${prompts?.length ?? 0} ${t("Prompts")}`}
      onClose={onClose}
      action={
        <Link
          to="/app/prompts"
          search={{ new: "1" }}
          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label={t("Create prompt")}
        >
          <Plus className="size-4" />
        </Link>
      }
    >
      <div className="space-y-0.5 p-2">
        <Link
          to="/app/prompts"
          search={{}}
          onClick={onClose}
          className={cn(
            "flex items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-accent/70",
            pathname.startsWith("/app/prompts") && "text-foreground",
          )}
        >
          <BookOpen className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{t("All prompts")}</span>
        </Link>
        <Link
          to="/app/prompts"
          search={{ favorite: "1" }}
          onClick={onClose}
          className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-accent/70 hover:text-foreground"
        >
          <Star className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{t("Favorites")}</span>
        </Link>
      </div>
      {allTags.length > 0 && (
        <>
          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t("Tags")}
          </p>
          <div className="space-y-0.5 px-1.5 pb-3">
            {allTags.map((tag) => (
              <Link
                key={tag}
                to="/app/prompts"
                search={{ tag }}
                onClick={onClose}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-muted-foreground hover:bg-accent/70 hover:text-foreground"
              >
                <Tag className="size-3.5 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{tag}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </SidebarShell>
  );
}

function SimpleSidebar({
  title,
  subtitle,
  items,
  pathname,
  onClose,
}: {
  title: string;
  subtitle?: string | undefined;
  items: { to: string; icon: React.ElementType; label: string }[];
  pathname: string;
  onClose: () => void;
}) {
  return (
    <SidebarShell title={title} subtitle={subtitle} onClose={onClose}>
      <div className="space-y-1 p-2">
        {items.map((item) => (
          <NavItem
            key={item.to + item.label}
            to={item.to}
            icon={item.icon}
            label={item.label}
            active={pathname === item.to}
          />
        ))}
      </div>
    </SidebarShell>
  );
}

export function SidebarRouter({
  pathname,
  me,
  servers,
  dmUnread,
  friendRequests,
  onClose,
}: {
  pathname: string;
  me: Profile;
  servers: ServerRow[];
  dmUnread: number;
  friendRequests: number;
  onClose: () => void;
}) {
  const t = useT();
  const serverMatch = pathname.match(/^\/app\/servers\/([^/]+)/);
  if (serverMatch?.[1]) {
    return <ServerSidebar serverId={serverMatch[1]} pathname={pathname} onClose={onClose} />;
  }
  if (pathname.startsWith("/app/messages")) {
    return <DmSidebar pathname={pathname} onClose={onClose} />;
  }
  if (pathname.startsWith("/app/friends")) {
    return <FriendsSidebar pathname={pathname} onClose={onClose} />;
  }
  if (pathname.startsWith("/app/prompts")) {
    return <PromptsSidebar pathname={pathname} onClose={onClose} />;
  }
  if (pathname.startsWith("/app/saved")) {
    return (
      <SimpleSidebar
        title={t("Saved messages")}
        subtitle={t("Pinned and saved messages are always protected")}
        pathname={pathname}
        onClose={onClose}
        items={[
          { to: "/app/saved", icon: Bookmark, label: t("All messages") },
          { to: "/app/prompts", icon: BookOpen, label: t("Prompts") },
          { to: "/app/files", icon: Folder, label: t("Files") },
        ]}
      />
    );
  }
  if (pathname.startsWith("/app/files")) {
    return (
      <SimpleSidebar
        title={t("Files")}
        subtitle={t("Attachments")}
        pathname={pathname}
        onClose={onClose}
        items={[
          { to: "/app/files", icon: Files, label: t("All files") },
          { to: "/app/files", icon: MessageSquare, label: t("Images") },
          { to: "/app/saved", icon: Bookmark, label: t("Saved messages") },
        ]}
      />
    );
  }
  if (pathname.startsWith("/app/settings")) {
    return (
      <SimpleSidebar
        title={t("Settings")}
        subtitle={t("Preferences")}
        pathname={pathname}
        onClose={onClose}
        items={[
          { to: "/app/settings", icon: Settings, label: t("Account") },
          { to: "/app/friends", icon: Users, label: t("Friends") },
          { to: "/app/saved", icon: Bookmark, label: t("Saved") },
        ]}
      />
    );
  }
  if (pathname.startsWith("/app/search")) {
    return (
      <SimpleSidebar
        title={t("Search")}
        subtitle={t("Search people, messages, channels…")}
        pathname={pathname}
        onClose={onClose}
        items={[
          { to: "/app/search", icon: Search, label: t("All") },
          { to: "/app/friends", icon: Users, label: t("People") },
          { to: "/app/prompts", icon: BookOpen, label: t("Prompts") },
          { to: "/app/files", icon: Files, label: t("Files") },
        ]}
      />
    );
  }
  void servers;
  return (
    <HomeSidebar
      me={me}
      pathname={pathname}
      dmUnread={dmUnread}
      friendRequests={friendRequests}
      onClose={onClose}
    />
  );
}
