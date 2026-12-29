import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Ban,
  Check,
  Clock,
  MessageSquare,
  Settings,
  ShieldOff,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { useIsOnline } from "@/components/nexus/presence";
import { Button } from "@/components/ui/button";
import { blocksQuery, friendshipsQuery, profileQuery, publicProfileQuery } from "@/hooks/use-chat";
import {
  acceptFriendRequest,
  blockUser,
  openDirectConversation,
  rejectFriendRequest,
  removeFriendship,
  sendFriendRequest,
  unblockUser,
} from "@/lib/chat-api";
import { formatMessageTime } from "@/lib/format";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/app/u/$userId")({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(publicProfileQuery(params.userId)),
      context.queryClient.ensureQueryData(profileQuery()),
    ]),
  component: ProfilePage,
});

function ProfilePage() {
  const t = useT();
  const { userId } = Route.useParams();
  const { data: profile } = useSuspenseQuery(publicProfileQuery(userId));
  const { data: me } = useSuspenseQuery(profileQuery());
  const { data: friendships = [] } = useQuery(friendshipsQuery());
  const { data: blocks = [] } = useQuery(blocksQuery());
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const online = useIsOnline(userId, profile.last_seen_at);
  const isMe = userId === me.id;
  const friendship = friendships.find(
    (row) =>
      (row.requester_id === userId && row.recipient_id === me.id) ||
      (row.recipient_id === userId && row.requester_id === me.id),
  );
  const blocked = blocks.some((row) => row.blocked_id === userId);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["friendships"] });
    void queryClient.invalidateQueries({ queryKey: ["blocks"] });
    void queryClient.invalidateQueries({ queryKey: ["threads"] });
    void queryClient.invalidateQueries({ queryKey: ["profile"] });
  };

  const request = useMutation({
    mutationFn: () => sendFriendRequest(userId),
    onSuccess: () => {
      refresh();
      toast.success(t("Request sent"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });
  const accept = useMutation({
    mutationFn: () => acceptFriendRequest(friendship?.id ?? ""),
    onSuccess: () => {
      refresh();
      toast.success(t("Friend added"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });
  const reject = useMutation({
    mutationFn: () => rejectFriendRequest(friendship?.id ?? ""),
    onSuccess: () => refresh(),
    onError: () => toast.error(t("Something went wrong")),
  });
  const remove = useMutation({
    mutationFn: () => removeFriendship(friendship?.id ?? ""),
    onSuccess: () => {
      refresh();
      toast.success(t("Removed"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });
  const block = useMutation({
    mutationFn: () => blockUser(userId),
    onSuccess: () => {
      refresh();
      toast.success(t("Blocked"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });
  const unblock = useMutation({
    mutationFn: () => unblockUser(userId),
    onSuccess: () => {
      refresh();
      toast.success(t("Unblocked"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });
  const openChat = useMutation({
    mutationFn: () => openDirectConversation(userId),
    onSuccess: async (conversationId) => {
      await queryClient.invalidateQueries({ queryKey: ["threads"] });
      void navigate({
        to: "/app/messages/$conversationId",
        params: { conversationId },
      });
    },
    onError: () => toast.error(t("Privacy")),
  });

  return (
    <div className="nexus-scroll h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl p-4 sm:p-7">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="relative h-40 bg-elevated/40 sm:h-52">
            {profile.cover_url ? (
              <img src={profile.cover_url} alt="" className="size-full object-cover" />
            ) : (
              <div className="size-full bg-[linear-gradient(135deg,rgba(255,255,255,0.08),transparent)]" />
            )}
          </div>
          <div className="px-4 pb-4 sm:px-6">
            <div className="flex flex-wrap items-end gap-3">
              <div className="-mt-10 rounded-full border-4 border-card sm:-mt-12">
                <Avatar
                  name={profile.display_name || profile.username}
                  url={profile.avatar_url || profile.animated_avatar_url}
                  size={88}
                  showPresence
                  online={online}
                />
              </div>
              <div className="min-w-0 flex-1 pb-1">
                <h1 className="truncate text-xl font-bold">
                  {profile.display_name || profile.username}
                </h1>
                <p className="truncate text-xs text-muted-foreground" dir="ltr">
                  @{profile.username}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pb-1">
                {isMe ? (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/settings">
                      <Settings className="size-3.5" /> {t("Edit")}
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button size="sm" onClick={() => openChat.mutate()}>
                      <MessageSquare className="size-3.5" /> {t("Message")}
                    </Button>
                    {friendship?.status === "accepted" ? (
                      <Button variant="outline" size="sm" onClick={() => remove.mutate()}>
                        <UserMinus className="size-3.5" /> {t("Remove friend")}
                      </Button>
                    ) : friendship?.status === "pending" ? (
                      friendship.recipient_id === me.id ? (
                        <>
                          <Button size="sm" onClick={() => accept.mutate()}>
                            <Check className="size-3.5" /> {t("Accept")}
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => reject.mutate()}>
                            <X className="size-3.5" /> {t("Decline")}
                          </Button>
                        </>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => remove.mutate()}>
                          {t("Pending")}
                        </Button>
                      )
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => request.mutate()}>
                        <UserPlus className="size-3.5" /> {t("Add friend")}
                      </Button>
                    )}
                    {blocked ? (
                      <Button variant="ghost" size="sm" onClick={() => unblock.mutate()}>
                        <ShieldOff className="size-3.5" /> {t("Unblock")}
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() => block.mutate()}
                      >
                        <Ban className="size-3.5" /> {t("Block")}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_220px]">
              <div className="rounded-xl border border-border bg-panel p-3">
                <h2 className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("Bio")}
                </h2>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-5">
                  {profile.bio || t("No description")}
                </p>
                {profile.status && (
                  <p className="mt-2 rounded-md bg-card px-2 py-1 text-[11px] text-muted-foreground">
                    {profile.status}
                  </p>
                )}
              </div>
              <div className="space-y-1.5 rounded-xl border border-border bg-panel p-3 text-[11px]">
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="size-3" />
                  {online
                    ? t("Online")
                    : `${t("Last seen {time}", { time: formatMessageTime(profile.last_seen_at) })}`}
                </p>
                <p className="text-muted-foreground">
                  {t("Member since")} {new Date(profile.created_at).toLocaleDateString()}
                </p>
                <p className="font-mono text-[10px] text-muted-foreground" dir="ltr">
                  {profile.id}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
