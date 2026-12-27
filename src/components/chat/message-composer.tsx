import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SendHorizontal, X, Maximize2, Smile } from "lucide-react";
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { sendDirectMessage, sendMessage } from "@/lib/chat-api";
import { insertText, messageLimitError, messageMetrics } from "@/lib/message-composer";
import { useReply } from "@/components/chat/reply-context";

type Props = { roomId: string; title: string; direct?: boolean };
export function MessageComposer({ roomId, title, direct = false }: Props) {
  const [text, setText] = useState("");
  const [reply, setReply] = useReply();
  const [editorOpen, setEditorOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const sending = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();
  const metrics = messageMetrics(text);
  const limitError = text ? messageLimitError(text) : null;
  useEffect(() => {
    if (!reply) input.current?.focus();
  }, [reply]);
  const send = useMutation({
    mutationFn: (draft: string) =>
      direct ? sendDirectMessage(roomId, draft) : sendMessage(roomId, draft, reply?.id ?? null),
    onSuccess: async (_data, draft) => {
      sending.current = false;
      setText((current) => (current === draft ? "" : current));
      setReply(null);
      setEditorOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["messages", roomId] });
      toast.success("تم إرسال الرسالة");
    },
    onError: () => {
      sending.current = false;
      toast.error("لم تُرسل الرسالة. المسودة الكاملة محفوظة، جرّب مرة أخرى");
    },
  });
  function submit() {
    // Ref, not mutation.isPending: this also blocks repeated Enter within one render.
    if (sending.current) return;
    const error = messageLimitError(text);
    if (error) {
      toast.error(error);
      return;
    }
    sending.current = true;
    send.mutate(text);
  }
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }
  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = event.clipboardData.getData("text/plain");
    if (pasted.length <= 12000) return;
    event.preventDefault();
    setText(
      insertText(
        text,
        pasted,
        event.currentTarget.selectionStart,
        event.currentTarget.selectionEnd,
      ),
    );
    toast.info("تم لصق النص بالكامل في المسودة");
  }
  function clearDraft() {
    if (text && !window.confirm("هل تريد مسح مسودة الرسالة الحالية؟ لا يمكن استرجاعها.")) return;
    setText("");
    setReply(null);
  }
  return (
    <section className="chat-input-area shrink-0" aria-label="كتابة رسالة">
      {reply && (
        <div className="mb-2 flex items-center gap-2 border-s-2 border-primary bg-muted px-3 py-2 text-xs">
          <span className="shrink-0">
            الرد على {reply.author?.display_name || reply.author?.username || "مستخدم"}
          </span>
          <span className="min-w-0 truncate text-muted-foreground">{reply.content}</span>
          <Button
            size="icon"
            variant="ghost"
            className="ms-auto size-6"
            aria-label="إلغاء الرد"
            onClick={() => setReply(null)}
          >
            <X />
          </Button>
        </div>
      )}
      <div className="message-input-container">
        <div className="message-input-wrapper">
          <Textarea
            ref={input}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            rows={2}
            aria-label="مسودة الرسالة"
            aria-invalid={Boolean(limitError)}
            aria-describedby="composer-count composer-error"
            placeholder={`اكتب إلى ${title}…`}
            className="message-input"
          />
        </div>
        <div className="relative">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label="إضافة رمز تعبيري"
            onClick={() => setEmojiOpen(!emojiOpen)}
            className="emoji-picker-trigger"
          >
            <Smile className="size-4" />
          </Button>
          {emojiOpen && (
            <div className="emoji-picker">
              <div className="emoji-grid">
                {[
                  "😀",
                  "😂",
                  "😍",
                  "🥰",
                  "😎",
                  "🤔",
                  "😢",
                  "😡",
                  "👍",
                  "👎",
                  "❤️",
                  "🔥",
                  "🎉",
                  "✨",
                  "💯",
                  "🙏",
                  "👏",
                  "💪",
                  "🤝",
                  "😊",
                  "😉",
                  "😘",
                  "🥳",
                  "😇",
                ].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="emoji-button"
                    onClick={() => {
                      setText((prev) => prev + emoji);
                      setEmojiOpen(false);
                      input.current?.focus();
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <Button
          size="icon"
          variant="ghost"
          aria-label="فتح مساحة الكتابة الكاملة"
          title="مساحة كتابة كاملة"
          onClick={() => setEditorOpen(true)}
          className="attach-button"
        >
          <Maximize2 />
        </Button>
        <Button
          size="icon"
          aria-label="إرسال الرسالة"
          disabled={Boolean(limitError) || send.isPending}
          onClick={submit}
          className="send-button"
        >
          <SendHorizontal className="rtl:-scale-x-100" />
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p id="composer-count" className="text-muted-foreground" dir="rtl">
          {metrics.words.toLocaleString("ar-EG")} كلمة ·{" "}
          {metrics.characters.toLocaleString("ar-EG")} حرف · {(metrics.bytes / 1024).toFixed(1)} ك.ب
        </p>
        <div className="flex items-center gap-1">
          {text.length > 12000 && (
            <span className="text-muted-foreground">المسودة الكاملة محفوظة</span>
          )}
          {(text || reply) && (
            <Button variant="ghost" size="sm" onClick={clearDraft} disabled={send.isPending}>
              مسح المسودة
            </Button>
          )}
        </div>
      </div>
      <p
        id="composer-error"
        role={limitError ? "alert" : undefined}
        className={`mt-1 text-xs ${limitError ? "text-destructive" : "text-muted-foreground"}`}
      >
        {limitError || "حتى ١٠٠٬٠٠٠ كلمة و٨ ميغابايت · Enter للإرسال · Shift + Enter لسطر جديد"}
      </p>
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent dir="rtl" className="flex h-[90dvh] max-w-4xl flex-col">
          <DialogHeader>
            <DialogTitle>مساحة الكتابة الكاملة</DialogTitle>
            <DialogDescription>
              نصك الكامل هنا. اضغط Enter للإرسال أو Shift + Enter لسطر جديد.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            aria-label="النص الكامل للرسالة"
            className="min-h-0 flex-1 resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {metrics.words.toLocaleString("ar-EG")} كلمة ·{" "}
              {metrics.characters.toLocaleString("ar-EG")} حرف
            </p>
            <Button
              onClick={submit}
              disabled={Boolean(limitError) || send.isPending}
              className="btn btn-primary"
            >
              {send.isPending ? "جارٍ الإرسال…" : "إرسال النص الكامل"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Kept separate so the history scroll container never mounts the composer. */}
    </section>
  );
}
