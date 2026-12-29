import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Bell, Check, Server, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { invitesQuery, notificationsQuery } from "@/hooks/use-chat";
import {
  acceptInvite,
  declineInvite,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/chat-api";
import { useT } from "@/lib/i18n";
import { formatMessageTime } from "@/lib/format";

export function NotificationsMenu({ unreadCount }: { unreadCount: number }) {
  const { data: invites } = useSuspenseQuery(invitesQuery());
  const { data: notifications } = useSuspenseQuery(notificationsQuery());
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const t = useT();
  const items = notifications.filter((notification) => notification.type !== "server_invite");

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["invites"] });
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    void queryClient.invalidateQueries({ queryKey: ["servers"] });
  };

  const accept = useMutation({
    mutationFn: acceptInvite,
    onSuccess: async (serverId) => {
      refresh();
      toast.success(t("Invite accepted"));
      void navigate({ to: "/app/servers/$serverId", params: { serverId } });
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const decline = useMutation({
    mutationFn: declineInvite,
    onSuccess: () => {
      refresh();
      toast.success(t("Invite declined"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const markRead = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: refresh,
  });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="relative grid size-11 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          aria-label={t("Notifications")}
        >
          <Bell className="size-5" />
          {unreadCount > 0 && (
            <span className="absolute end-1 top-1 grid min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent side="right" align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-semibold">{t("Notifications")}</span>
          <button
            className="text-xs text-muted-foreground hover:text-foreground"
            onClick={() => markRead.mutate()}
          >
            {t("Mark all read")}
          </button>
        </div>
        <div className="nexus-scroll max-h-[420px] overflow-y-auto p-2">
          {invites.length === 0 && items.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">{t("No notifications")}</p>
          )}
          {invites.map((invite) => (
            <div key={invite.id} className="rounded-xl border border-border bg-card p-3">
              <div className="flex items-start gap-3">
                <Avatar
                  name={invite.server?.name ?? "NEXUS"}
                  url={invite.server?.icon_url}
                  size={36}
                  rounded="xl"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{invite.server?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("Invitation to join")} · @{invite.inviter?.username}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  className="h-8 flex-1"
                  onClick={() => accept.mutate(invite.id)}
                  disabled={accept.isPending}
                >
                  <Check className="size-3.5" /> {t("Accept")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 flex-1"
                  onClick={() => decline.mutate(invite.id)}
                  disabled={decline.isPending}
                >
                  <X className="size-3.5" /> {t("Decline")}
                </Button>
              </div>
            </div>
          ))}
          {items.map((notification) => (
            <button
              key={notification.id}
              className="flex w-full items-start gap-3 rounded-xl p-3 text-start transition-colors hover:bg-accent/60"
              onClick={() => {
                if (!notification.read_at) {
                  void markNotificationRead(notification.id).then(refresh);
                }
                const data = notification.data as { server_id?: string; prompt_id?: string };
                if (data.server_id) {
                  void navigate({
                    to: "/app/servers/$serverId",
                    params: { serverId: data.server_id },
                  });
                } else if (data.prompt_id) {
                  void navigate({ to: "/app/prompts", search: {} });
                }
              }}
            >
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-elevated">
                <Server className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{notification.title}</span>
                  {!notification.read_at && (
                    <span className="size-1.5 rounded-full bg-foreground" />
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {notification.body}
                </span>
                <span className="mt-1 block text-[10px] text-muted-foreground/70">
                  {formatMessageTime(notification.created_at)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
