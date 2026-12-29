import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Files,
  MessageSquare,
  Plus,
  Server,
  Sparkles,
  Users,
} from "lucide-react";
import { Avatar } from "@/components/nexus/avatar";
import { Button } from "@/components/ui/button";
import {
  filesQuery,
  friendshipsQuery,
  notificationsQuery,
  profileQuery,
  promptsQuery,
  savedQuery,
  serversQuery,
  threadsQuery,
} from "@/hooks/use-chat";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/app/")({
  component: HomePage,
});

function Stat({
  icon: Icon,
  label,
  value,
  to,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  to: string;
}) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-foreground/25"
    >
      <span className="grid size-9 place-items-center rounded-lg bg-elevated text-muted-foreground group-hover:text-foreground">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold leading-tight">{value}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{label}</span>
      </span>
    </Link>
  );
}

function HomePage() {
  const t = useT();
  const { data: me } = useSuspenseQuery(profileQuery());
  const { data: threads } = useSuspenseQuery(threadsQuery());
  const { data: servers } = useSuspenseQuery(serversQuery());
  const { data: friendships } = useSuspenseQuery(friendshipsQuery());
  const { data: notifications } = useSuspenseQuery(notificationsQuery());
  const { data: prompts = [] } = useQuery(promptsQuery());
  const { data: saved = [] } = useQuery(savedQuery());
  const { data: files = [] } = useQuery(filesQuery());

  const unread = threads.reduce((sum, thread) => sum + thread.unread, 0);
  const friends = friendships.filter((friendship) => friendship.status === "accepted");
  const recentThreads = threads.slice(0, 5);
  const recentPrompts = prompts.slice(0, 4);
  const storage = files.reduce((sum, file) => sum + file.size_bytes, 0);

  return (
    <div className="nexus-scroll h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl p-4 sm:p-7">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            name={me.display_name || me.username}
            url={me.avatar_url}
            size={56}
            showPresence
            online
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t("Your workspace at a glance")}
            </p>
            <h1 className="truncate text-xl font-bold sm:text-2xl">
              {t("Home greeting", { name: me.display_name || me.username })}
            </h1>
          </div>
          <Button asChild className="h-9">
            <Link to="/app/prompts" search={{}}>
              <Plus className="size-4" /> {t("New prompt")}
            </Link>
          </Button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Stat
            icon={MessageSquare}
            label={t("Unread messages")}
            value={unread}
            to="/app/messages"
          />
          <Stat icon={Users} label={t("Friends")} value={friends.length} to="/app/friends" />
          <Stat icon={Server} label={t("Servers")} value={servers.length} to="/app" />
          <Stat icon={BookOpen} label={t("Prompts")} value={prompts.length} to="/app/prompts" />
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            <section className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">{t("Messages")}</h2>
                <Link
                  to="/app/messages"
                  className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  {t("Open messages")} <ArrowUpRight className="size-3" />
                </Link>
              </div>
              {recentThreads.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center">
                  <p className="text-xs text-muted-foreground">{t("No conversations yet")}</p>
                  <Button asChild variant="outline" size="sm" className="mt-2">
                    <Link to="/app/friends">{t("Start a chat from your friends list")}</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-1">
                  {recentThreads.map((thread) => (
                    <Link
                      key={thread.conversationId}
                      to="/app/messages/$conversationId"
                      params={{ conversationId: thread.conversationId }}
                      className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-accent/60"
                    >
                      <Avatar
                        name={thread.peer.display_name || thread.peer.username}
                        url={thread.peer.avatar_url}
                        size={36}
                        showPresence
                        online={Date.now() - new Date(thread.peer.last_seen_at).getTime() < 180000}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {thread.peer.display_name || thread.peer.username}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {thread.lastMessage || `@${thread.peer.username}`}
                        </p>
                      </div>
                      <div className="shrink-0 text-end">
                        <p className="text-[10px] text-muted-foreground">
                          {thread.lastMessageAt ? formatMessageTime(thread.lastMessageAt) : ""}
                        </p>
                        {thread.unread > 0 && (
                          <span className="mt-1 inline-grid min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
                            {thread.unread}
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">{t("Prompts")}</h2>
                <Link
                  to="/app/prompts"
                  search={{}}
                  className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  {t("Prompts")} <ArrowUpRight className="size-3" />
                </Link>
              </div>
              {recentPrompts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center">
                  <p className="text-xs text-muted-foreground">{t("No prompts yet")}</p>
                  <Button asChild size="sm" className="mt-2">
                    <Link to="/app/prompts" search={{}}>
                      {t("Write your first prompt")}
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {recentPrompts.map((prompt) => (
                    <Link
                      key={prompt.id}
                      to="/app/prompts"
                      search={{ prompt: prompt.id }}
                      className="rounded-xl border border-border bg-panel p-3 transition-colors hover:border-foreground/25"
                    >
                      <div className="flex items-center gap-1.5">
                        <BookOpen className="size-3.5 text-muted-foreground" />
                        <p className="min-w-0 flex-1 truncate text-xs font-medium">
                          {prompt.title}
                        </p>
                        {prompt.is_favorite && <span className="text-[10px]">★</span>}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-muted-foreground">
                        {prompt.description || prompt.content}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-3 text-sm font-semibold">{t("Quick actions")}</h2>
              <div className="grid gap-1.5">
                <Link
                  to="/app/friends"
                  className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-xs hover:bg-accent/60"
                >
                  <Users className="size-4" /> {t("Add friend")}
                </Link>
                <Link
                  to="/app/saved"
                  className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-xs hover:bg-accent/60"
                >
                  <Bookmark className="size-4" /> {t("Saved messages")} ({saved.length})
                </Link>
                <Link
                  to="/app/files"
                  className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-xs hover:bg-accent/60"
                >
                  <Files className="size-4" /> {t("Browse files")} ({files.length})
                </Link>
                <Link
                  to="/app/search"
                  className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2 text-xs hover:bg-accent/60"
                >
                  <Sparkles className="size-4" /> {t("Search NEXUS")}
                </Link>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-2 text-sm font-semibold">{t("Storage")}</h2>
              <p className="text-[11px] text-muted-foreground">{t("Storage used")}</p>
              <p className="mt-1 text-lg font-semibold">{(storage / 1024 / 1024).toFixed(1)} MB</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-foreground"
                  style={{ width: `${Math.min(100, (storage / (1024 * 1024 * 1024)) * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {files.length} {t("Attachments")}
              </p>
            </section>

            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="mb-2 text-sm font-semibold">{t("Notifications")}</h2>
              {notifications.length === 0 ? (
                <p className="text-[11px] text-muted-foreground">{t("No notifications")}</p>
              ) : (
                <div className="space-y-1.5">
                  {notifications.slice(0, 3).map((notification) => (
                    <div key={notification.id} className="rounded-lg bg-panel p-2">
                      <p className="text-[11px] font-medium">{notification.title}</p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {notification.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
