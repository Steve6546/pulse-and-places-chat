import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import * as api from "@/lib/chat-api";

export const profileQuery = () =>
  queryOptions({ queryKey: ["profile", "me"], queryFn: api.getMyProfile });
export const publicProfileQuery = (id: string) =>
  queryOptions({ queryKey: ["profile", id], queryFn: () => api.getProfile(id) });
export const serversQuery = () =>
  queryOptions({ queryKey: ["servers"], queryFn: api.listMyServers });
export const serverQuery = (id: string) =>
  queryOptions({ queryKey: ["server", id], queryFn: () => api.getServer(id) });
export const channelsQuery = (serverId: string) =>
  queryOptions({ queryKey: ["channels", serverId], queryFn: () => api.listChannels(serverId) });
export const membersQuery = (serverId: string) =>
  queryOptions({ queryKey: ["members", serverId], queryFn: () => api.listMembers(serverId) });
export const messagesQuery = (channelId: string) =>
  queryOptions({ queryKey: ["messages", channelId], queryFn: () => api.listMessages(channelId) });

export const friendshipsQuery = () =>
  queryOptions({ queryKey: ["friendships"], queryFn: api.listFriendships });
export const conversationsQuery = () =>
  queryOptions({ queryKey: ["conversations"], queryFn: api.listDirectConversations });
export const messagePageQuery = (room: string, cursor?: api.MessageCursor, direct = false) =>
  queryOptions({
    queryKey: ["messages", room, direct, cursor ?? null],
    queryFn: () => api.listMessages(room, cursor, direct),
  });

function useChatNotifications(topic: string, roomId?: string): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribed = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: roomId ? ["messages", roomId] : ["messages"],
        });
        if (!roomId) {
          void queryClient.invalidateQueries({ queryKey: ["friendships"] });
          void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        }
      }, 120);
    };
    const channel = supabase
      .channel(topic, { config: { private: true } })
      .on("broadcast", { event: "changed" }, refresh)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (subscribed) refresh();
          else {
            const state = queryClient.getQueryState(
              roomId ? ["messages", roomId] : ["friendships"],
            );
            if (!state || Date.now() - state.dataUpdatedAt > 10000) refresh();
          }
          subscribed = true;
        }
      });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient, topic, roomId]);
}
export function useChannelRealtime(channelId: string): void {
  useChatNotifications(`chat:${channelId}`, channelId);
}
export function useInboxRealtime(userId: string): void {
  useChatNotifications(`inbox:${userId}`);
}
