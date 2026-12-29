import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { channelsQuery } from "@/hooks/use-chat";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/app/servers/$serverId/")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(channelsQuery(params.serverId)),
  component: ServerIndex,
});

function ServerIndex() {
  const t = useT();
  const { serverId } = Route.useParams();
  const { data: channels } = useSuspenseQuery(channelsQuery(serverId));
  const navigate = useNavigate();

  useEffect(() => {
    const first = channels[0];
    if (first) {
      void navigate({
        to: "/app/servers/$serverId/$channelId",
        params: { serverId, channelId: first.id },
        replace: true,
      });
    }
  }, [channels, navigate, serverId]);

  if (channels.length > 0) return null;

  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div>
        <Hash className="mx-auto mb-3 size-7 text-muted-foreground" />
        <p className="text-sm font-medium">{t("No channels yet")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("Add a channel to get started")}</p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <a href="#new-channel">{t("Create channel")}</a>
        </Button>
      </div>
    </div>
  );
}
