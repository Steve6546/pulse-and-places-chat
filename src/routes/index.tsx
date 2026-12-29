import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Globe,
  Hash,
  LayoutGrid,
  MessageSquare,
  Paperclip,
  Server,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n, useT } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NEXUS — messaging, servers and prompt workspace" },
      {
        name: "description",
        content:
          "Real-time direct messages, Discord-style servers, channels, kanban and a prompt workspace.",
      },
      { property: "og:title", content: "NEXUS — messaging, servers and prompt workspace" },
      {
        property: "og:description",
        content:
          "Real-time direct messages, Discord-style servers, channels, kanban and a prompt workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  {
    icon: MessageSquare,
    title: "Direct messages",
    text: "Real-time DMs with read receipts, replies, reactions and drafts.",
  },
  {
    icon: Server,
    title: "Servers",
    text: "Discord-style servers with invites, roles and granular permissions.",
  },
  {
    icon: Hash,
    title: "Channels",
    text: "Text channels and private rooms, organised the way your team works.",
  },
  {
    icon: LayoutGrid,
    title: "Kanban",
    text: "Turn any channel into a board and track work next to the conversation.",
  },
  {
    icon: BookOpen,
    title: "Prompt workspace",
    text: "Keep long prompts, versions, tags and share them in one click.",
  },
  {
    icon: Paperclip,
    title: "Files and images",
    text: "Paste, drag and send multiple images or documents with previews.",
  },
];

function Landing() {
  const t = useT();
  const { language, setLanguage } = useI18n();
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-foreground text-sm font-black text-background">
            N
          </span>
          <span className="text-sm font-bold tracking-[0.24em]">NEXUS</span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLanguage(language === "ar" ? "en" : "ar")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-[11px] text-muted-foreground hover:text-foreground"
          >
            <Globe className="size-3.5" /> {language === "ar" ? "English" : "العربية"}
          </button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/auth">{t("Sign in")}</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/auth">{t("Get started")}</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <section className="border-x border-border px-5 py-16 sm:px-10 sm:py-24">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-muted-foreground">
            {t("Messaging · Servers · Prompts")}
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-[1.1] sm:text-6xl">
            {t("One calm workspace for your people and your work.")}
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
            {t(
              "NEXUS blends the speed of Discord with the focus of Linear. Talk in real time, build servers, run kanban boards and keep every prompt in one place.",
            )}
          </p>
          <div className="mt-8 flex flex-wrap gap-2.5">
            <Button asChild size="lg" className="h-11">
              <Link to="/auth">
                {t("Create your account")} <ArrowRight className="size-4 rtl:-scale-x-100" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11">
              <Link to="/app">{t("Open NEXUS")}</Link>
            </Button>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" /> {t("Row-level security")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="size-3.5" /> {t("Realtime updates")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="size-3.5" /> {t("Arabic and English")}
            </span>
          </div>
        </section>

        <section className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="bg-card p-5">
              <span className="grid size-9 place-items-center rounded-lg bg-elevated text-muted-foreground">
                <feature.icon className="size-4" />
              </span>
              <h2 className="mt-3 text-sm font-semibold">{t(feature.title)}</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{t(feature.text)}</p>
            </article>
          ))}
        </section>

        <section className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
          <div>
            <h2 className="text-lg font-semibold">{t("Ready when you are.")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Sign in with Google or email. Your conversations stay private.")}
            </p>
          </div>
          <Button asChild>
            <Link to="/auth">
              {t("Sign in")} <ArrowRight className="size-4 rtl:-scale-x-100" />
            </Link>
          </Button>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-5 text-[11px] text-muted-foreground sm:px-8">
          <span>NEXUS</span>
          <span>{t("Black, white and quiet grays. Built to stay open all day.")}</span>
        </div>
      </footer>
    </div>
  );
}
