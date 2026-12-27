import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpLeft, Check, Copy, MessageSquare, Users, UserPlus, X, Boxes } from "lucide-react";
import { type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/chat/user-avatar";
import { friendshipsQuery, conversationsQuery, profileQuery, serversQuery } from "@/hooks/use-chat";
import { requestFriend, acceptFriend, removeFriend, openDirectConversation } from "@/lib/chat-api";
export const Route = createFileRoute("/_authenticated/app/")({
  head: () => ({
    meta: [
      { title: "الأصدقاء والمحادثات — نبض" },
      { name: "description", content: "أضف أصدقاءك وابدأ محادثة مباشرة." },
      { property: "og:title", content: "الأصدقاء والمحادثات — نبض" },
      { property: "og:description", content: "أضف أصدقاءك وابدأ محادثة مباشرة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(friendshipsQuery()),
      context.queryClient.ensureQueryData(conversationsQuery()),
    ]),
  errorComponent: () => <div className="p-8">تعذّر تحميل الأصدقاء. أعد فتح الصفحة.</div>,
  notFoundComponent: () => <div className="p-8">الصفحة غير موجودة.</div>,
  component: Home,
});
function Home() {
  const { data: me } = useSuspenseQuery(profileQuery());
  const { data: friends } = useSuspenseQuery(friendshipsQuery());
  const { data: conversations } = useSuspenseQuery(conversationsQuery());
  const { data: servers } = useSuspenseQuery(serversQuery());
  const qc = useQueryClient();
  const navigate = useNavigate();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["friendships"] });
    void qc.invalidateQueries({ queryKey: ["conversations"] });
  };
  const request = useMutation({
    mutationFn: requestFriend,
    onSuccess: () => {
      refresh();
      toast.success("تم إرسال طلب الصداقة");
    },
    onError: () => toast.error("تحقّق من الاسم الكامل؛ قد يوجد طلب أو صداقة بالفعل"),
  });
  const accept = useMutation({
    mutationFn: acceptFriend,
    onSuccess: refresh,
    onError: () => toast.error("تعذّر قبول الطلب"),
  });
  const remove = useMutation({
    mutationFn: removeFriend,
    onSuccess: refresh,
    onError: () => toast.error("تعذّر إزالة الطلب"),
  });
  const open = useMutation({
    mutationFn: openDirectConversation,
    onSuccess: async (conversationId) => {
      await qc.invalidateQueries({ queryKey: ["conversations"] });
      void navigate({ to: "/app/direct/$conversationId", params: { conversationId } });
    },
    onError: () => toast.error("يجب قبول الصداقة أولاً"),
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const username = String(new FormData(e.currentTarget).get("username") ?? "");
    if (username.trim()) request.mutate(username);
  }
  const accepted = friends.filter((f) => f.status === "accepted");
  const pending = friends.filter((f) => f.status === "pending");
  return (
    <div className="chat-container">
      <header className="chat-header justify-between">
        <div className="flex items-center gap-2">
          <Users className="size-5 text-primary" />
          <span className="font-semibold">الأصدقاء والمحادثات</span>
          <span className="ml-2 badge badge-primary">{accepted.length} صديق</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/app/member/$userId"
            params={{ userId: me.id }}
            className="text-xs text-muted-foreground hover:text-primary"
          >
            ملفي الشخصي
          </Link>
          <Link to="/profile" className="text-xs text-muted-foreground hover:text-primary">
            إعدادات حسابك <ArrowUpLeft className="inline size-3" />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 overflow-y-auto p-5 md:p-8 animate-fade-in">
        <div className="mb-7 flex items-center gap-4">
          <UserAvatar
            name={me.display_name || me.username}
            url={me.avatar_url}
            className="size-16 avatar-glow hover-scale"
          />
          <div className="min-w-0">
            <p className="text-xs font-medium text-primary">مساحتك، على طريقتك</p>
            <h1 className="mt-1 truncate text-2xl font-bold">
              أهلاً، <span className="gradient-text">{me.display_name || me.username}</span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              الأفكار تجمعنا. والمحادثات تقرّبنا.
            </p>
          </div>
        </div>
        <div className="mb-6 grid grid-cols-3 gap-3">
          {[
            {
              icon: Users,
              label: "أصدقاء",
              value: accepted.length,
              color: "text-primary",
              bg: "bg-primary/10",
            },
            {
              icon: MessageSquare,
              label: "محادثات خاصة",
              value: conversations.length,
              color: "text-success",
              bg: "bg-success/10",
            },
            {
              icon: Boxes,
              label: "سيرفرات",
              value: servers.length,
              color: "text-primary-glow",
              bg: "bg-primary-glow/10",
            },
          ].map((item) => (
            <div key={item.label} className="stat-card">
              <div className={`mb-3 inline-flex rounded-lg ${item.bg} p-2`}>
                <item.icon className={`size-5 ${item.color}`} />
              </div>
              <strong className="text-2xl">{item.value}</strong>
              <p className="mt-1 text-xs text-muted-foreground">{item.label}</p>
            </div>
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="grid content-start gap-5">
            <section className="rounded-2xl border bg-card p-5 shadow-soft animate-fade-in">
              <div className="mb-4 flex items-center gap-2">
                <div className="rounded-lg bg-primary/10 p-2">
                  <UserPlus className="size-5 text-primary" />
                </div>
                <h2 className="font-semibold">أضف صديقاً</h2>
              </div>
              <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
                اكتب اسم المستخدم كاملاً. تبدأ المحادثة الخاصة بعد قبول الطلب.
              </p>
              <form onSubmit={submit} className="flex gap-2">
                <Input
                  name="username"
                  aria-label="اسم مستخدم الصديق"
                  placeholder="اسم المستخدم الكامل"
                  dir="ltr"
                  required
                  className="min-w-0 input-focus"
                />
                <Button disabled={request.isPending} className="btn btn-primary shrink-0">
                  {request.isPending ? "جارٍ الإرسال…" : "إرسال الطلب"}
                </Button>
              </form>
              <div className="mt-4 flex min-w-0 items-center gap-2 rounded-xl border bg-muted/30 p-3 text-xs">
                <span className="text-muted-foreground">اسمك:</span>
                <span dir="ltr" className="truncate font-medium">
                  @{me.username}
                </span>
                <button
                  aria-label="نسخ اسم المستخدم"
                  className="ms-auto shrink-0 rounded-lg p-1.5 transition-colors hover:bg-accent hover:text-primary"
                  onClick={() => {
                    void navigator.clipboard
                      .writeText(me.username)
                      .then(() => toast.success("تم نسخ اسم المستخدم"))
                      .catch(() => toast.error("تعذّر النسخ"));
                  }}
                >
                  <Copy className="size-4" />
                </button>
              </div>
            </section>
            <section className="rounded-2xl border bg-card p-5 shadow-soft animate-fade-in">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-semibold">أصدقاؤك</h2>
                <span className="badge badge-primary">{accepted.length}</span>
              </div>
              {accepted.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center">
                  <div className="empty-state-icon">
                    <Users className="size-8 text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    لم تضف أصدقاء بعد. شارك اسمك وابدأ التواصل.
                  </p>
                </div>
              ) : (
                accepted.map((f) => {
                  const peer = f.requester_id === me.id ? f.recipient : f.requester;
                  return (
                    <div key={f.id} className="friend-card">
                      <UserAvatar
                        name={peer?.display_name || peer?.username || "صديق"}
                        url={peer?.avatar_url}
                        className="hover-scale"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {peer?.display_name || peer?.username}
                        </p>
                        <p className="truncate text-xs text-muted-foreground" dir="ltr">
                          @{peer?.username}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={open.isPending}
                        onClick={() =>
                          open.mutate(f.requester_id === me.id ? f.recipient_id : f.requester_id)
                        }
                        className="btn btn-secondary shrink-0"
                      >
                        <MessageSquare className="size-4" />
                        محادثة
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="إزالة الصديق"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(f.id)}
                        className="btn btn-ghost shrink-0 text-destructive hover:text-destructive"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  );
                })
              )}
            </section>
            {pending.length > 0 && (
              <section className="rounded-2xl border bg-card p-5 shadow-soft animate-fade-in">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-semibold">طلبات الصداقة</h2>
                  <span className="badge badge-success">{pending.length}</span>
                </div>
                {pending.map((f) => {
                  const incoming = f.recipient_id === me.id;
                  const peer = incoming ? f.requester : f.recipient;
                  return (
                    <div key={f.id} className="friend-card">
                      <UserAvatar
                        name={peer?.display_name || peer?.username || "مستخدم"}
                        url={peer?.avatar_url}
                        className="hover-scale"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{peer?.display_name || peer?.username}</p>
                        <p className="text-xs text-muted-foreground">
                          {incoming ? "طلب وارد" : "بانتظار القبول"}
                        </p>
                      </div>
                      {incoming && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={accept.isPending}
                          onClick={() => accept.mutate(f.id)}
                          className="btn btn-secondary"
                        >
                          <Check className="size-4" /> قبول
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(f.id)}
                      >
                        {incoming ? "رفض" : "إلغاء"}
                      </Button>
                    </div>
                  );
                })}
              </section>
            )}
          </div>
          <aside className="grid content-start gap-5">
            <section className="rounded-2xl border bg-card p-5">
              <h2 className="mb-4 font-semibold">المحادثات المباشرة</h2>
              {conversations.length === 0 ? (
                <div className="rounded-xl border border-dashed p-6 text-center">
                  <div className="empty-state-icon">
                    <MessageSquare className="size-8 text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    مكانك للمحادثات الخاصة. اختر «محادثة» بجانب أحد أصدقائك لبدء الحديث.
                  </p>
                </div>
              ) : (
                conversations.map((c) => (
                  <Link
                    key={c.id}
                    to="/app/direct/$conversationId"
                    params={{ conversationId: c.id }}
                    className="dm-item"
                  >
                    <UserAvatar
                      name={c.peer?.display_name || "صديق"}
                      url={c.peer?.avatar_url}
                      className="hover-scale"
                    />
                    <span className="min-w-0 truncate text-sm">
                      {c.peer?.display_name || c.peer?.username}
                    </span>
                    <ArrowUpLeft className="ms-auto size-4 shrink-0 text-muted-foreground" />
                  </Link>
                ))
              )}
            </section>
            <section className="card-hover rounded-2xl border border-primary/20 bg-primary/5 p-5 shadow-glow">
              <div className="mb-3 inline-flex rounded-xl bg-primary/10 p-2.5">
                <Boxes className="size-6 text-primary" />
              </div>
              <h2 className="font-semibold">ابنِ مجتمعك</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                اضغط + في القائمة لإنشاء سيرفر. اجمع أصدقاءك برمز دعوة، ونظّم النقاش في قنوات
                مستقلة.
              </p>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
