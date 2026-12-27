import { Copy, CornerUpLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/chat/user-avatar";
import { formatMessageTime } from "@/lib/format";
import { getMessageText, type Message } from "@/lib/chat-api";
import { LongMessage } from "@/components/chat/long-message";
import { cn } from "@/lib/utils";

type Props = {
  message: Message;
  grouped: boolean;
  replyTo: Message | undefined;
  isMine: boolean;
  onReply: (m: Message) => void;
  onDelete: (m: Message) => void;
};

export function MessageItem({ message, grouped, replyTo, isMine, onReply, onDelete }: Props) {
  const name = message.author?.display_name || message.author?.username || "مستخدم";
  const copy = async () => {
    try {
      const text =
        message.content_length > message.content.length
          ? await getMessageText(message.id, message.direct ?? false)
          : message.content;
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ الرسالة");
    } catch {
      toast.error("تعذّر نسخ الرسالة");
    }
  };
  return (
    <div
      className={cn(
        "group relative px-4 py-0.5 transition-colors hover:bg-accent/30",
        !grouped && "mt-3",
      )}
    >
      {message.reply_to_id && (
        <div className="mb-1 flex items-center gap-2 ps-12 text-xs text-muted-foreground">
          <CornerUpLeft className="size-3 shrink-0" />
          <span className="font-medium text-foreground/80">
            {replyTo?.author?.display_name ?? "رسالة"}
          </span>
          <span className="truncate">{replyTo?.content ?? "رسالة سابقة"}</span>
        </div>
      )}
      <div className="flex gap-3">
        <div className="w-10 shrink-0">
          {!grouped || message.reply_to_id ? (
            <UserAvatar name={name} url={message.author?.avatar_url} />
          ) : (
            <span className="block pt-1 text-center text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100">
              {formatMessageTime(message.created_at).slice(-5)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {(!grouped || message.reply_to_id) && (
            <div className="flex items-baseline gap-2">
              <span className="font-semibold">{name}</span>
              <span className="text-xs text-muted-foreground">
                {formatMessageTime(message.created_at)}
              </span>
            </div>
          )}
          <LongMessage message={message} />
        </div>
      </div>
      <div className="absolute -top-3 end-4 flex rounded-lg border bg-popover p-0.5 opacity-0 shadow-lg transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        {!message.direct && (
          <button
            aria-label="رد"
            onClick={() => onReply(message)}
            className="rounded-md p-1.5 hover:bg-accent"
          >
            <CornerUpLeft className="size-4" />
          </button>
        )}
        <button aria-label="نسخ" onClick={copy} className="rounded-md p-1.5 hover:bg-accent">
          <Copy className="size-4" />
        </button>
        {isMine && (
          <button
            aria-label="حذف"
            onClick={() => onDelete(message)}
            className="rounded-md p-1.5 text-destructive hover:bg-accent"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
