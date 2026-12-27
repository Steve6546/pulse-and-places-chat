import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Camera, Settings, Trash2, Users } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { deleteServer, updateServer, uploadServerIcon, type Server } from "@/lib/chat-api";
import { validateAvatar } from "@/lib/message-rules";

type Props = { server: Server; open: boolean; onOpenChange: (open: boolean) => void };

export function ServerSettingsDialog({ server, open, onOpenChange }: Props) {
  const [name, setName] = useState(server.name);
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const [removeIcon, setRemoveIcon] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const iconInput = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setName(server.name);
      setIconFile(null);
      setIconPreview(null);
      setRemoveIcon(false);
    }
  }, [open, server.name]);

  useEffect(() => {
    if (!iconFile) {
      setIconPreview(null);
      return;
    }
    const url = URL.createObjectURL(iconFile);
    setIconPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [iconFile]);

  const save = useMutation({
    mutationFn: async () => {
      let iconUrl: string | null = server.icon_url;
      if (removeIcon) iconUrl = null;
      else if (iconFile) iconUrl = await uploadServerIcon(server.id, iconFile);
      await updateServer(server.id, { name: name.trim(), icon_url: iconUrl });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["servers"] });
      await queryClient.invalidateQueries({ queryKey: ["server", server.id] });
      onOpenChange(false);
      toast.success("تم حفظ إعدادات السيرفر");
    },
    onError: () => toast.error("تعذّر حفظ الإعدادات"),
  });

  const remove = useMutation({
    mutationFn: () => deleteServer(server.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["servers"] });
      setConfirmDelete(false);
      onOpenChange(false);
      void navigate({ to: "/app" });
      toast.success("تم حذف السيرفر");
    },
    onError: () => toast.error("تعذّر حذف السيرفر"),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("اسم السيرفر مطلوب");
      return;
    }
    save.mutate();
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent dir="rtl" className="modal-content">
          <DialogHeader>
            <DialogTitle className="text-xl">إعدادات السيرفر</DialogTitle>
            <DialogDescription>
              عدّل اسم السيرفر وصورته. التغييرات تظهر لجميع الأعضاء.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => iconInput.current?.click()}
                className="server-icon-large relative cursor-pointer"
              >
                {iconPreview ? (
                  <img src={iconPreview} alt="أيقونة السيرفر" className="size-full object-cover" />
                ) : removeIcon ? (
                  <Camera className="size-6" />
                ) : server.icon_url ? (
                  <img
                    src={server.icon_url}
                    alt="أيقونة السيرفر"
                    className="size-full object-cover"
                  />
                ) : (
                  <Camera className="size-6" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <Label htmlFor="server-name">اسم السيرفر</Label>
                <Input
                  id="server-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  required
                  className="mt-1"
                />
                <p className="mt-1 text-xs text-muted-foreground">اضغط على الأيقونة لتغييرها</p>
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
                  setRemoveIcon(false);
                }}
              />
            </div>
            {(server.icon_url || iconFile) && !removeIcon && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => {
                  setRemoveIcon(true);
                  setIconFile(null);
                  setIconPreview(null);
                }}
              >
                <Trash2 className="size-4" /> إزالة الأيقونة
              </Button>
            )}
            <div className="flex items-center gap-2 rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
              <Users className="size-4" />
              <span>أعضاء السيرفر: {server.member_count || 0}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
              <Button disabled={save.isPending} className="bg-gradient-brand">
                {save.isPending ? "جارٍ الحفظ…" : "حفظ التغييرات"}
              </Button>
              <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" /> حذف السيرفر
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف السيرفر نهائياً؟</AlertDialogTitle>
            <AlertDialogDescription>
              سيُحذف السيرفر وجميع قنواته ورسائله. لا يمكن استرجاع البيانات.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              حذف نهائي
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
