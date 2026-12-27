import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getMessageChunk, type Message } from "@/lib/chat-api";

export function LongMessage({ message }: { message: Message }) {
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const chunk = useQuery({
    queryKey: ["message-chunk", message.id, offset],
    queryFn: () => getMessageChunk(message.id, offset, message.direct ?? false),
    enabled: open,
    gcTime: 60_000,
  });
  return (
    <>
      <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground/90 [overflow-wrap:anywhere]">
        {message.content}
      </p>
      {message.content_length > message.content.length && (
        <Button variant="outline" size="sm" className="mt-2" onClick={() => setOpen(true)}>
          قراءة النص الطويل
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="modal-content modal-large flex max-h-[85dvh] flex-col">
          <DialogHeader>
            <DialogTitle className="text-xl">النص الكامل</DialogTitle>
            <DialogDescription>نحمّل النص على أجزاء للحفاظ على سرعة المحادثة.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap break-words border bg-secondary/30 p-4 [overflow-wrap:anywhere]">
            {chunk.isPending ? (
              "جارٍ تحميل النص…"
            ) : chunk.isError ? (
              <Button variant="outline" onClick={() => void chunk.refetch()}>
                إعادة المحاولة
              </Button>
            ) : (
              chunk.data
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              disabled={offset === 0 || chunk.isFetching}
              onClick={() => setOffset((v) => Math.max(0, v - 12000))}
            >
              الجزء السابق
            </Button>
            <span className="text-xs text-muted-foreground">
              الجزء {Math.floor(offset / 12000) + 1} من {Math.ceil(message.content_length / 12000)}
            </span>
            <Button
              variant="outline"
              disabled={offset + 12000 >= message.content_length || chunk.isFetching}
              onClick={() => setOffset((v) => v + 12000)}
            >
              الجزء التالي
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
