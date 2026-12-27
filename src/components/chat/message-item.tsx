import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Copy, CornerUpLeft, Trash2, UserRound, SmilePlus } from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/chat/user-avatar";
import { formatMessageTime } from "@/lib/format";
import { getMessageText, type Message } from "@/lib/chat-api";
import { copyMessageText } from "@/lib/message-composer";
import { LongMessage } from "@/components/chat/long-message";
import { cn } from "@/lib/utils";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

type Props = {
  message: Message;
  grouped: boolean;
  replyTo: Message | undefined;
  isMine: boolean;
  onReply: (m: Message) => void;
  onDelete: (m: Message) => void;
};

export function MessageItem({ message, grouped, replyTo, isMine, onReply, onDelete }: Props) {
  const [copied, setCopied] = useState(false);
  const [reactions, setReactions] = useState<Record<string, number>>({});
  const navigate = useNavigate();
  const name = message.author?.display_name || message.author?.username || "مستخدم";
  const copy = async () => {
    try {
      await copyMessageText(message, getMessageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      toast.success("تم نسخ الرسالة كاملة");
    } catch {
      toast.error("تعذّر نسخ الرسالة");
    }
  };
  const openProfile = () => {
    if (message.author_id)
      void navigate({ to: "/app/member/$userId", params: { userId: message.author_id } });
  };
  return (
    <ContextMenu dir="rtl">
      <ContextMenuTrigger asChild>
        <div
          className={cn("message-row group relative", !grouped && "mt-3")}
          data-message-id={message.id}
        >
          {message.reply_to_id && (
            <div className="reply-preview mb-1 ms-12">
              <CornerUpLeft className="size-3 shrink-0" />
              <span className="font-medium">{replyTo?.author?.display_name ?? "رسالة"}</span>
              <span className="truncate">{replyTo?.content ?? "رسالة سابقة"}</span>
            </div>
          )}
          <div className="flex gap-3">
            <div className="message-avatar">
              {!grouped || message.reply_to_id ? (
                <button
                  type="button"
                  onClick={openProfile}
                  aria-label={`فتح ملف ${name}`}
                  className="rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <UserAvatar name={name} url={message.author?.avatar_url} />
                </button>
              ) : (
                <span className="block pt-1 text-center text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100">
                  {formatMessageTime(message.created_at).slice(-5)}
                </span>
              )}
            </div>
            <div className="message-content">
              {(!grouped || message.reply_to_id) && (
                <div className="message-header">
                  <button
                    type="button"
                    onClick={openProfile}
                    className="message-author hover:text-primary hover:underline"
                  >
                    {name}
                  </button>
                  <span className="message-time">{formatMessageTime(message.created_at)}</span>
                </div>
              )}
              <LongMessage message={message} />
            </div>
          </div>
          {Object.keys(reactions).length > 0 && (
            <div className="mt-1 flex gap-1 ps-12">
              {Object.entries(reactions).map(([emoji, count]) => (
                <span key={emoji} className="reaction-pill">
                  {emoji} {count}
                </span>
              ))}
            </div>
          )}
          <div className="message-hover-toolbar">
            {!message.direct && (
              <button
                type="button"
                aria-label="رد"
                onClick={() => onReply(message)}
                className="toolbar-button"
              >
                <CornerUpLeft className="size-4" />
              </button>
            )}
            <button
              type="button"
              aria-label="تفاعل"
              onClick={() => {
                const emojis = ["👍", "❤️", "😂", "🎉", "🔥", "👏"];
                const emoji = emojis[Math.floor(Math.random() * emojis.length)];
                setReactions((prev) => ({ ...prev, [emoji]: (prev[emoji] || 0) + 1 }));
              }}
              className="toolbar-button"
            >
              <SmilePlus className="size-4" />
            </button>
            <button type="button" aria-label="نسخ" onClick={copy} className="toolbar-button">
              <Copy className="size-4" />
            </button>
            {isMine && (
              <button
                type="button"
                aria-label="حذف"
                onClick={() => onDelete(message)}
                className="toolbar-button toolbar-button-danger"
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <ContextMenuItem onSelect={openProfile}>
          <UserRound className="size-4" /> فتح الملف الشخصي
        </ContextMenuItem>
        <ContextMenuItem onSelect={copy}>
          <Copy className="size-4" /> نسخ الرسالة كاملة
        </ContextMenuItem>
        {!message.direct && (
          <ContextMenuItem onSelect={() => onReply(message)}>
            <CornerUpLeft className="size-4" /> الرد على الرسالة
          </ContextMenuItem>
        )}
        {isMine && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem variant="destructive" onSelect={() => onDelete(message)}>
              <Trash2 className="size-4" /> حذف الرسالة
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
