import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Ban,
  Check,
  MessageSquare,
  MoreHorizontal,
  Search,
  ShieldOff,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/nexus/avatar";
import { useOnlineUsers } from "@/components/nexus/presence";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { blocksQuery, friendshipsQuery, profileQuery, threadsQuery } from "@/hooks/use-chat";
import {
  acceptFriendRequest,
  blockUser,
  openDirectConversation,
  rejectFriendRequest,
  removeFriendship,
  searchPeople,
  sendFriendRequest,
  unblockUser,
} from "@/lib/chat-api";
import type { Friendship } from "@/lib/chat-api";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/friends")({
  component: FriendsPage,
});

function FriendsPage() {
  const t = useT();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: me } = useSuspenseQuery(profileQuery());
  const { data: friendships } = useSuspenseQuery(friendshipsQuery());
  const { data: blocks = [] } = useQuery(blocksQuery());
  const { data: threads = [] } = useQuery(threadsQuery());
  const online = useOnlineUsers();
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");

  const accepted = friendships.filter((row) => row.status === "accepted");
  const incoming = friendships.filter(
    (row) => row.status === "pending" && row.recipient_id === me.id,
  );
  const outgoing = friendships.filter(
    (row) => row.status === "pending" && row.requester_id === me.id,
  );
  const friendIds = useMemo(
    () => new Set(accepted.flatMap((row) => [row.requester_id, row.recipient_id])),
    [accepted],
  );

  const people = useQuery({
    queryKey: ["people", query.trim().toLowerCase()],
    queryFn: () => searchPeople(query.trim()),
    enabled: query.trim().length >= 2,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["friendships"] });
    void queryClient.invalidateQueries({ queryKey: ["blocks"] });
    void queryClient.invalidateQueries({ queryKey: ["threads"] });
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const request = useMutation({
    mutationFn: sendFriendRequest,
    onSuccess: () => {
      refresh();
      toast.success(t("Request sent"));
    },
    onError: () => toast.error(t("Could not send request")),
  });

  const accept = useMutation({
    mutationFn: acceptFriendRequest,
    onSuccess: () => {
      refresh();
      toast.success(t("Friend added"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const reject = useMutation({
    mutationFn: rejectFriendRequest,
    onSuccess: () => refresh(),
    onError: () => toast.error(t("Something went wrong")),
  });

  const remove = useMutation({
    mutationFn: removeFriendship,
    onSuccess: () => {
      refresh();
      toast.success(t("Removed"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const block = useMutation({
    mutationFn: blockUser,
    onSuccess: () => {
      refresh();
      toast.success(t("Blocked"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const unblock = useMutation({
    mutationFn: unblockUser,
    onSuccess: () => {
      refresh();
      toast.success(t("Unblocked"));
    },
    onError: () => toast.error(t("Something went wrong")),
  });

  const openChat = useMutation({
    mutationFn: openDirectConversation,
    onSuccess: async (conversationId) => {
      await queryClient.invalidateQueries({ queryKey: ["threads"] });
      void navigate({
        to: "/app/messages/$conversationId",
        params: { conversationId },
      });
    },
    onError: () => toast.error(t("Privacy")),
  });

  function relationFor(profileId: string): Friendship | undefined {
    return friendships.find(
      (row) =>
        (row.requester_id === profileId && row.recipient_id === me.id) ||
        (row.recipient_id === profileId && row.requester_id === me.id),
    );
  }

  const visibleFriends = accepted
    .map((row) => {
      const otherId = row.requester_id === me.id ? row.recipient_id : row.requester_id;
      const other = row.requester_id === me.id ? row.recipient : row.requester;
      return { row, otherId, other };
    })
    .filter((entry) => {
      if (!entry.other) return false;
      if (tab === "online") {
        return online.includes(entry.otherId);
      }
      return true;
    })
    .filter((entry) =>
      query.trim()
        ? entry.other.username.toLowerCase().includes(query.trim().toLowerCase()) ||
          entry.other.display_name.toLowerCase().includes(query.trim().toLowerCase())
        : true,
    );

  const showSearch = query.trim().length >= 2;

  return (
    <div className="nexus-scroll h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl p-4 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{t("Friends")}</h1>
            <p className="text-xs text-muted-foreground">
              {accepted.length} {t("Friends")} · {incoming.length} {t("Requests")}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-3.5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Search by username")}
              className="h-9 bg-card ps-8 text-xs"
              dir="ltr"
            />
          </div>
        </div>

        <Tabs value={tab} onValueChange={setTab} className="mt-4">
          <TabsList className="grid w-full max-w-md grid-cols-4">
            <TabsTrigger value="all">{t("All")}</TabsTrigger>
            <TabsTrigger value="online">{t("Online")}</TabsTrigger>
            <TabsTrigger value="pending">
              {t("Pending")}
              {incoming.length > 0 && (
                <span className="ms-1 rounded-full bg-foreground px-1 text-[9px] text-background">
                  {incoming.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="blocked">{t("Blocked")}</TabsTrigger>
          </TabsList>
        </Tabs>

        {showSearch && (
          <section className="mt-5">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("Search results")}
            </h2>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {people.isPending && (
                <p className="text-xs text-muted-foreground">{t("Searching…")}</p>
              )}
              {people.data?.length === 0 && (
                <p className="text-xs text-muted-foreground">{t("No results")}</p>
              )}
              {people.data?.map((person) => {
                const relation = relationFor(person.id);
                return (
                  <div
                    key={person.id}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5"
                  >
                    <Avatar
                      name={person.display_name || person.username}
                      url={person.avatar_url}
                      size={36}
                      showPresence
                      online={online.includes(person.id)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{person.display_name}</p>
                      <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                        @{person.username}
                      </p>
                    </div>
                    {person.id === me.id ? (
                      <span className="rounded-full bg-elevated px-2 py-0.5 text-[10px] text-muted-foreground">
                        {t("You")}
                      </span>
                    ) : relation?.status === "accepted" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8"
                        onClick={() => openChat.mutate(person.id)}
                      >
                        <MessageSquare className="size-3.5" /> {t("Message")}
                      </Button>
                    ) : relation?.status === "pending" ? (
                      <span className="text-[10px] text-muted-foreground">{t("Pending")}</span>
                    ) : (
                      <Button
                        size="sm"
                        className="h-8"
                        onClick={() => request.mutate(person.id)}
                        disabled={request.isPending}
                      >
                        <UserPlus className="size-3.5" /> {t("Add friend")}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {tab === "pending" ? (
          <section className="mt-5 space-y-4">
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("Requests")}
              </h2>
              {incoming.length === 0 && (
                <p className="text-xs text-muted-foreground">{t("No requests")}</p>
              )}
              <div className="grid gap-1.5 sm:grid-cols-2">
                {incoming.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5"
                  >
                    <Avatar
                      name={row.requester.display_name || row.requester.username}
                      url={row.requester.avatar_url}
                      size={36}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{row.requester.display_name}</p>
                      <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                        @{row.requester.username}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      className="size-8"
                      onClick={() => accept.mutate(row.id)}
                      aria-label={t("Accept")}
                    >
                      <Check className="size-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      className="size-8"
                      onClick={() => reject.mutate(row.id)}
                      aria-label={t("Decline")}
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : tab === "pending" ? (
          <section className="mt-5 space-y-5">
            <div>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("Incoming requests")}
              </h2>
              {incoming.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("No pending requests")}</p>
              ) : (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {incoming.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5"
                    >
                      <Avatar
                        name={row.requester.display_name || row.requester.username}
                        url={row.requester.avatar_url}
                        size={36}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{row.requester.display_name}</p>
                        <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                          @{row.requester.username}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        className="size-8"
                        onClick={() => accept.mutate(row.id)}
                        aria-label={t("Accept")}
                      >
                        <Check className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-8"
                        onClick={() => reject.mutate(row.id)}
                        aria-label={t("Decline")}
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {outgoing.length > 0 && (
              <div>
                <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("Sent requests")}
                </h2>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {outgoing.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5"
                    >
                      <Avatar
                        name={row.recipient.display_name || row.recipient.username}
                        url={row.recipient.avatar_url}
                        size={36}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{row.recipient.display_name}</p>
                        <p className="text-[10px] text-muted-foreground">{t("Pending")}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8"
                        onClick={() => remove.mutate(row.id)}
                      >
                        {t("Cancel")}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : tab === "blocked" ? (
          <section className="mt-5">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("Blocked")}
            </h2>
            {blocks.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("No blocked users")}</p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2">
                {blocks.map((row) => (
                  <div
                    key={row.blocked_id}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5"
                  >
                    <Avatar
                      name={row.blocked.display_name || row.blocked.username}
                      url={row.blocked.avatar_url}
                      size={36}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{row.blocked.display_name}</p>
                      <p className="truncate text-[10px] text-muted-foreground" dir="ltr">
                        @{row.blocked.username}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8"
                      onClick={() => unblock.mutate(row.blocked_id)}
                    >
                      <ShieldOff className="size-3.5" /> {t("Unblock")}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="mt-5">
            {visibleFriends.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-10 text-center">
                <Users className="mx-auto mb-2 size-7 text-muted-foreground" />
                <p className="text-sm font-medium">{t("No friends yet")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("Search by username")}</p>
              </div>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2">
                {visibleFriends.map(({ row, otherId, other }) => (
                  <div
                    key={row.id}
                    className={cn(
                      "group flex items-center gap-2.5 rounded-xl border border-border bg-card p-2.5 transition-colors hover:border-foreground/20",
                    )}
                  >
                    <Link to="/app/u/$userId" params={{ userId: otherId }}>
                      <Avatar
                        name={other.display_name || other.username}
                        url={other.avatar_url}
                        size={38}
                        showPresence
                        online={online.includes(otherId)}
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to="/app/u/$userId"
                        params={{ userId: otherId }}
                        className="block truncate text-sm font-medium hover:underline"
                      >
                        {other.display_name}
                      </Link>
                      <p className="truncate text-[11px] text-muted-foreground" dir="ltr">
                        @{other.username}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      onClick={() => openChat.mutate(otherId)}
                      aria-label={t("Message")}
                    >
                      <MessageSquare className="size-4" />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                          aria-label={t("Menu")}
                        >
                          <MoreHorizontal className="size-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link to="/app/u/$userId" params={{ userId: otherId }}>
                            {t("View profile")}
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => remove.mutate(row.id)}>
                          {t("Remove friend")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onSelect={() => block.mutate(otherId)}
                        >
                          <Ban className="size-4" /> {t("Block")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
