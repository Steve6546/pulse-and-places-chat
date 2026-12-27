import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { conversationsQuery, messagePageQuery, profileQuery } from "@/hooks/use-chat";
import { MessageBoard } from "@/components/chat/message-board";
export const Route = createFileRoute("/_authenticated/app/direct/$conversationId")({
  head: () => ({
    meta: [
      { title: "محادثة خاصة — نبض" },
      { name: "description", content: "محادثة مباشرة خاصة بين الأصدقاء." },
      { property: "og:title", content: "محادثة خاصة — نبض" },
      { property: "og:description", content: "محادثة مباشرة خاصة بين الأصدقاء." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const conversations = await context.queryClient.ensureQueryData(conversationsQuery());
    if (!conversations.some((c) => c.id === params.conversationId)) throw notFound();
    await context.queryClient.ensureQueryData(
      messagePageQuery(params.conversationId, undefined, true),
    );
  },
  errorComponent: () => <div className="p-8">تعذّر تحميل المحادثة.</div>,
  notFoundComponent: () => <div className="p-8">المحادثة غير موجودة أو ليست لك.</div>,
  component: DirectView,
});
function DirectView() {
  const { conversationId } = Route.useParams();
  const { data: me } = useSuspenseQuery(profileQuery());
  const { data: conversations } = useSuspenseQuery(conversationsQuery());
  const peer = conversations.find((c) => c.id === conversationId)?.peer;
  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <Link
        to="/app"
        className="flex items-center gap-2 border-b bg-panel px-5 py-3 text-xs text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
      >
        <ArrowRight className="size-4" /> العودة إلى الأصدقاء
      </Link>
      <MessageBoard
        key={conversationId}
        roomId={conversationId}
        title={peer?.display_name || peer?.username || "صديق"}
        userId={me.id}
        direct
      />
    </section>
  );
}
