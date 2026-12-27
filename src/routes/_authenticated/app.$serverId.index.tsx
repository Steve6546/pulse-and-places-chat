import { createFileRoute, redirect } from "@tanstack/react-router";
import { channelsQuery } from "@/hooks/use-chat";

export const Route = createFileRoute("/_authenticated/app/$serverId/")({
  loader: async ({ context, params }) => {
    const channels = await context.queryClient.ensureQueryData(channelsQuery(params.serverId));
    const first = channels[0];
    if (first)
      throw redirect({
        to: "/app/$serverId/$channelId",
        params: { serverId: params.serverId, channelId: first.id },
        replace: true,
      });
  },
  component: () => (
    <div className="grid flex-1 place-items-center text-muted-foreground">لا توجد قنوات بعد.</div>
  ),
});
