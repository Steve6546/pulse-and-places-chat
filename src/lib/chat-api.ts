// Service layer: all data access for the chat app goes through these functions.
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles">;
export type Server = Tables<"servers">;
export type Channel = Tables<"channels">;
export type AuthorInfo = Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
export type Message = Tables<"messages"> & { author: AuthorInfo | null };

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function getCurrentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Not signed in");
  return data.user.id;
}

export async function getMyProfile(): Promise<Profile> {
  const id = await getCurrentUserId();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).single();
  fail(error);
  return data!;
}

export async function updateMyProfile(
  input: Pick<Profile, "display_name" | "username" | "bio" | "status" | "avatar_url">,
): Promise<void> {
  const id = await getCurrentUserId();
  const { error } = await supabase.from("profiles").update(input).eq("id", id);
  fail(error);
}

export async function listMyServers(): Promise<Server[]> {
  const { data, error } = await supabase.from("servers").select("*").order("created_at");
  fail(error);
  return data ?? [];
}

export async function createServer(name: string): Promise<Server> {
  const owner_id = await getCurrentUserId();
  const { data, error } = await supabase.from("servers").insert({ name, owner_id }).select().single();
  fail(error);
  return data!;
}

export async function joinServer(code: string): Promise<string> {
  const { data, error } = await supabase.rpc("join_server", { _code: code });
  fail(error);
  return data as string;
}

export async function leaveServer(serverId: string): Promise<void> {
  const id = await getCurrentUserId();
  const { error } = await supabase
    .from("server_members")
    .delete()
    .eq("server_id", serverId)
    .eq("user_id", id);
  fail(error);
}

export async function deleteServer(serverId: string): Promise<void> {
  const { error } = await supabase.from("servers").delete().eq("id", serverId);
  fail(error);
}

export async function getServer(serverId: string): Promise<Server | null> {
  const { data, error } = await supabase.from("servers").select("*").eq("id", serverId).maybeSingle();
  fail(error);
  return data;
}

export async function listChannels(serverId: string): Promise<Channel[]> {
  const { data, error } = await supabase
    .from("channels")
    .select("*")
    .eq("server_id", serverId)
    .order("position")
    .order("created_at");
  fail(error);
  return data ?? [];
}

export async function createChannel(serverId: string, name: string, position: number): Promise<Channel> {
  const { data, error } = await supabase
    .from("channels")
    .insert({ server_id: serverId, name, position })
    .select()
    .single();
  fail(error);
  return data!;
}

export async function listMembers(serverId: string): Promise<AuthorInfo[]> {
  const { data, error } = await supabase
    .from("server_members")
    .select("profile:profiles(id, username, display_name, avatar_url)")
    .eq("server_id", serverId);
  fail(error);
  return (data ?? []).flatMap((row) => (row.profile ? [row.profile] : []));
}

const MESSAGE_PAGE = 100;

export async function listMessages(channelId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*, author:profiles(id, username, display_name, avatar_url)")
    .eq("channel_id", channelId)
    .order("created_at", { ascending: false })
    .limit(MESSAGE_PAGE);
  fail(error);
  return (data ?? []).reverse();
}

export async function sendMessage(channelId: string, content: string, replyToId: string | null): Promise<void> {
  const author_id = await getCurrentUserId();
  const { error } = await supabase
    .from("messages")
    .insert({ channel_id: channelId, content, author_id, reply_to_id: replyToId });
  fail(error);
}

export async function deleteMessage(messageId: string): Promise<void> {
  const { error } = await supabase.from("messages").delete().eq("id", messageId);
  fail(error);
}
