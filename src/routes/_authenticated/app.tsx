import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useParams } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ServerDialog } from "@/components/chat/server-dialog";
import { UserAvatar } from "@/components/chat/user-avatar";
import { profileQuery, serversQuery, useInboxRealtime } from "@/hooks/use-chat";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({
    meta: [
      { title: "نبض" },
      { name: "description", content: "سيرفراتك وقنواتك ومحادثاتك." },
      { property: "og:title", content: "نبض" },
      { property: "og:description", content: "سيرفراتك وقنواتك ومحادثاتك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(serversQuery()),
      context.queryClient.ensureQueryData(profileQuery()),
    ]),
  component: AppShell,
});

function RailItem({
  label,
  active,
  children,
}: {
  label: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="group relative flex w-full justify-center">
          <span
            className={cn(
              "absolute start-0 top-1/2 w-1 -translate-y-1/2 rounded-e-full bg-gradient-brand transition-all",
              active ? "h-9" : "h-0 group-hover:h-5",
            )}
          />
          {children}
        </div>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}

function AppShell() {
  const { data: servers } = useSuspenseQuery(serversQuery());
  const { data: me } = useSuspenseQuery(profileQuery());
  const params = useParams({ strict: false });
  useInboxRealtime(me.id);

  return (
    <TooltipProvider delayDuration={150}>
      <div className="app-layout">
        <nav className="server-rail">
          <RailItem label="الرئيسية" active={!params.serverId}>
            <Link
              to="/app"
              className={cn(
                "server-rail-item",
                !params.serverId && "bg-gradient-brand shadow-glow animate-glow-pulse",
              )}
              aria-label="الرئيسية"
            >
              <MessageCircle className="size-5" />
            </Link>
          </RailItem>
          <div className="server-rail-divider" />
          {servers.map((s, i) => {
            const active = params.serverId === s.id;
            const hue = (i * 47) % 360;
            return (
              <RailItem key={s.id} label={s.name} active={active}>
                <Link
                  to="/app/$serverId"
                  params={{ serverId: s.id }}
                  aria-label={s.name}
                  className={cn(
                    "server-rail-item overflow-hidden text-sm font-semibold",
                    active
                      ? "text-primary-foreground animate-glow-pulse"
                      : "bg-muted text-foreground",
                  )}
                  style={
                    active
                      ? {
                          background: `linear-gradient(135deg, oklch(0.66 0.20 ${hue}), oklch(0.72 0.16 ${hue + 40}))`,
                        }
                      : undefined
                  }
                >
                  {s.icon_url ? (
                    <img
                      src={s.icon_url}
                      alt=""
                      width={48}
                      height={48}
                      className="server-rail-icon size-full object-cover"
                    />
                  ) : (
                    <span className="server-rail-initials grid size-full place-items-center bg-gradient-brand text-xs">
                      {initials(s.name)}
                    </span>
                  )}
                </Link>
              </RailItem>
            );
          })}
          <ServerDialog />
          <div className="mt-auto pt-2">
            <RailItem label="الملف الشخصي" active={false}>
              <Link
                to="/profile"
                aria-label="الملف الشخصي"
                className="server-rail-profile relative"
              >
                <UserAvatar
                  name={me.display_name || me.username}
                  url={me.avatar_url}
                  className="server-rail-profile-avatar size-11 avatar-glow hover-scale"
                />
                <span className="server-rail-profile-online" />
              </Link>
            </RailItem>
          </div>
        </nav>
        <div className="chat-container">
          <Outlet />
        </div>
      </div>
    </TooltipProvider>
  );
}
