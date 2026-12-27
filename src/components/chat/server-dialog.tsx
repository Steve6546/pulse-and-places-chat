import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Plus, Camera } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { createServer, joinServer, updateServer, uploadServerIcon } from "@/lib/chat-api";
import { validateAvatar } from "@/lib/message-rules";
import { initials } from "@/lib/format";

export function ServerDialog() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const iconInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!iconFile) {
      setIconPreview(null);
      return;
    }
    const url = URL.createObjectURL(iconFile);
    setIconPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [iconFile]);
  const done = async (serverId: string) => {
    await queryClient.invalidateQueries({ queryKey: ["servers"] });
    setOpen(false);
    setIconFile(null);
    setIconPreview(null);
    void navigate({ to: "/app/$serverId", params: { serverId } });
  };
  const create = useMutation({
    mutationFn: async (name: string) => {
      const server = await createServer(name);
      if (iconFile) {
        const iconUrl = await uploadServerIcon(server.id, iconFile);
        await updateServer(server.id, { name: server.name, icon_url: iconUrl });
      }
      return server;
    },
    onSuccess: (s) => done(s.id),
    onError: () => toast.error("تعذّر إنشاء السيرفر"),
  });
  const join = useMutation({
    mutationFn: joinServer,
    onSuccess: done,
    onError: () => toast.error("رمز الدعوة غير صالح"),
  });

  const submit = (fn: (v: string) => void, field: string) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get(field) ?? "").trim();
    if (v) fn(v);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DialogTrigger asChild>
            <button
              aria-label="إضافة سيرفر"
              className="server-rail-item bg-muted text-success transition-all hover:bg-success hover:text-primary-foreground hover:shadow-glow"
            >
              <Plus className="size-5" />
            </button>
          </DialogTrigger>
        </TooltipTrigger>
        <TooltipContent side="left">إضافة سيرفر</TooltipContent>
      </Tooltip>
      <DialogContent dir="rtl" className="modal-content">
        <DialogHeader>
          <DialogTitle className="text-xl">مساحة جديدة لمجتمعك</DialogTitle>
          <DialogDescription>
            اسم واحد يجمع أصدقاءك، وقنوات مرتبة لكل موضوع. أو انضم إلى مجتمع موجود برمز الدعوة.
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="create" dir="rtl">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="create">إنشاء</TabsTrigger>
            <TabsTrigger value="join">انضمام</TabsTrigger>
          </TabsList>
          <TabsContent value="create">
            <form onSubmit={submit((v) => create.mutate(v), "name")} className="mt-4 grid gap-3">
              <div className="alert alert-info">
                <strong>كيف تبدأ؟</strong>
                <p className="mt-1">
                  تبدأ بقناة «العامة» تلقائياً. بعد الإنشاء، أضف قنوات للنقاش والإعلانات وشارك رمز
                  الدعوة من قائمة السيرفر.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => iconInput.current?.click()}
                  className="server-icon-large relative cursor-pointer"
                >
                  {iconPreview ? (
                    <img
                      src={iconPreview}
                      alt="أيقونة السيرفر"
                      className="size-full object-cover"
                    />
                  ) : (
                    <Camera className="size-5" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <Input
                    name="name"
                    placeholder="اسم السيرفر، مثلاً: مجتمع المصممين"
                    maxLength={60}
                    required
                    aria-label="اسم السيرفر"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    اضغط على الأيقونة لرفع صورة (اختياري)
                  </p>
                </div>
                <input
                  ref={iconInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const next = e.target.files?.[0];
                    if (!next) return;
                    const error = validateAvatar(next);
                    if (error) {
                      toast.error(error);
                      e.target.value = "";
                      return;
                    }
                    setIconFile(next);
                  }}
                />
              </div>
              <Button disabled={create.isPending} className="btn btn-primary">
                {create.isPending ? "جارٍ الإنشاء…" : "إنشاء السيرفر"}
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="join">
            <form onSubmit={submit((v) => join.mutate(v), "code")} className="mt-4 grid gap-3">
              <Input
                name="code"
                placeholder="رمز الدعوة"
                dir="ltr"
                required
                aria-label="رمز الدعوة"
              />
              <Button disabled={join.isPending} className="btn btn-primary">
                {join.isPending ? "جارٍ الانضمام…" : "انضمام"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
