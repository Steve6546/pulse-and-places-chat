import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { ArrowRight, Check, Globe, Lock, Mail, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n, useT } from "@/lib/i18n";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — NEXUS" },
      { name: "description", content: "Sign in or create your NEXUS account." },
      { property: "og:title", content: "Sign in — NEXUS" },
      { property: "og:description", content: "Sign in or create your NEXUS account." },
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
  const t = useT();
  const { language, setLanguage } = useI18n();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/app", replace: true });
    });
  }, [navigate]);

  async function onSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    });
    setBusy(false);
    if (error) return void toast.error(t("Email or password is incorrect"));
    void navigate({ to: "/app" });
  }

  async function onSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const name = String(form.get("name")).trim();
    const username = String(form.get("username") ?? "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "");
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return void toast.error(t("Username must be 3–24 characters (a–z, 0–9, _)"));
    }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email,
      password: String(form.get("password")),
      options: {
        emailRedirectTo: window.location.origin + "/app",
        data: { display_name: name || username, username },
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
    if (result.error) return void toast.error(t("Could not sign in, try again"));
    if (result.redirected) return;
    void navigate({ to: "/app" });
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-e border-border bg-panel p-10 lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-foreground text-sm font-black text-background">
            N
          </span>
          <span className="text-sm font-bold tracking-[0.2em]">NEXUS</span>
        </Link>
        <div className="max-w-md">
          <h1 className="text-4xl font-bold leading-tight">
            {t("A calmer place to build together.")}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {t(
              "Real-time messages, servers, channels, prompts and kanban — in one focused workspace.",
            )}
          </p>
          <ul className="mt-6 space-y-2.5 text-xs text-muted-foreground">
            {[
              t("Direct messages with read receipts"),
              t("Servers with roles and permissions"),
              t("Prompt workspace for long instructions"),
              t("Files, images and kanban boards"),
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-elevated">
                  <Check className="size-3" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[11px] text-muted-foreground">
          {t("Black, white and quiet grays. Built to stay open all day.")}
        </p>
        <div className="pointer-events-none absolute -end-24 -top-24 size-72 rounded-full border border-border/60" />
      </aside>

      <main className="flex flex-col p-5 sm:p-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="grid size-8 place-items-center rounded-lg bg-foreground text-xs font-black text-background">
              N
            </span>
            <span className="text-xs font-bold tracking-[0.2em]">NEXUS</span>
          </Link>
          <button
            onClick={() => setLanguage(language === "ar" ? "en" : "ar")}
            className="ms-auto inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <Globe className="size-3.5" /> {language === "ar" ? "English" : "العربية"}
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold">{t("Welcome to NEXUS")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Sign in to reach your people and your work.")}
            </p>
          </div>

          {sentTo ? (
            <div className="rounded-2xl border border-border bg-card p-6 text-center">
              <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-elevated">
                <Mail className="size-5" />
              </div>
              <p className="text-sm font-medium">{t("Check your email")}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("We sent a confirmation link to {email}.", { email: sentTo })}
              </p>
              <Button variant="outline" className="mt-4" onClick={() => setSentTo(null)}>
                {t("Back")}
              </Button>
            </div>
          ) : (
            <>
              <div className="grid gap-2">
                <Button
                  type="button"
                  className="h-11 justify-center bg-foreground text-background hover:bg-foreground/90"
                  onClick={() => void social("google")}
                >
                  <GoogleLogo /> {t("Continue with Google")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 justify-center"
                  onClick={() => void social("lovable")}
                >
                  <LovableMark /> {t("Continue with Lovable")}
                </Button>
              </div>

              <div className="my-6 flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                {t("or with email")}
                <span className="h-px flex-1 bg-border" />
              </div>

              <Tabs defaultValue="signin">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="signin">{t("Sign in")}</TabsTrigger>
                  <TabsTrigger value="signup">{t("Create account")}</TabsTrigger>
                </TabsList>
                <TabsContent value="signin">
                  <form onSubmit={onSignIn} className="mt-4 grid gap-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="si-email">{t("Email")}</Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
                        <Input
                          id="si-email"
                          name="email"
                          type="email"
                          required
                          dir="ltr"
                          className="h-11 ps-9"
                          autoComplete="email"
                        />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="si-pass">{t("Password")}</Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
                        <Input
                          id="si-pass"
                          name="password"
                          type="password"
                          required
                          dir="ltr"
                          className="h-11 ps-9"
                          autoComplete="current-password"
                        />
                      </div>
                    </div>
                    <Button disabled={busy} className="h-11">
                      {busy ? t("Saving…") : t("Sign in")}
                      <ArrowRight className="size-4 rtl:-scale-x-100" />
                    </Button>
                  </form>
                </TabsContent>
                <TabsContent value="signup">
                  <form onSubmit={onSignUp} className="mt-4 grid gap-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="su-name">{t("Display name")}</Label>
                      <div className="relative">
                        <User className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
                        <Input
                          id="su-name"
                          name="name"
                          required
                          maxLength={40}
                          className="h-11 ps-9"
                          autoComplete="name"
                        />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="su-username">{t("Username")}</Label>
                      <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 start-3 my-auto text-sm text-muted-foreground">
                          @
                        </span>
                        <Input
                          id="su-username"
                          name="username"
                          required
                          minLength={3}
                          maxLength={24}
                          pattern="[a-zA-Z0-9_]+"
                          dir="ltr"
                          className="h-11 ps-8"
                          autoComplete="username"
                        />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="su-email">{t("Email")}</Label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
                        <Input
                          id="su-email"
                          name="email"
                          type="email"
                          required
                          dir="ltr"
                          className="h-11 ps-9"
                          autoComplete="email"
                        />
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="su-pass">{t("Password")}</Label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
                        <Input
                          id="su-pass"
                          name="password"
                          type="password"
                          minLength={8}
                          required
                          dir="ltr"
                          className="h-11 ps-9"
                          autoComplete="new-password"
                        />
                      </div>
                    </div>
                    <Button disabled={busy} className="h-11">
                      {busy ? t("Saving…") : t("Create account")}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
        <p className="text-center text-[10px] text-muted-foreground">
          NEXUS · {t("Real-time messaging and developer collaboration")}
        </p>
      </main>
    </div>
  );
}
