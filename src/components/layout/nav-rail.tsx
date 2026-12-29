import { Link, useNavigate } from "@tanstack/react-router";
import { Home, LogOut, MessageSquare, Settings, UserRound, Users } from "lucide-react";
import type { Profile, ServerRow } from "@/lib/nexus-types";
import { Avatar } from "@/components/nexus/avatar";
import { CreateServerDialog } from "@/components/nexus/server-dialog";
import { NotificationsMenu } from "@/components/nexus/notifications-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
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
  const navigate = useNavigate();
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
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
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="left" className="w-52">
            <DropdownMenuItem asChild>
              <Link to="/app/u/$userId" params={{ userId: me.id }}>
                <UserRound className="size-4" /> {t("Profile")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/app/settings">
                <Settings className="size-4" /> {t("Settings")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                void supabase.auth.signOut().then(() => navigate({ to: "/auth", replace: true }));
              }}
            >
              <LogOut className="size-4" /> {t("Sign out")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
}
