import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SendHorizontal, X, Hash, LockKeyhole } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageItem } from "@/components/chat/message-item";
import { messagePageQuery } from "@/hooks/use-chat";
import {
  deleteMessage,
  deleteDirectMessage,
  sendMessage,
  sendDirectMessage,
  type Message,
  type MessageCursor,
} from "@/lib/chat-api";
import { validateMessage } from "@/lib/message-rules";

export function MessageBoard({
  roomId,
  title,
  userId,
  direct = false,
}: {
  roomId: string;
  title: string;
  userId: string;
  direct?: boolean;
}) {
  const [cursor, setCursor] = useState<MessageCursor>();
  const history = useQuery(messagePageQuery(roomId, cursor, direct));
  const messages = history.data ?? [];
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [reply, setReply] = useState<Message | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!cursor) bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length, cursor]);
  const send = useMutation({
    mutationFn: (v: { content: string; reply: string | null }) =>
      direct ? sendDirectMessage(roomId, v.content) : sendMessage(roomId, v.content, v.reply),
    onSuccess: (_data, v) => {
      setText((current) => (current.trim() === v.content ? "" : current));
      setReply(null);
      setCursor(undefined);
      void queryClient.invalidateQueries({ queryKey: ["messages", roomId] });
    },
    onError: () => toast.error("لم تُرسل الرسالة، النص محفوظ في خانة الكتابة"),
  });
  const remove = useMutation({
    mutationFn: (m: Message) => (direct ? deleteDirectMessage(m.id) : deleteMessage(m.id)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["messages", roomId] }),
    onError: () => toast.error("تعذّر حذف الرسالة"),
  });
  function submit() {
    if (send.isPending) return;
    const content = text.trim();
    const error = validateMessage(content);
    if (error) {
      toast.error(error);
      return;
    }
    send.mutate({ content, reply: reply?.id ?? null });
  }
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }
  return (
    <>
      <header className="flex min-h-16 shrink-0 items-center gap-3 border-b bg-card/40 px-5">
        {direct ? (
          <LockKeyhole className="size-5 text-primary" />
        ) : (
          <Hash className="size-5 text-primary" />
        )}
        <div className="min-w-0">
          <h1 className="truncate font-semibold">{title}</h1>
          <p className="text-xs text-muted-foreground">
            {direct ? "محادثة خاصة بينكما" : "مساحة للأفكار والمحادثات"}
          </p>
        </div>
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto pb-6" aria-label="سجل الرسائل">
        <div className="flex justify-center gap-2 p-4">
          {messages.length === 40 && (
            <Button
              variant="outline"
              size="sm"
              disabled={history.isFetching}
              onClick={() => {
                const oldest = messages[0];
                if (oldest) setCursor({ time: oldest.created_at, id: oldest.id });
              }}
            >
              رسائل أقدم
            </Button>
          )}
          {cursor && (
            <Button variant="outline" size="sm" onClick={() => setCursor(undefined)}>
              أحدث الرسائل
            </Button>
          )}
        </div>
        {history.isPending ? (
          <p className="p-6 text-muted-foreground">جارٍ تحميل الرسائل…</p>
        ) : history.isError ? (
          <div className="p-6">
            <p>تعذّر تحميل الرسائل</p>
            <Button variant="outline" onClick={() => void history.refetch()}>
              إعادة المحاولة
            </Button>
          </div>
        ) : messages.length === 0 ? (
          <div className="m-5 border border-dashed bg-card p-8">
            <h2 className="text-xl font-bold">
              {cursor ? "لا توجد رسائل أقدم" : "كل محادثة جميلة تبدأ بكلمة"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {cursor
                ? "يمكنك العودة إلى أحدث الرسائل."
                : "اكتب أول رسالة. النصوص الطويلة تُعرض على أجزاء دون فقدانها."}
            </p>
          </div>
        ) : (
          messages.map((m, i) => {
            const prev = messages[i - 1];
            const grouped =
              !!prev &&
              prev.author_id === m.author_id &&
              new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 300000;
            return (
              <MessageItem
                key={m.id}
                message={m}
                grouped={grouped}
                replyTo={messages.find((v) => v.id === m.reply_to_id)}
                isMine={m.author_id === userId}
                onReply={(m) => {
                  setReply(m);
                  input.current?.focus();
                }}
                onDelete={(m) => remove.mutate(m)}
              />
            );
          })
        )}
        <div ref={bottom} />
      </div>
      <div className="shrink-0 border-t bg-card/40 p-4">
        {reply && (
          <div className="mb-2 flex items-center justify-between gap-2 bg-muted p-2 text-sm">
            <span className="truncate">
              الرد على {reply.author?.display_name}: {reply.content.slice(0, 120)}
            </span>
            <button aria-label="إلغاء الرد" onClick={() => setReply(null)}>
              <X className="size-4" />
            </button>
          </div>
        )}
        {text.length > 12000 && (
          <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>النص الكامل جاهز للإرسال. نعرض بدايته فقط لتبقى الكتابة سلسة.</span>
            <Button variant="ghost" size="sm" onClick={() => setText("")}>
              مسح المسودة
            </Button>
          </div>
        )}
        <div className="flex items-end gap-2 rounded-lg border bg-secondary/60 p-2">
          <Textarea
            ref={input}
            value={text.length > 12000 ? text.slice(0, 12000) : text}
            readOnly={text.length > 12000}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text/plain");
              if (pasted.length > 12000) {
                e.preventDefault();
                const start = e.currentTarget.selectionStart;
                const end = e.currentTarget.selectionEnd;
                setText((current) => current.slice(0, start) + pasted + current.slice(end));
              }
            }}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            rows={2}
            aria-label="الرسالة"
            placeholder={`اكتب إلى ${title}…`}
            className="max-h-48 min-h-12 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <Button
            size="icon"
            aria-label="إرسال"
            disabled={!text.trim() || send.isPending}
            onClick={submit}
            className="shrink-0"
          >
            {" "}
            <SendHorizontal className="size-4 rtl:-scale-x-100" />
          </Button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          حتى ١٠٠٬٠٠٠ كلمة · Shift + Enter لسطر جديد · لا تُحذف الرسائل القديمة تلقائياً
        </p>
      </div>
    </>
  );
}
