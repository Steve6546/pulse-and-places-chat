import { createFileRoute, Link } from "@tanstack/react-router";
import { Hash, MessagesSquare, Server, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/chat/brand-mark";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "نبض — تواصل ومحادثات فورية" },
      { name: "description", content: "أنشئ سيرفرك، نظّم قنواتك وتحدث مع أصدقائك لحظياً." },
      { property: "og:title", content: "نبض — تواصل ومحادثات فورية" },
      { property: "og:description", content: "أنشئ سيرفرك، نظّم قنواتك وتحدث مع أصدقائك لحظياً." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: Server, title: "سيرفرات خاصة بك", text: "أنشئ مجتمعك وادعُ أصدقاءك برابط دعوة واحد." },
  { icon: Hash, title: "قنوات منظمة", text: "رتّب النقاشات في قنوات نصية حسب الموضوع." },
  { icon: MessagesSquare, title: "محادثات لحظية", text: "رسائل فورية مع الردود والنسخ بضغطة." },
  { icon: ShieldCheck, title: "خصوصية افتراضية", text: "لا يرى محادثات السيرفر إلا أعضاؤه." },
];

function Index() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute -top-40 start-1/2 size-[42rem] -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <BrandMark className="animate-float" />
          <span className="text-xl font-bold">نبض</span>
        </div>
        <Button asChild variant="ghost" className="hover-lift">
          <Link to="/auth">تسجيل الدخول</Link>
        </Button>
      </header>
      <main className="relative mx-auto max-w-6xl px-6 pb-24 pt-16 text-center">
        <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight sm:text-6xl">
          مساحتك للتواصل، <span className="gradient-text">بسرعة النبض</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
          سيرفرات وقنوات نصية ومحادثات فورية بتصميم سلس، لتبقى قريباً من مجتمعك.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className="bg-gradient-brand shadow-glow">
            <Link to="/app">ابدأ الآن مجاناً</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/auth">تسجيل الدخول</Link>
          </Button>
        </div>
        <div className="mt-20 grid gap-4 text-start sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <div
              key={f.title}
              className="card-hover rounded-2xl border bg-card/60 p-5 backdrop-blur"
            >
              <div className="mb-3 inline-flex rounded-xl bg-primary/10 p-2.5">
                <f.icon className="size-6 text-primary" />
              </div>
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
