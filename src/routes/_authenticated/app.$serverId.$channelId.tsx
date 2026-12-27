import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import {
  channelsQuery,
  messagePageQuery,
  profileQuery,
  useChannelRealtime,
} from "@/hooks/use-chat";
import { MessageBoard } from "@/components/chat/message-board";
export const Route = createFileRoute("/_authenticated/app/$serverId/$channelId")({
  head: () => ({
    meta: [
      { title: "القناة — نبض" },
      { name: "description", content: "محادثات مجتمعك في نبض." },
      { property: "og:title", content: "القناة — نبض" },
      { property: "og:description", content: "محادثات مجتمعك في نبض." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const channels = await context.queryClient.ensureQueryData(channelsQuery(params.serverId));
    if (!channels.some((c) => c.id === params.channelId)) throw notFound();
    await context.queryClient.ensureQueryData(messagePageQuery(params.channelId));
  },
  notFoundComponent: () => <div className="p-8">القناة غير موجودة.</div>,
  errorComponent: () => <div className="p-8">تعذّر تحميل الرسائل.</div>,
  component: ChannelView,
});
function ChannelView() {
  const { serverId, channelId } = Route.useParams();
  const { data: channels } = useSuspenseQuery(channelsQuery(serverId));
  const { data: me } = useSuspenseQuery(profileQuery());
  useChannelRealtime(channelId);
  return (
    <MessageBoard
      key={channelId}
      roomId={channelId}
      title={`# ${channels.find((c) => c.id === channelId)?.name ?? "قناة"}`}
      userId={me.id}
    />
  );
}
