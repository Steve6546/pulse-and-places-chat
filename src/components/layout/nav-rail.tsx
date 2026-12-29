import { Link } from "@tanstack/react-router";
import { Home, MessageSquare, Settings, Users } from "lucide-react";
import type { Profile, ServerRow } from "@/lib/nexus-types";
import { Avatar } from "@/components/nexus/avatar";
import { CreateServerDialog } from "@/components/nexus/server-dialog";
import { NotificationsMenu } from "@/components/nexus/notifications-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

function RailLink({
  to,
  label,
  active,
  badge,
  children,
}: {
  to: string;
  label: string;
  active: boolean;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={to}
          aria-label={label}
          className={cn(
            "group relative grid size-11 place-items-center rounded-xl text-muted-foreground transition-all hover:rounded-lg hover:bg-accent hover:text-foreground",
            active && "bg-elevated text-foreground",
          )}
        >
          <span
            className={cn(
              "rail-indicator",
              active ? "h-6 opacity-100" : "h-0 opacity-0 group-hover:h-3 group-hover:opacity-70",
            )}
          />
          {children}
          {badge ? (
            <span className="absolute -end-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
              {badge > 99 ? "99+" : badge}
            </span>
          ) : null}
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export function NavRail({
  servers,
  me,
  activeServerId,
  pathname,
  dmUnread,
  friendRequests,
  notificationUnread,
}: {
  servers: ServerRow[];
  me: Profile;
  activeServerId: string | null;
  pathname: string;
  dmUnread: number;
  friendRequests: number;
  notificationUnread: number;
}) {
  const t = useT();
  return (
    <nav className="app-rail flex h-full flex-col items-center gap-1.5 border-e border-border bg-rail px-2.5 py-3">
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            to="/app"
            aria-label="NEXUS"
            className="mb-1 grid size-11 place-items-center rounded-xl bg-foreground text-base font-black text-background"
          >
            N
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right">NEXUS</TooltipContent>
      </Tooltip>

      <RailLink to="/app" label={t("Home")} active={pathname === "/app"}>
        <Home className="size-5" />
      </RailLink>
      <RailLink
        to="/app/messages"
        label={t("Messages")}
        active={pathname.startsWith("/app/messages")}
        badge={dmUnread}
      >
        <MessageSquare className="size-5" />
      </RailLink>
      <RailLink
        to="/app/friends"
        label={t("Friends")}
        active={pathname.startsWith("/app/friends")}
        badge={friendRequests}
      >
        <Users className="size-5" />
      </RailLink>

      <div className="my-2 h-px w-8 bg-border" />

      <div className="nexus-scroll flex w-full flex-col items-center gap-2 overflow-y-auto">
        {servers.map((server) => {
          const active = activeServerId === server.id;
          return (
            <Tooltip key={server.id}>
              <TooltipTrigger asChild>
                <Link
                  to="/app/servers/$serverId"
                  params={{ serverId: server.id }}
                  aria-label={server.name}
                  className={cn(
                    "group relative transition-all",
                    active ? "rounded-lg" : "rounded-2xl hover:rounded-lg",
                  )}
                >
                  <span
                    className={cn(
                      "rail-indicator",
                      active
                        ? "h-7 opacity-100"
                        : "h-0 opacity-0 group-hover:h-3 group-hover:opacity-70",
                    )}
                  />
                  <Avatar
                    name={server.name}
                    url={server.icon_url}
                    size={44}
                    rounded={active ? "xl" : "2xl"}
                    className={cn(
                      "border border-transparent transition-all group-hover:border-foreground/20",
                      active && "border-foreground/30",
                    )}
                  />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">{server.name}</TooltipContent>
            </Tooltip>
          );
        })}
        <CreateServerDialog />
      </div>

      <div className="mt-auto flex flex-col items-center gap-1 pt-2">
        <NotificationsMenu unreadCount={notificationUnread} />
        <RailLink to="/app/settings" label={t("Settings")} active={false}>
          <Settings className="size-5" />
        </RailLink>
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              to="/app/u/$userId"
              params={{ userId: me.id }}
              aria-label={t("Profile")}
              className="mt-1 rounded-full ring-2 ring-transparent transition-all hover:ring-foreground/30"
            >
              <Avatar
                name={me.display_name || me.username}
                url={me.avatar_url}
                size={36}
                showPresence
                online
              />
            </Link>
          </TooltipTrigger>
          <TooltipContent side="right">{me.display_name || me.username}</TooltipContent>
        </Tooltip>
      </div>
    </nav>
  );
}
