// Service layer: all data access for the chat app goes through these functions.
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles"> & { avatar_source: string | null };
export type Server = Tables<"servers">;
export type Channel = Tables<"channels">;
export type AuthorInfo = Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
export type Message = Pick<
  Tables<"messages">,
  "id" | "author_id" | "content" | "reply_to_id" | "created_at"
> & { author: AuthorInfo | null; content_length: number; direct?: boolean };
export type MessageCursor = { time: string; id: string };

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
  const { data: auth } = await supabase.auth.getUser();
  const metadata = auth.user?.user_metadata;
  const accountImage: unknown = metadata?.["avatar_url"] ?? metadata?.["picture"];
  const source = data!.avatar_url || (typeof accountImage === "string" ? accountImage : null);
  return { ...data!, avatar_source: source, avatar_url: await resolveAvatar(source) };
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
  const { data, error } = await supabase
    .from("servers")
    .insert({ name, owner_id })
    .select()
    .single();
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

export async function updateServer(
  serverId: string,
  input: Pick<Server, "name" | "icon_url">,
): Promise<void> {
  const { error } = await supabase.from("servers").update(input).eq("id", serverId);
  fail(error);
}

export async function uploadServerIcon(serverId: string, file: File): Promise<string> {
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `servers/${serverId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, file, { contentType: file.type });
  fail(error);
  return `avatars:${path}`;
}

export async function getServer(serverId: string): Promise<Server | null> {
  const { data, error } = await supabase
    .from("servers")
    .select("*")
    .eq("id", serverId)
    .maybeSingle();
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

export async function createChannel(
  serverId: string,
  name: string,
  position: number,
): Promise<Channel> {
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
  return Promise.all(
    (data ?? []).flatMap((row) => (row.profile ? [row.profile] : [])).map(resolveAuthor),
  );
}

export async function listMessages(
  roomId: string,
  cursor?: MessageCursor,
  direct = false,
): Promise<Message[]> {
  const { data, error } = await supabase.rpc("message_page", {
    _room: roomId,
    _direct: direct,
    ...(cursor ? { _before_time: cursor.time, _before_id: cursor.id } : {}),
  });
  fail(error);
  return Promise.all(
    (data ?? []).reverse().map(async (row) => ({
      id: row.id,
      author_id: row.author_id,
      content: row.content,
      content_length: row.content_length,
      reply_to_id: row.reply_to_id,
      created_at: row.created_at,
      direct,
      author: {
        id: row.author_id,
        username: row.username,
        display_name: row.display_name,
        avatar_url: await resolveAvatar(row.avatar_url),
      },
    })),
  );
}

export async function sendMessage(
  channelId: string,
  content: string,
  replyToId: string | null,
): Promise<void> {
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

export async function resolveAvatar(source: string | null): Promise<string | null> {
  if (!source) return null;
  if (!source.startsWith("avatars:")) return /^https:\/\//i.test(source) ? source : null;
  const { data, error } = await supabase.storage
    .from("avatars")
    .createSignedUrl(source.slice(8), 3600);
  return error ? null : data.signedUrl;
}
async function resolveAuthor(author: AuthorInfo): Promise<AuthorInfo> {
  return { ...author, avatar_url: await resolveAvatar(author.avatar_url) };
}
export async function uploadAvatar(file: File): Promise<string> {
  const id = await getCurrentUserId();
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, file, { contentType: file.type });
  fail(error);
  return `avatars:${path}`;
}
export type PublicProfile = Pick<Profile, "id" | "username" | "display_name" | "bio" | "status"> & {
  avatar_url: string | null;
};
export async function getProfile(userId: string): Promise<PublicProfile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, bio, status, avatar_url")
    .eq("id", userId)
    .maybeSingle();
  fail(error);
  if (!data) throw new Error("profile unavailable");
  return { ...data, avatar_url: await resolveAvatar(data.avatar_url) };
}
export type Friendship = Tables<"friendships"> & {
  requester: AuthorInfo | null;
  recipient: AuthorInfo | null;
};
export async function listFriendships(): Promise<Friendship[]> {
  const { data, error } = await supabase
    .from("friendships")
    .select(
      "*, requester:profiles!friendships_requester_id_fkey(id,username,display_name,avatar_url), recipient:profiles!friendships_recipient_id_fkey(id,username,display_name,avatar_url)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  fail(error);
  return Promise.all(
    (data ?? []).map(async (row) => ({
      ...row,
      requester: row.requester ? await resolveAuthor(row.requester) : null,
      recipient: row.recipient ? await resolveAuthor(row.recipient) : null,
    })),
  );
}
export async function requestFriend(username: string): Promise<void> {
  const { error } = await supabase.rpc("request_friend", {
    _username: username.replace(/^@/, "").trim(),
  });
  fail(error);
}
export async function acceptFriend(id: string): Promise<void> {
  const { error } = await supabase.from("friendships").update({ status: "accepted" }).eq("id", id);
  fail(error);
}
export async function removeFriend(id: string): Promise<void> {
  const { error } = await supabase.from("friendships").delete().eq("id", id);
  fail(error);
}
export async function openDirectConversation(friendId: string): Promise<string> {
  const { data, error } = await supabase.rpc("open_direct_conversation", { _friend_id: friendId });
  fail(error);
  return data!;
}
export type DirectConversation = Tables<"direct_conversations"> & { peer: AuthorInfo | null };
export async function listDirectConversations(): Promise<DirectConversation[]> {
  const me = await getCurrentUserId();
  const { data, error } = await supabase
    .from("direct_conversations")
    .select(
      "*, one:profiles!direct_conversations_user_one_id_fkey(id,username,display_name,avatar_url), two:profiles!direct_conversations_user_two_id_fkey(id,username,display_name,avatar_url)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  fail(error);
  return Promise.all(
    (data ?? []).map(async ({ one, two, ...row }) => {
      const peer = row.user_one_id === me ? two : one;
      return { ...row, peer: peer ? await resolveAuthor(peer) : null };
    }),
  );
}
export async function sendDirectMessage(conversationId: string, content: string): Promise<void> {
  const author_id = await getCurrentUserId();
  const { error } = await supabase
    .from("direct_messages")
    .insert({ conversation_id: conversationId, author_id, content });
  fail(error);
}
export async function deleteDirectMessage(id: string): Promise<void> {
  const { error } = await supabase.from("direct_messages").delete().eq("id", id);
  fail(error);
}
export async function getMessageChunk(
  id: string,
  offset: number,
  direct: boolean,
): Promise<string> {
  const { data, error } = await supabase.rpc("message_chunk", {
    _id: id,
    _offset: offset,
    _direct: direct,
  });
  fail(error);
  if (data === null) throw new Error("message unavailable");
  return data;
}

export async function getMessageText(id: string, direct: boolean): Promise<string> {
  const { data, error } = await supabase
    .from(direct ? "direct_messages" : "messages")
    .select("content")
    .eq("id", id)
    .single();
  fail(error);
  return data!.content;
}
