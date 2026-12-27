import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandMark } from "@/components/chat/brand-mark";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — نبض" },
      { name: "description", content: "سجّل دخولك أو أنشئ حساباً جديداً في نبض." },
      { property: "og:title", content: "تسجيل الدخول — نبض" },
      { property: "og:description", content: "سجّل دخولك أو أنشئ حساباً جديداً في نبض." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSignIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setBusy(false);
    if (error) return void toast.error("البريد أو كلمة المرور غير صحيحة");
    void navigate({ to: "/app" });
  }

  async function onSignUp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email,
      password: String(f.get("password")),
      options: {
        emailRedirectTo: window.location.origin + "/app",
        data: { display_name: String(f.get("name")), username: String(f.get("name")) },
      },
    });
    setBusy(false);
    if (error) return void toast.error(error.message);
    setSentTo(email);
  }

  async function social(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) return void toast.error("تعذّر تسجيل الدخول، حاول مرة أخرى");
    if (result.redirected) return;
    void navigate({ to: "/app" });
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-glow animate-scale-in">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <BrandMark className="size-14 animate-float" />
          <h1 className="text-2xl font-bold">أهلاً بك في نبض</h1>
          <p className="text-sm text-muted-foreground">سجّل دخولك لتنضم إلى سيرفراتك</p>
        </div>
        {sentTo ? (
          <p className="rounded-xl bg-muted p-4 text-center text-sm">
            أرسلنا رابط التأكيد إلى {sentTo}. افتح بريدك لتفعيل حسابك.
          </p>
        ) : (
          <>
            <div className="grid gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => void social("google")}
              >
                <GoogleLogo /> المتابعة باستخدام Google
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => void social("lovable")}
              >
                <LovableMark /> المتابعة باستخدام Lovable
              </Button>
            </div>
            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              أو بالبريد
              <span className="h-px flex-1 bg-border" />
            </div>
            <Tabs defaultValue="signin" dir="rtl">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">دخول</TabsTrigger>
                <TabsTrigger value="signup">حساب جديد</TabsTrigger>
              </TabsList>
              <TabsContent value="signin">
                <form onSubmit={onSignIn} className="mt-4 grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="si-email">البريد الإلكتروني</Label>
                    <Input id="si-email" name="email" type="email" required dir="ltr" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="si-pass">كلمة المرور</Label>
                    <Input id="si-pass" name="password" type="password" required dir="ltr" />
                  </div>
                  <Button disabled={busy} className="h-11 bg-gradient-brand">
                    دخول
                  </Button>
                </form>
              </TabsContent>
              <TabsContent value="signup">
                <form onSubmit={onSignUp} className="mt-4 grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="su-name">الاسم</Label>
                    <Input id="su-name" name="name" required maxLength={40} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="su-email">البريد الإلكتروني</Label>
                    <Input id="su-email" name="email" type="email" required dir="ltr" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="su-pass">كلمة المرور</Label>
                    <Input
                      id="su-pass"
                      name="password"
                      type="password"
                      minLength={8}
                      required
                      dir="ltr"
                    />
                  </div>
                  <Button disabled={busy} className="h-11 bg-gradient-brand">
                    إنشاء حساب
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </div>
  );
}
