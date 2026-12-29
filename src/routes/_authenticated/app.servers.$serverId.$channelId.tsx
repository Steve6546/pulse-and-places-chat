import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChatRoom } from "@/components/chat/chat-room";
import { ChannelDialog } from "@/components/chat/channel-dialog";
import { KanbanBoard } from "@/components/chat/kanban-board";
import { Button } from "@/components/ui/button";
import { channelsQuery, membersQuery, profileQuery, serverQuery } from "@/hooks/use-chat";
import { myPermissions } from "@/lib/chat-api";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/app/servers/$serverId/$channelId")({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(serverQuery(params.serverId)),
      context.queryClient.ensureQueryData(channelsQuery(params.serverId)),
      context.queryClient.ensureQueryData(membersQuery(params.serverId)),
      context.queryClient.ensureQueryData(profileQuery()),
    ]),
  component: ChannelPage,
});

function ChannelPage() {
  const t = useT();
  const { serverId, channelId } = Route.useParams();
  const { data: server } = useSuspenseQuery(serverQuery(serverId));
  const { data: channels } = useSuspenseQuery(channelsQuery(serverId));
  const { data: members } = useSuspenseQuery(membersQuery(serverId));
  const { data: me } = useSuspenseQuery(profileQuery());
  const { data: permissions } = useQuery({
    queryKey: ["permissions", serverId, server?.owner_id],
    queryFn: () => myPermissions(serverId, server?.owner_id ?? ""),
    enabled: Boolean(server),
  });
  const [manageOpen, setManageOpen] = useState(false);
  const channel = channels.find((entry) => entry.id === channelId);

  if (!server) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div>
          <p className="text-sm font-medium">{t("You are not a member")}</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link to="/app">{t("Home")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div>
          <p className="text-sm font-medium">{t("No channels yet")}</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link to="/app/servers/$serverId" params={{ serverId }}>
              {t("Channels")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const canManage = Boolean(permissions?.manage_channels);
  const canSend = Boolean(permissions?.send_messages);

  if (channel.kind === "kanban") {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold">{channel.name}</h1>
            <p className="truncate text-[11px] text-muted-foreground">
              {channel.topic || t("Kanban board")}
            </p>
          </div>
          {canManage && (
            <Button size="sm" variant="outline" onClick={() => setManageOpen(true)}>
              {t("Edit channel")}
            </Button>
          )}
        </div>
        <div className="min-h-0 flex-1">
          <KanbanBoard channelId={channel.id} members={members} canManage={canSend} />
        </div>
        <ChannelDialog
          serverId={serverId}
          open={manageOpen}
          onOpenChange={setManageOpen}
          position={channels.length}
          channel={channel}
        />
      </div>
    );
  }

  return (
    <>
      <ChatRoom
        roomId={channel.id}
        direct={false}
        title={channel.name}
        subtitle={channel.topic || `${members.length} ${t("Members")}`}
        channelKind={channel.kind}
        isPrivate={channel.is_private}
        members={members}
        canManage={Boolean(permissions?.manage_messages)}
        onManage={canManage ? () => setManageOpen(true) : undefined}
      />
      <ChannelDialog
        serverId={serverId}
        open={manageOpen}
        onOpenChange={setManageOpen}
        position={channels.length}
        channel={channel}
      />
    </>
  );
}
