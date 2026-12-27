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
              "absolute start-0 top-1/2 w-1 -translate-y-1/2 rounded-e-full bg-foreground transition-all",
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
      <div className="flex h-dvh overflow-hidden bg-background">
        <nav
          aria-label="السيرفرات"
          className="scrollbar-thin flex w-[72px] shrink-0 flex-col items-center gap-3 overflow-y-auto border-e bg-rail py-4"
        >
          <RailItem label="الرئيسية" active={!params.serverId}>
            <Link
              to="/app"
              className={cn(
                "grid size-12 place-items-center rounded-lg bg-muted transition-all duration-200 hover:rounded-lg hover:bg-gradient-brand",
                !params.serverId && "rounded-lg bg-gradient-brand",
              )}
              aria-label="الرئيسية"
            >
              <MessageCircle className="size-5" />
            </Link>
          </RailItem>
          <div className="h-px w-8 bg-border" />
          {servers.map((s) => {
            const active = params.serverId === s.id;
            return (
              <RailItem key={s.id} label={s.name} active={active}>
                <Link
                  to="/app/$serverId"
                  params={{ serverId: s.id }}
                  aria-label={s.name}
                  className={cn(
                    "grid size-12 place-items-center overflow-hidden rounded-lg bg-muted text-sm font-semibold transition-all duration-200 hover:rounded-lg hover:bg-primary hover:text-primary-foreground",
                    active && "rounded-lg bg-primary text-primary-foreground",
                  )}
                >
                  {s.icon_url ? (
                    <img
                      src={s.icon_url}
                      alt=""
                      width={48}
                      height={48}
                      className="size-full object-cover"
                    />
                  ) : (
                    initials(s.name)
                  )}
                </Link>
              </RailItem>
            );
          })}
          <ServerDialog />
          <div className="mt-auto pt-2">
            <RailItem label="الملف الشخصي" active={false}>
              <Link to="/profile" aria-label="الملف الشخصي" className="relative">
                <UserAvatar
                  name={me.display_name || me.username}
                  url={me.avatar_url}
                  className="size-11"
                />
                <span className="absolute -bottom-0.5 -end-0.5 size-3.5 rounded-full border-2 border-rail bg-success" />
              </Link>
            </RailItem>
          </div>
        </nav>
        <div className="flex min-w-0 flex-1">
          <Outlet />
        </div>
      </div>
    </TooltipProvider>
  );
}
