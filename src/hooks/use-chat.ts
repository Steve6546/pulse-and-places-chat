import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import * as api from "@/lib/chat-api";

export const profileQuery = () => queryOptions({ queryKey: ["profile", "me"], queryFn: api.getMyProfile });
export const serversQuery = () => queryOptions({ queryKey: ["servers"], queryFn: api.listMyServers });
export const serverQuery = (id: string) => queryOptions({ queryKey: ["server", id], queryFn: () => api.getServer(id) });
export const channelsQuery = (serverId: string) =>
  queryOptions({ queryKey: ["channels", serverId], queryFn: () => api.listChannels(serverId) });
export const membersQuery = (serverId: string) =>
  queryOptions({ queryKey: ["members", serverId], queryFn: () => api.listMembers(serverId) });
export const messagesQuery = (channelId: string) =>
  queryOptions({ queryKey: ["messages", channelId], queryFn: () => api.listMessages(channelId) });

/** Live updates for a channel's messages. */
export function useChannelRealtime(channelId: string): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => queryClient.invalidateQueries({ queryKey: ["messages", channelId] }), 80);
    };
    const channel = supabase
      .channel(`messages-${channelId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `channel_id=eq.${channelId}` }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `channel_id=eq.${channelId}` }, refresh)
      .subscribe();
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [queryClient, channelId]);
}
