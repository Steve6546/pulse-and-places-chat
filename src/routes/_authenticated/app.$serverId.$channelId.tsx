import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { Hash, SendHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageItem } from "@/components/chat/message-item";
import { channelsQuery, messagesQuery, profileQuery, useChannelRealtime } from "@/hooks/use-chat";
import { deleteMessage, sendMessage, type Message } from "@/lib/chat-api";

const GROUP_WINDOW_MS = 5 * 60 * 1000;

export const Route = createFileRoute("/_authenticated/app/$serverId/$channelId")({
  loader: async ({ context, params }) => {
    const channels = await context.queryClient.ensureQueryData(channelsQuery(params.serverId));
    if (!channels.some((c) => c.id === params.channelId)) throw notFound();
    await context.queryClient.ensureQueryData(messagesQuery(params.channelId));
  },
  notFoundComponent: () => <div className="grid flex-1 place-items-center text-muted-foreground">القناة غير موجودة.</div>,
  errorComponent: () => <div className="grid flex-1 place-items-center text-muted-foreground">تعذّر تحميل الرسائل.</div>,
  component: ChannelView,
});

function ChannelView() {
  const { serverId, channelId } = Route.useParams();
  const { data: channels } = useSuspenseQuery(channelsQuery(serverId));
  const { data: messages } = useSuspenseQuery(messagesQuery(channelId));
  const { data: me } = useSuspenseQuery(profileQuery());
  const channel = channels.find((c) => c.id === channelId);
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useChannelRealtime(channelId);

  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, channelId]);

  const send = useMutation({
    mutationFn: (v: { content: string; reply: string | null }) => sendMessage(channelId, v.content, v.reply),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["messages", channelId] }),
    onError: (_e, v) => { setText(v.content); toast.error("لم تُرسل الرسالة"); },
  });
  const remove = useMutation({
    mutationFn: (m: Message) => deleteMessage(m.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["messages", channelId] }),
  });

  function submit() {
    const content = text.trim();
    if (!content) return;
    send.mutate({ content, reply: replyTo?.id ?? null });
    setText("");
    setReplyTo(null);
  }
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
        <Hash className="size-5 text-muted-foreground" />
        <h1 className="font-semibold">{channel?.name}</h1>
        {channel?.topic && <span className="truncate border-s ps-3 text-sm text-muted-foreground">{channel.topic}</span>}
      </header>
      <div className="scrollbar-thin flex-1 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <div className="px-4 pt-10">
            <div className="grid size-16 place-items-center rounded-full bg-muted"><Hash className="size-8" /></div>
            <h2 className="mt-4 text-2xl font-bold">مرحباً بك في #{channel?.name}</h2>
            <p className="text-muted-foreground">هذه بداية القناة. اكتب أول رسالة!</p>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const grouped = !!prev && prev.author_id === m.author_id && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < GROUP_WINDOW_MS;
          return (
            <MessageItem key={m.id} message={m} grouped={grouped} replyTo={m.reply_to_id ? byId.get(m.reply_to_id) : undefined}
              isMine={m.author_id === me.id}
              onReply={(msg) => { setReplyTo(msg); inputRef.current?.focus(); }}
              onDelete={(msg) => remove.mutate(msg)} />
          );
        })}
        <div ref={bottomRef} />
      </div>
      <div className="px-4 pb-4">
        {replyTo && (
          <div className="flex items-center justify-between rounded-t-xl bg-muted px-4 py-2 text-sm">
            <span className="truncate">الرد على <b>{replyTo.author?.display_name}</b>: <span className="text-muted-foreground">{replyTo.content}</span></span>
            <button aria-label="إلغاء الرد" onClick={() => setReplyTo(null)}><X className="size-4" /></button>
          </div>
        )}
        <div className="flex items-end gap-2 rounded-xl bg-secondary p-2">
          <Textarea ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} rows={1} maxLength={8000}
            placeholder={`أرسل رسالة إلى #${channel?.name ?? ""}`} aria-label="الرسالة"
            className="max-h-48 min-h-10 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0" />
          <Button size="icon" aria-label="إرسال" onClick={submit} disabled={!text.trim()} className="shrink-0 bg-gradient-brand">
            <SendHorizontal className="size-4 rtl:-scale-x-100" />
          </Button>
        </div>
      </div>
    </>
  );
}
