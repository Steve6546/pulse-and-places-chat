import { queryOptions, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import * as api from "@/lib/chat-api";
import type { Message, MessageCursor } from "@/lib/nexus-types";

export const profileQuery = () =>
  queryOptions({ queryKey: ["profile", "me"], queryFn: api.getMyProfile });
export const publicProfileQuery = (id: string) =>
  queryOptions({ queryKey: ["profile", id], queryFn: () => api.getPublicProfile(id) });
export const serversQuery = () =>
  queryOptions({ queryKey: ["servers"], queryFn: api.listMyServers });
export const serverQuery = (id: string) =>
  queryOptions({ queryKey: ["server", id], queryFn: () => api.getServer(id) });
export const channelsQuery = (serverId: string) =>
  queryOptions({ queryKey: ["channels", serverId], queryFn: () => api.listChannels(serverId) });
export const channelUnreadQuery = (serverId: string) =>
  queryOptions({
    queryKey: ["channel-unread", serverId],
    queryFn: () => api.listChannelUnread(serverId),
  });
export const membersQuery = (serverId: string) =>
  queryOptions({ queryKey: ["members", serverId], queryFn: () => api.listMembers(serverId) });
export const rolesQuery = (serverId: string) =>
  queryOptions({ queryKey: ["roles", serverId], queryFn: () => api.listRoles(serverId) });
export const memberRolesQuery = (serverId: string) =>
  queryOptions({
    queryKey: ["member-roles", serverId],
    queryFn: () => api.listMemberRoles(serverId),
  });
export const threadsQuery = () =>
  queryOptions({ queryKey: ["threads"], queryFn: api.listDirectThreads });
export const friendshipsQuery = () =>
  queryOptions({ queryKey: ["friendships"], queryFn: api.listFriendships });
export const blocksQuery = () => queryOptions({ queryKey: ["blocks"], queryFn: api.listBlocks });
export const notificationsQuery = () =>
  queryOptions({ queryKey: ["notifications"], queryFn: api.listNotifications });
export const invitesQuery = () =>
  queryOptions({ queryKey: ["invites"], queryFn: api.listIncomingInvites });
export const promptsQuery = () => queryOptions({ queryKey: ["prompts"], queryFn: api.listPrompts });
export const savedQuery = () =>
  queryOptions({ queryKey: ["saved"], queryFn: api.listSavedMessages });
export const filesQuery = () => queryOptions({ queryKey: ["files"], queryFn: api.listFiles });
export const kanbanQuery = (channelId: string) =>
  queryOptions({ queryKey: ["kanban", channelId], queryFn: () => api.listKanbanTasks(channelId) });
export const pinnedQuery = (roomId: string, direct: boolean) =>
  queryOptions({
    queryKey: ["pinned", roomId, direct],
    queryFn: () => api.listPinnedMessages(roomId, direct),
  });
export const schemaReadyQuery = () =>
  queryOptions({ queryKey: ["schema-ready"], queryFn: api.getSchemaReady, staleTime: Infinity });

export function useMessageHistory(roomId: string, direct: boolean) {
  const query = useInfiniteQuery({
    queryKey: ["messages", roomId, direct],
    queryFn: ({ pageParam }) =>
      api.listMessages(roomId, pageParam as MessageCursor | undefined, direct),
    initialPageParam: undefined as MessageCursor | undefined,
    getNextPageParam: (lastPage) => {
      const oldest = lastPage[0];
      return lastPage.length >= 50 && oldest
        ? { time: oldest.created_at, id: oldest.id }
        : undefined;
    },
    refetchOnWindowFocus: false,
  });

  const messages = useMemo(() => {
    const seen = new Set<string>();
    const flat: Message[] = [];
    for (const page of [...(query.data?.pages ?? [])].reverse()) {
      for (const message of page) {
        if (seen.has(message.id)) continue;
        seen.add(message.id);
        flat.push(message);
      }
    }
    return flat;
  }, [query.data]);

  return {
    messages,
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    fetchOlder: query.fetchNextPage,
    hasOlder: query.hasNextPage,
    isFetchingOlder: query.isFetchingNextPage,
  };
}

type TypingUser = { id: string; name: string; at: number };

export function useRoomChannel(topic: string, onChanged: () => void) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const changedRef = useRef(onChanged);
  changedRef.current = onChanged;
  const [typing, setTyping] = useState<Record<string, TypingUser>>({});

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => changedRef.current(), 120);
    };
    const channel = supabase
      .channel(topic, { config: { private: true } })
      .on("broadcast", { event: "changed" }, refresh)
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const data = payload as TypingUser;
        if (!data?.id) return;
        setTyping((current) => ({ ...current, [data.id]: data }));
      })
      .on("broadcast", { event: "read" }, refresh)
      .subscribe();
    channelRef.current = channel;
    return () => {
      clearTimeout(timer);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [topic]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTyping((current) => {
        const next: Record<string, TypingUser> = {};
        let changed = false;
        for (const [id, user] of Object.entries(current)) {
          if (Date.now() - user.at < 3500) next[id] = user;
          else changed = true;
        }
        return changed ? next : current;
      });
    }, 1200);
    return () => clearInterval(interval);
  }, []);

  const sendTyping = useCallback((user: { id: string; name: string }) => {
    void channelRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { ...user, at: Date.now() },
    });
  }, []);

  const broadcastRead = useCallback(() => {
    void channelRef.current?.send({ type: "broadcast", event: "read", payload: {} });
  }, []);

  return { sendTyping, typingUsers: Object.values(typing), broadcastRead };
}

export function usePresence(me: { id: string; name: string } | null) {
  const [online, setOnline] = useState<string[]>([]);
  const id = me?.id;
  const name = me?.name;
  useEffect(() => {
    if (!id || !name) return;
    const channel = supabase.channel("nexus-presence", {
      config: { presence: { key: id } },
    });
    channel
      .on("presence", { event: "sync" }, () => {
        setOnline(Object.keys(channel.presenceState()));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.track({ id, name, at: Date.now() });
        }
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, name]);
  return online;
}

export function useInboxRealtime(userId: string | null) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ["threads"] });
        void queryClient.invalidateQueries({ queryKey: ["friendships"] });
        void queryClient.invalidateQueries({ queryKey: ["invites"] });
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
        void queryClient.invalidateQueries({ queryKey: ["blocks"] });
        void queryClient.invalidateQueries({ queryKey: ["messages"] });
        void queryClient.invalidateQueries({ queryKey: ["saved"] });
      }, 140);
    };
    const channel = supabase
      .channel(`inbox:${userId}`, { config: { private: true } })
      .on("broadcast", { event: "changed" }, refresh)
      .on("broadcast", { event: "notification" }, refresh)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "server_invites",
          filter: `invitee_id=eq.${userId}`,
        },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        refresh,
      )
      .subscribe();
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}
