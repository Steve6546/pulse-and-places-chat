import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LogOut, Camera, ShieldCheck, Trash2, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/chat/user-avatar";
import { profileQuery } from "@/hooks/use-chat";
import { validateAvatar } from "@/lib/message-rules";
import { updateMyProfile, uploadAvatar } from "@/lib/chat-api";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "الملف الشخصي — نبض" },
      { name: "description", content: "عدّل اسمك وصورتك ونبذتك." },
      { property: "og:title", content: "الملف الشخصي — نبض" },
      { property: "og:description", content: "عدّل اسمك وصورتك ونبذتك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery()),
  component: ProfilePage,
});

function ProfilePage() {
  const { data: me } = useSuspenseQuery(profileQuery());
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [avatar, setAvatar] = useState(me.avatar_url ? (me.avatar_source ?? "") : "");
  const [name, setName] = useState(me.display_name);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const save = useMutation({
    mutationFn: async (input: Parameters<typeof updateMyProfile>[0]) => {
      const source = file ? await uploadAvatar(file) : input.avatar_url;
      await updateMyProfile({ ...input, avatar_url: source });
      return source;
    },
    onSuccess: async (source) => {
      await Promise.all(
        ["profile", "messages", "friendships", "conversations", "members"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
      setAvatar(source ?? "");
      setFile(null);
      setPreview(null);
      setRemoveAvatar(false);
      toast.success("تم حفظ ملفك الشخصي");
    },
    onError: (e) =>
      toast.error(e.message.includes("duplicate") ? "اسم المستخدم محجوز" : "تعذّر الحفظ"),
  });
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    save.mutate({
      display_name: name.trim(),
      username: String(form.get("username")).trim().toLowerCase(),
      bio: String(form.get("bio")),
      status: me.status,
      avatar_url: removeAvatar ? null : avatar.trim() || null,
    });
  }
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b bg-panel px-5 py-5">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link
            to="/app"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowRight className="size-4" /> العودة إلى المحادثات
          </Link>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            <Sparkles className="size-4" />
            نبض / حسابك
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-5 md:p-10">
        <h1 className="text-2xl font-bold">ملفك الشخصي</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          هويتك في كل محادثة. صورة واحدة، واسم يعرفك به أصدقاؤك.
        </p>
        <div className="mt-7 grid items-start gap-6 md:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="overflow-hidden rounded-2xl border bg-card shadow-glow">
            <div className="flex h-32 items-center justify-center gap-2 border-b bg-secondary/40">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="size-10 rounded-md border border-primary/30 bg-primary/10"
                />
              ))}
            </div>
            <div className="p-5">
              <UserAvatar
                name={name || me.username}
                url={
                  removeAvatar
                    ? null
                    : preview ||
                      (avatar.startsWith("avatars:") ? me.avatar_url : avatar) ||
                      me.avatar_url
                }
                className="-mt-12 size-24 border-4 border-card avatar-glow hover-scale"
              />
              <h2 className="mt-4 break-words text-xl font-bold">{name || me.username}</h2>
              <p className="mt-1 break-all text-xs text-muted-foreground" dir="ltr">
                @{me.username}
              </p>
              <div className="mt-6 flex items-center gap-2 border-t pt-4 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-success" /> الصورة مرتبطة بملفك في نبض
              </div>
              {(me.avatar_url || file || preview) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="btn btn-ghost mt-2 text-destructive"
                  onClick={() => {
                    setRemoveAvatar(true);
                    setAvatar("");
                    setFile(null);
                    setPreview(null);
                  }}
                >
                  <Trash2 className="size-4" /> إزالة الصورة
                </Button>
              )}
            </div>
          </aside>
          <form
            onSubmit={onSubmit}
            className="grid gap-5 rounded-2xl border bg-card p-5 shadow-glow md:p-7"
          >
            <div>
              <h2 className="text-lg font-semibold">معلومات الحساب</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                التغييرات تظهر في ملفك ورسائلك بعد الحفظ.
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-name">الاسم الظاهر</Label>
              <Input
                id="p-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-user">اسم المستخدم</Label>
              <Input
                id="p-user"
                name="username"
                defaultValue={me.username}
                dir="ltr"
                pattern="[a-zA-Z0-9_]{3,30}"
                required
              />
              <p className="text-xs text-muted-foreground">
                شاركه مع أصدقائك ليضيفوك بالاسم الكامل.
              </p>
            </div>
            <div className="grid gap-2 rounded-xl border border-dashed bg-secondary/30 p-4">
              <Label htmlFor="p-file" className="flex items-center gap-2">
                <Camera className="size-4 text-primary" /> تغيير الصورة
              </Label>
              <Input
                id="p-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const next = e.target.files?.[0];
                  if (!next) return;
                  const error = validateAvatar(next);
                  if (error) {
                    toast.error(error);
                    e.target.value = "";
                    return;
                  }
                  setFile(next);
                }}
              />
              <p className="text-xs text-muted-foreground">
                PNG أو JPEG أو WebP · حتى ٥ ميغابايت · تُحفظ عند الضغط على حفظ التغييرات
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-avatar">رابط الصورة الشخصية (اختياري)</Label>
              <Input
                id="p-avatar"
                value={avatar.startsWith("avatars:") ? "" : avatar}
                onChange={(e) => {
                  setAvatar(e.target.value);
                  setFile(null);
                }}
                dir="ltr"
                type="url"
                placeholder="https://"
              />
              <p className="text-xs text-muted-foreground">
                نستخدم صورة حساب تسجيل الدخول عند توفرها، أو الصورة التي ترفعها هنا.
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-bio">نبذة عنك</Label>
              <Textarea id="p-bio" name="bio" defaultValue={me.bio} maxLength={300} rows={3} />
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t pt-5">
              <Button disabled={save.isPending} className="btn btn-primary">
                {save.isPending ? "جارٍ الحفظ…" : "حفظ التغييرات"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => void signOut()}
              >
                <LogOut className="size-4" /> تسجيل الخروج
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
