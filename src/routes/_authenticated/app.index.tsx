import { createFileRoute } from "@tanstack/react-router";
import { BrandMark } from "@/components/chat/brand-mark";

export const Route = createFileRoute("/_authenticated/app/")({
  component: Home,
});

function Home() {
  return (
    <div className="grid flex-1 place-items-center p-8 text-center">
      <div className="max-w-sm">
        <BrandMark className="mx-auto size-16" />
        <h1 className="mt-6 text-2xl font-bold">أهلاً بك في نبض</h1>
        <p className="mt-2 text-muted-foreground">اختر سيرفراً من القائمة، أو اضغط على زر + لإنشاء سيرفر جديد أو الانضمام برمز دعوة.</p>
      </div>
    </div>
  );
}
