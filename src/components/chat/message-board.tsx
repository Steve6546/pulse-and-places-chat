import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Hash, LockKeyhole, ArrowUp, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { MessageItem } from "@/components/chat/message-item";
import { MessageComposer } from "@/components/chat/message-composer";
import { ReplyContext } from "@/components/chat/reply-context";
import { messagePageQuery } from "@/hooks/use-chat";
import {
  deleteMessage,
  deleteDirectMessage,
  type Message,
  type MessageCursor,
} from "@/lib/chat-api";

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
  const allMessages = history.data ?? [];
  const messages = searchQuery.trim()
    ? allMessages.filter((m) => m.content.toLowerCase().includes(searchQuery.toLowerCase()))
    : allMessages;
  const queryClient = useQueryClient();
  const [reply, setReply] = useState<Message | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Message | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!cursor) bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length, cursor]);

  const remove = useMutation({
    mutationFn: (m: Message) => (direct ? deleteDirectMessage(m.id) : deleteMessage(m.id)),
    onSuccess: () => {
      setPendingDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["messages", roomId] });
      toast.success("تم حذف الرسالة");
    },
    onError: () => toast.error("تعذّر حذف الرسالة"),
  });

  return (
    <ReplyContext value={setReply}>
      <section className="flex min-w-0 flex-1 flex-col" dir="rtl">
        <header className="chat-header">
          <div className="chat-header-info">
            {direct ? (
              <LockKeyhole className="chat-header-icon size-5 text-primary" />
            ) : (
              <Hash className="chat-header-icon size-5 text-primary" />
            )}
            <div className="min-w-0">
              <h1 className="chat-header-title">{title}</h1>
              <p className="text-xs text-muted-foreground">
                {direct ? "محادثة خاصة بينكما" : "مساحة للأفكار والمحادثات"}
              </p>
            </div>
          </div>
          <div className="chat-header-actions">
            {searchOpen ? (
              <div className="chat-search">
                <Search className="chat-search-icon" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث في الرسائل..."
                  className="chat-search-input"
                  autoFocus
                />
                <button
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery("");
                  }}
                  className="chat-search-clear"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSearchOpen(true)}
                aria-label="بحث"
                className="chat-header-action"
              >
                <Search className="size-4" />
              </Button>
            )}
          </div>
        </header>
        <div ref={scroll} className="chat-messages scrollbar-thin" aria-label="سجل الرسائل">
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
                <ArrowUp className="size-3" /> رسائل أقدم
              </Button>
            )}
            {cursor && (
              <Button variant="outline" size="sm" onClick={() => setCursor(undefined)}>
                <ChevronDown className="size-3" /> أحدث الرسائل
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
            <div className="m-5 rounded-2xl border border-dashed bg-card p-8 text-center shadow-soft">
              <div className="mx-auto mb-4 inline-flex rounded-2xl bg-primary/10 p-4">
                {direct ? (
                  <LockKeyhole className="size-8 text-primary" />
                ) : (
                  <Hash className="size-8 text-primary" />
                )}
              </div>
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
                  onReply={(message) => setReply(message)}
                  onDelete={(message) => setPendingDelete(message)}
                />
              );
            })
          )}
          <div ref={bottom} />
        </div>
        <MessageComposer roomId={roomId} title={title} direct={direct} />
        <AlertDialog
          open={Boolean(pendingDelete)}
          onOpenChange={(open) => !open && setPendingDelete(null)}
        >
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle>حذف الرسالة نهائياً؟</AlertDialogTitle>
              <AlertDialogDescription>
                ستُحذف الرسالة من قاعدة البيانات لدى الطرفين، ولا يمكن استرجاعها.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground"
                onClick={() => pendingDelete && remove.mutate(pendingDelete)}
                disabled={remove.isPending}
              >
                حذف
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </ReplyContext>
  );
}
