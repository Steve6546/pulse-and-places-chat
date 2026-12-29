import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { Menu, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavRail } from "@/components/layout/nav-rail";
import { SidebarRouter } from "@/components/layout/sidebar";
import { PresenceProvider } from "@/components/nexus/presence";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  friendshipsQuery,
  invitesQuery,
  notificationsQuery,
  profileQuery,
  schemaReadyQuery,
  serversQuery,
  threadsQuery,
  useInboxRealtime,
} from "@/hooks/use-chat";
import { touchPresence } from "@/lib/chat-api";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({
    meta: [
      { title: "NEXUS" },
      { name: "description", content: "Real-time messaging, servers, prompts and kanban." },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(profileQuery()),
      context.queryClient.ensureQueryData(serversQuery()),
      context.queryClient.ensureQueryData(threadsQuery()),
      context.queryClient.ensureQueryData(notificationsQuery()),
      context.queryClient.ensureQueryData(invitesQuery()),
      context.queryClient.ensureQueryData(friendshipsQuery()),
    ]),
  component: AppShell,
});

function SchemaBanner() {
  const t = useT();
  const { data: ready } = useQuery(schemaReadyQuery());
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("nexus.schema-dismissed") === "1";
  });
  if (ready !== false || dismissed) return null;
  return (
    <div className="flex items-start gap-3 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-warning">{t("Database upgrade required")}</p>
        <p className="mt-0.5 text-muted-foreground">
          {t("Some NEXUS features need the 0004 migration. Core chat keeps working.")}
        </p>
      </div>
      <button
        aria-label={t("Dismiss")}
        className="rounded p-1 text-muted-foreground hover:text-foreground"
        onClick={() => {
          window.localStorage.setItem("nexus.schema-dismissed", "1");
          setDismissed(true);
        }}
      >
        <X className="size-4" />
      </button>
    </div>
  );
}

function MobileBar({ title, onMenu }: { title: string; onMenu: () => void }) {
  const t = useT();
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-panel px-3 md:hidden">
      <button
        onClick={onMenu}
        className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
        aria-label={t("Menu")}
      >
        <Menu className="size-5" />
      </button>
      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</p>
      <Link
        to="/app/search"
        className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
        aria-label={t("Search")}
      >
        <Search className="size-4" />
      </Link>
    </header>
  );
}

function titleForPath(pathname: string, t: (key: string) => string): string {
  if (pathname === "/app") return t("Home");
  if (pathname.startsWith("/app/messages")) return t("Messages");
  if (pathname.startsWith("/app/friends")) return t("Friends");
  if (pathname.startsWith("/app/prompts")) return t("Prompts");
  if (pathname.startsWith("/app/saved")) return t("Saved");
  if (pathname.startsWith("/app/files")) return t("Files");
  if (pathname.startsWith("/app/search")) return t("Search");
  if (pathname.startsWith("/app/settings")) return t("Settings");
  if (pathname.startsWith("/app/servers")) return t("Servers");
  if (pathname.startsWith("/app/u/")) return t("Profile");
  return "NEXUS";
}

function AppShell() {
  const t = useT();
  const { data: me } = useSuspenseQuery(profileQuery());
  const { data: servers } = useSuspenseQuery(serversQuery());
  const { data: threads } = useSuspenseQuery(threadsQuery());
  const { data: notifications } = useSuspenseQuery(notificationsQuery());
  const { data: invites } = useSuspenseQuery(invitesQuery());
  const { data: friendships } = useSuspenseQuery(friendshipsQuery());
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  useInboxRealtime(me.id);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    setDrawer(false);
  }, [pathname]);

  useEffect(() => {
    void touchPresence();
    const interval = setInterval(() => void touchPresence(), 60_000);
    return () => clearInterval(interval);
  }, []);

  const dmUnread = threads.reduce((sum, thread) => sum + thread.unread, 0);
  const friendRequests = friendships.filter(
    (friendship) => friendship.status === "pending" && friendship.recipient_id === me.id,
  ).length;
  const notificationUnread =
    notifications.filter(
      (notification) => !notification.read_at && notification.type !== "server_invite",
    ).length + invites.length;
  const activeServerId = pathname.match(/^\/app\/servers\/([^/]+)/)?.[1] ?? null;
  const hasSidebar = pathname.startsWith("/app/messages") || pathname.startsWith("/app/servers");

  return (
    <PresenceProvider me={{ id: me.id, name: me.display_name || me.username }}>
      <TooltipProvider delayDuration={200}>
        <div
          className="app-grid"
          data-drawer={drawer ? "true" : "false"}
          data-sidebar={hasSidebar ? "true" : "false"}
        >
          <NavRail
            servers={servers}
            me={me}
            activeServerId={activeServerId}
            pathname={pathname}
            dmUnread={dmUnread}
            friendRequests={friendRequests}
            notificationUnread={notificationUnread}
          />
          {hasSidebar && <SidebarRouter pathname={pathname} onClose={() => setDrawer(false)} />}
          <div className="flex min-h-0 min-w-0 flex-col bg-background">
            <MobileBar title={titleForPath(pathname, t)} onMenu={() => setDrawer(true)} />
            <SchemaBanner />
            <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
              <Outlet />
            </div>
          </div>
        </div>
        {drawer && (
          <button
            className="fixed inset-0 z-30 bg-black/60 md:hidden"
            aria-label={t("Close")}
            onClick={() => setDrawer(false)}
          />
        )}
      </TooltipProvider>
    </PresenceProvider>
  );
}
