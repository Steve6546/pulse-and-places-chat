import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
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
import { createServer, joinServer } from "@/lib/chat-api";

export function ServerDialog() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const done = async (serverId: string) => {
    await queryClient.invalidateQueries({ queryKey: ["servers"] });
    setOpen(false);
    void navigate({ to: "/app/$serverId", params: { serverId } });
  };
  const create = useMutation({
    mutationFn: createServer,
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
              className="grid size-12 place-items-center rounded-lg bg-muted text-success transition-all duration-200 hover:rounded-lg hover:bg-success hover:text-primary-foreground"
            >
              <Plus className="size-5" />
            </button>
          </DialogTrigger>
        </TooltipTrigger>
        <TooltipContent side="left">إضافة سيرفر</TooltipContent>
      </Tooltip>
      <DialogContent dir="rtl">
        <DialogHeader>
          <DialogTitle>مساحة جديدة لمجتمعك</DialogTitle>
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
              <div className="rounded-lg border border-dashed bg-primary/5 p-4 text-sm leading-7 text-muted-foreground">
                تبدأ بقناة «العامة» تلقائياً. بعد الإنشاء، أضف قنوات للنقاش والإعلانات وشارك رمز
                الدعوة من قائمة السيرفر.
              </div>
              <Input
                name="name"
                placeholder="اسم السيرفر، مثلاً: مجتمع المصممين"
                maxLength={60}
                required
                aria-label="اسم السيرفر"
              />
              <Button disabled={create.isPending} className="bg-gradient-brand">
                إنشاء السيرفر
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
              <Button disabled={join.isPending} className="bg-gradient-brand">
                انضمام
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
