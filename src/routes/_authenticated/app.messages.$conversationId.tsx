import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChatRoom } from "@/components/chat/chat-room";
import { Button } from "@/components/ui/button";
import { threadsQuery } from "@/hooks/use-chat";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/app/messages/$conversationId")({
  component: DirectChatPage,
});

function DirectChatPage() {
  const t = useT();
  const { conversationId } = Route.useParams();
  const { data: threads } = useSuspenseQuery(threadsQuery());
  const thread = threads.find((entry) => entry.conversationId === conversationId);

  if (!thread) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div>
          <p className="text-sm text-muted-foreground">{t("No conversations yet")}</p>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link to="/app/messages">{t("Messages")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ChatRoom
      roomId={conversationId}
      direct
      title={thread.peer.display_name || thread.peer.username}
      peer={thread.peer}
    />
  );
}
