import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, MessageSquare, UserPlus, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/chat/user-avatar";
import { friendshipsQuery, profileQuery } from "@/hooks/use-chat";
import {
  acceptFriend,
  getProfile,
  openDirectConversation,
  removeFriend,
  requestFriend,
} from "@/lib/chat-api";

export const Route = createFileRoute("/_authenticated/app/member/$userId")({
  head: () => ({ meta: [{ title: "ملف العضو — نبض" }] }),
  component: MemberProfile,
});

function MemberProfile() {
  const { userId } = Route.useParams();
  const { data: me } = useQuery(profileQuery());
  const { data: profile } = useQuery({
    queryKey: ["profile", userId],
    queryFn: () => getProfile(userId),
  });
  const { data: friendships } = useQuery(friendshipsQuery());
  const navigate = useNavigate();
  const qc = useQueryClient();
  const relation = friendships?.find(
    (f) =>
      [f.requester_id, f.recipient_id].includes(userId) &&
      [f.requester_id, f.recipient_id].includes(me?.id),
  );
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
    onError: () => toast.error("تعذّر إرسال الطلب"),
  });
  const accept = useMutation({
    mutationFn: acceptFriend,
    onSuccess: refresh,
    onError: () => toast.error("تعذّر قبول الطلب"),
  });
  const remove = useMutation({
    mutationFn: removeFriend,
    onSuccess: refresh,
    onError: () => toast.error("تعذّر تحديث الصداقة"),
  });
  const open = useMutation({
    mutationFn: openDirectConversation,
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["conversations"] });
      void navigate({ to: "/app/direct/$conversationId", params: { conversationId: id } });
    },
    onError: () => toast.error("يجب قبول الصداقة أولاً"),
  });
  if (!profile || !me)
    return (
      <div className="grid flex-1 place-items-center text-muted-foreground">جارٍ تحميل الملف…</div>
    );
  const isMe = profile.id === me.id;
  return (
    <section className="flex min-w-0 flex-1 flex-col" dir="rtl">
      <Link
        to="/app"
        className="flex items-center gap-2 border-b bg-panel px-5 py-3 text-xs text-muted-foreground"
      >
        <ArrowRight className="size-4" /> العودة إلى المحادثات
      </Link>
      <main className="mx-auto w-full max-w-2xl p-5 md:p-8">
        <div className="rounded-2xl border bg-card p-6 shadow-glow animate-fade-in">
          <div className="flex items-start gap-4">
            <UserAvatar
              name={profile.display_name || profile.username}
              url={profile.avatar_url}
              className="size-24 avatar-glow hover-scale"
            />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-bold">
                {profile.display_name || profile.username}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground" dir="ltr">
                @{profile.username}
              </p>
              {profile.bio && (
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">
                  {profile.bio}
                </p>
              )}
            </div>
          </div>
          {!isMe && (
            <div className="mt-6 flex flex-wrap gap-2 border-t pt-5">
              {relation?.status === "accepted" ? (
                <>
                  <Button onClick={() => open.mutate(profile.id)} disabled={open.isPending}>
                    <MessageSquare className="size-4" /> محادثة خاصة
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => remove.mutate(relation.id)}
                    disabled={remove.isPending}
                  >
                    <X className="size-4" /> إزالة الصديق
                  </Button>
                </>
              ) : relation?.status === "pending" ? (
                relation.recipient_id === me.id ? (
                  <>
                    <Button onClick={() => accept.mutate(relation.id)} disabled={accept.isPending}>
                      <Check className="size-4" /> قبول الطلب
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => remove.mutate(relation.id)}
                      disabled={remove.isPending}
                    >
                      رفض
                    </Button>
                  </>
                ) : (
                  <Button disabled>بانتظار قبول الطلب</Button>
                )
              ) : (
                <Button
                  onClick={() => request.mutate(profile.username)}
                  disabled={request.isPending}
                >
                  <UserPlus className="size-4" /> إضافة صديق
                </Button>
              )}
            </div>
          )}
        </div>
      </main>
    </section>
  );
}
