import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/chat/user-avatar";
import { profileQuery } from "@/hooks/use-chat";
import { updateMyProfile } from "@/lib/chat-api";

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
  const [avatar, setAvatar] = useState(me.avatar_url ?? "");
  const [name, setName] = useState(me.display_name);

  const save = useMutation({
    mutationFn: updateMyProfile,
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["profile"] }); toast.success("تم حفظ ملفك الشخصي"); },
    onError: (e) => toast.error(e.message.includes("duplicate") ? "اسم المستخدم محجوز" : "تعذّر الحفظ"),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    save.mutate({
      display_name: name.trim(),
      username: String(f.get("username")).trim().toLowerCase().replace(/[^a-z0-9_]/g, ""),
      bio: String(f.get("bio")),
      status: me.status,
      avatar_url: avatar.trim() || null,
    });
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-xl px-4 py-10">
        <Link to="/app" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowRight className="size-4" /> العودة إلى المحادثات</Link>
        <div className="mt-6 overflow-hidden rounded-3xl border bg-card">
          <div className="h-28 bg-gradient-brand" />
          <div className="-mt-12 px-6">
            <UserAvatar name={name || me.username} url={avatar} className="size-24 border-4 border-card" />
            <h1 className="mt-3 text-2xl font-bold">{name || me.username}</h1>
            <p className="text-sm text-muted-foreground" dir="ltr">@{me.username}</p>
          </div>
          <form onSubmit={onSubmit} className="grid gap-4 p-6">
            <div className="grid gap-2"><Label htmlFor="p-name">الاسم الظاهر</Label><Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required /></div>
            <div className="grid gap-2"><Label htmlFor="p-user">اسم المستخدم</Label><Input id="p-user" name="username" defaultValue={me.username} dir="ltr" pattern="[a-zA-Z0-9_]{3,30}" required /></div>
            <div className="grid gap-2"><Label htmlFor="p-avatar">رابط الصورة الشخصية</Label><Input id="p-avatar" value={avatar} onChange={(e) => setAvatar(e.target.value)} dir="ltr" type="url" placeholder="https://" /></div>
            <div className="grid gap-2"><Label htmlFor="p-bio">نبذة عنك</Label><Textarea id="p-bio" name="bio" defaultValue={me.bio} maxLength={300} rows={3} /></div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={save.isPending} className="bg-gradient-brand">حفظ التغييرات</Button>
              <Button type="button" variant="ghost" className="text-destructive" onClick={() => void signOut()}><LogOut /> تسجيل الخروج</Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
