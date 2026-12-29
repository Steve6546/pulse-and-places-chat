// Service layer: every database, storage and RPC call for NEXUS lives here.
import { supabase } from "@/integrations/supabase/client";
import type {
  Attachment,
  Author,
  ChannelRow,
  ChannelUnread,
  DirectThread,
  FileItem,
  KanbanStatus,
  KanbanTask,
  KanbanTaskRow,
  Message,
  MessageCursor,
  Notification,
  PermissionKey,
  Profile,
  Prompt,
  PromptRow,
  PromptVersion,
  ReactionSummary,
  RoleRow,
  SavedMessage,
  SearchHit,
  ServerInvite,
  ServerMember,
  ServerRow,
} from "@/lib/nexus-types";
import {
  encodeLongBody,
  LONG_BODY_FILE_NAME,
  LONG_BODY_MIME,
  parseLongBody,
  textPreview,
  type LongBodyMeta,
} from "@/lib/long-message";
import { messageMetrics, shouldStoreMessageBody, validateMessage } from "@/lib/message-rules";

const SCHEMA_MISSING =
  /does not exist|Could not find the table|schema cache|PGRST20[0-9]|is not a function|function .* not found/i;

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function isMissing(error: { message: string } | null): boolean {
  return Boolean(error && SCHEMA_MISSING.test(error.message));
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// ------------------------------------------------------------------ identity

export async function getCurrentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const sessionUser = data.session?.user;
  if (sessionUser) return sessionUser.id;
  const { data: auth, error } = await supabase.auth.getUser();
  if (error || !auth.user) throw new Error("Not signed in");
  return auth.user.id;
}

const mediaCache = new Map<string, { url: string | null; expires: number }>();
const bodyCache = new Map<string, string>();
const BODY_CACHE_LIMIT = 3;

async function fetchStoredBody(path: string): Promise<string> {
  const cached = bodyCache.get(path);
  if (cached !== undefined) return cached;
  const url = await resolveMedia(`attachments:${path}`);
  if (!url) throw new Error("message body unavailable");
  const response = await fetch(url);
  if (!response.ok) throw new Error("message body unavailable");
  const text = await response.text();
  bodyCache.set(path, text);
  while (bodyCache.size > BODY_CACHE_LIMIT) {
    const oldest = bodyCache.keys().next().value;
    if (oldest === undefined) break;
    bodyCache.delete(oldest);
  }
  return text;
}

export async function resolveMedia(source: string | null | undefined): Promise<string | null> {
  if (!source) return null;
  if (/^https:\/\//i.test(source)) return source;
  let bucket: "avatars" | "attachments";
  let path: string;
  if (source.startsWith("avatars:")) {
    bucket = "avatars";
    path = source.slice("avatars:".length);
  } else if (source.startsWith("attachments:")) {
    bucket = "attachments";
    path = source.slice("attachments:".length);
  } else {
    return null;
  }
  const key = `${bucket}:${path}`;
  const cached = mediaCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.url;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
  const url = error ? null : data.signedUrl;
  mediaCache.set(key, { url, expires: Date.now() + 50 * 60 * 1000 });
  return url;
}

async function mapAuthor(row: {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}): Promise<Author> {
  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    avatar_url: await resolveMedia(row.avatar_url),
  };
}

export async function getMyProfile(): Promise<Profile> {
  const id = await getCurrentUserId();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).single();
  fail(error);
  if (!data) throw new Error("profile unavailable");
  const { data: auth } = await supabase.auth.getUser();
  const metadata = auth.user?.user_metadata;
  const accountImage: unknown = metadata?.["avatar_url"] ?? metadata?.["picture"];
  const avatarSource = data.avatar_url || (typeof accountImage === "string" ? accountImage : null);
  const coverSource = data.cover_url ?? null;
  const animatedSource = data.animated_avatar_url ?? null;
  return {
    ...data,
    dm_privacy: data.dm_privacy ?? "friends",
    accent: data.accent ?? "#e4e4e7",
    last_seen_at: data.last_seen_at ?? new Date().toISOString(),
    avatar_source: avatarSource,
    cover_source: coverSource,
    animated_source: animatedSource,
    avatar_url: await resolveMedia(avatarSource),
    cover_url: await resolveMedia(coverSource),
    animated_avatar_url: await resolveMedia(animatedSource),
  };
}

export type ProfileUpdate = {
  display_name: string;
  username: string;
  bio: string;
  status: string;
  avatar_url: string | null;
  cover_url: string | null;
  animated_avatar_url: string | null;
  dm_privacy: string;
  accent: string;
};

export async function updateMyProfile(input: Partial<ProfileUpdate>): Promise<void> {
  const id = await getCurrentUserId();
  const { error } = await supabase.from("profiles").update(input).eq("id", id);
  fail(error);
}

export async function touchPresence(): Promise<void> {
  try {
    const id = await getCurrentUserId();
    await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", id);
  } catch {
    // Presence is best effort.
  }
}

export type PublicProfile = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  animated_avatar_url: string | null;
  cover_url: string | null;
  bio: string;
  status: string;
  last_seen_at: string;
  dm_privacy: string;
  created_at: string;
};

export async function searchProfiles(query: string): Promise<Author[]> {
  const q = query.replace(/^@/, "").trim();
  if (!q) return [];
  const { data, error } = await supabase.rpc("search_profiles", { _q: q });
  if (error) {
    if (!isMissing(error)) fail(error);
    const fallback = await supabase
      .from("profiles")
      .select("id,username,display_name,avatar_url")
      .ilike("username", `%${q}%`)
      .limit(12);
    return Promise.all((fallback.data ?? []).map(mapAuthor));
  }
  return Promise.all((data ?? []).map(mapAuthor));
}

export async function getPublicProfile(userId: string): Promise<PublicProfile> {
  const { data, error } = await supabase.rpc("public_profile", { _id: userId });
  const row = data?.[0];
  if (error || !row) {
    const fallback = await supabase
      .from("profiles")
      .select("id,username,display_name,avatar_url,bio,status,created_at")
      .eq("id", userId)
      .maybeSingle();
    if (fallback.error || !fallback.data) throw new Error("profile unavailable");
    return {
      ...fallback.data,
      animated_avatar_url: null,
      cover_url: null,
      last_seen_at: new Date().toISOString(),
      dm_privacy: "friends",
      avatar_url: await resolveMedia(fallback.data.avatar_url),
    };
  }
  return {
    ...row,
    avatar_url: await resolveMedia(row.avatar_url),
    animated_avatar_url: await resolveMedia(row.animated_avatar_url),
    cover_url: await resolveMedia(row.cover_url),
  };
}

export async function uploadProfileImage(
  file: File,
  kind: "avatar" | "cover" | "animated",
): Promise<string> {
  const id = await getCurrentUserId();
  const extension = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${id}/${kind}-${crypto.randomUUID()}.${extension || "png"}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  fail(error);
  return `avatars:${path}`;
}

export async function deleteStoredMedia(source: string | null): Promise<void> {
  if (!source) return;
  if (source.startsWith("avatars:")) {
    await supabase.storage.from("avatars").remove([source.slice(8)]);
  } else if (source.startsWith("attachments:")) {
    await supabase.storage.from("attachments").remove([source.slice(12)]);
  }
}

export async function getSchemaReady(): Promise<boolean> {
  const { data, error } = await supabase.rpc("nexus_schema_version");
  return !error && typeof data === "number";
}

// ------------------------------------------------------------------ servers

export async function listMyServers(): Promise<ServerRow[]> {
  const { data, error } = await supabase.from("servers").select("*").order("created_at");
  fail(error);
  return data ?? [];
}

export async function getServer(serverId: string): Promise<ServerRow | null> {
  const { data, error } = await supabase
    .from("servers")
    .select("*")
    .eq("id", serverId)
    .maybeSingle();
  fail(error);
  return data;
}

export async function createServer(name: string, description = ""): Promise<ServerRow> {
  const owner_id = await getCurrentUserId();
  const payload = { name: name.trim(), owner_id, description };
  let { data, error } = await supabase.from("servers").insert(payload).select().single();
  if (error && /description/i.test(error.message)) {
    ({ data, error } = await supabase
      .from("servers")
      .insert({ name: payload.name, owner_id })
      .select()
      .single());
  }
  fail(error);
  if (!data) throw new Error("could not create server");
  return data;
}

export async function updateServer(
  serverId: string,
  input: Partial<Pick<ServerRow, "name" | "description" | "icon_url" | "banner_url">>,
): Promise<void> {
  const { error } = await supabase.from("servers").update(input).eq("id", serverId);
  fail(error);
}

export async function deleteServer(serverId: string): Promise<void> {
  const { error } = await supabase.from("servers").delete().eq("id", serverId);
  fail(error);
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

export async function joinServer(code: string): Promise<string> {
  const { data, error } = await supabase.rpc("join_server", { _code: code.trim() });
  fail(error);
  if (!data) throw new Error("invalid invite");
  return data;
}

export async function listChannels(serverId: string): Promise<ChannelRow[]> {
  const { data, error } = await supabase
    .from("channels")
    .select("*")
    .eq("server_id", serverId)
    .order("position")
    .order("created_at");
  fail(error);
  return (data ?? []).map((row) => ({
    ...row,
    kind: row.kind ?? "text",
    is_private: row.is_private ?? false,
  }));
}

export async function createChannel(
  serverId: string,
  input: { name: string; topic?: string; kind?: "text" | "kanban"; isPrivate?: boolean },
  position: number,
): Promise<ChannelRow> {
  const created_by = await getCurrentUserId();
  const payload = {
    server_id: serverId,
    name: input.name,
    topic: input.topic ?? "",
    kind: input.kind ?? "text",
    is_private: input.isPrivate ?? false,
    created_by,
    position,
  };
  let { data, error } = await supabase.from("channels").insert(payload).select().single();
  if (error && /(kind|is_private|created_by)/i.test(error.message)) {
    ({ data, error } = await supabase
      .from("channels")
      .insert({
        server_id: serverId,
        name: input.name,
        topic: input.topic ?? "",
        position,
      })
      .select()
      .single());
  }
  fail(error);
  if (!data) throw new Error("could not create channel");
  return data;
}

export async function updateChannel(
  channelId: string,
  input: Partial<Pick<ChannelRow, "name" | "topic" | "kind" | "is_private" | "position">>,
): Promise<void> {
  const { error } = await supabase.from("channels").update(input).eq("id", channelId);
  fail(error);
}

export async function deleteChannel(channelId: string): Promise<void> {
  const { error } = await supabase.from("channels").delete().eq("id", channelId);
  fail(error);
}

export async function listChannelUnread(serverId: string): Promise<ChannelUnread[]> {
  const { data, error } = await supabase.rpc("channel_unread", { _server: serverId });
  if (error) return [];
  return (data ?? []).map((row) => ({ channelId: row.channel_id, unread: Number(row.unread) }));
}

export async function listMembers(serverId: string): Promise<ServerMember[]> {
  const { data, error } = await supabase
    .from("server_members")
    .select("joined_at, user_id, profile:profiles(id,username,display_name,avatar_url)")
    .eq("server_id", serverId);
  fail(error);
  const roleRows = await listMemberRoles(serverId);
  const roleMap = new Map<string, RoleRow[]>();
  for (const row of roleRows) {
    const list = roleMap.get(row.user_id) ?? [];
    list.push(row.role);
    roleMap.set(row.user_id, list);
  }
  return Promise.all(
    (data ?? []).flatMap((row) => {
      if (!row.profile) return [];
      const profile = row.profile;
      return [
        mapAuthor(profile).then((author) => ({
          ...author,
          joined_at: row.joined_at,
          last_seen_at: new Date().toISOString(),
          roles: roleMap.get(row.user_id) ?? [],
        })),
      ];
    }),
  );
}

export async function listRoles(serverId: string): Promise<RoleRow[]> {
  const { data, error } = await supabase
    .from("server_roles")
    .select("*")
    .eq("server_id", serverId)
    .order("position", { ascending: false });
  if (error) return [];
  return data ?? [];
}

export type RolePermissions = Partial<Record<PermissionKey, boolean>>;

export async function createRole(
  serverId: string,
  name: string,
  color: string,
  permissions: RolePermissions,
): Promise<RoleRow> {
  const { data, error } = await supabase
    .from("server_roles")
    .insert({ server_id: serverId, name, color, permissions, position: 50 })
    .select()
    .single();
  fail(error);
  if (!data) throw new Error("could not create role");
  return data;
}

export async function updateRole(
  roleId: string,
  input: { name?: string; color?: string; permissions?: RolePermissions },
): Promise<void> {
  const payload: { name?: string; color?: string; permissions?: RolePermissions } = {};
  if (input.name !== undefined) payload.name = input.name;
  if (input.color !== undefined) payload.color = input.color;
  if (input.permissions !== undefined) payload.permissions = input.permissions;
  const { error } = await supabase.from("server_roles").update(payload).eq("id", roleId);
  fail(error);
}

export async function deleteRole(roleId: string): Promise<void> {
  const { error } = await supabase.from("server_roles").delete().eq("id", roleId);
  fail(error);
}

export async function listMemberRoles(
  serverId: string,
): Promise<{ user_id: string; role_id: string; role: RoleRow }[]> {
  const { data, error } = await supabase
    .from("server_member_roles")
    .select("*")
    .eq("server_id", serverId);
  if (error) return [];
  const roles = await listRoles(serverId);
  const roleMap = new Map(roles.map((role) => [role.id, role]));
  return (data ?? []).flatMap((row) => {
    const role = roleMap.get(row.role_id);
    return role ? [{ user_id: row.user_id, role_id: row.role_id, role }] : [];
  });
}

export async function assignRole(serverId: string, userId: string, roleId: string): Promise<void> {
  const { error } = await supabase
    .from("server_member_roles")
    .insert({ server_id: serverId, user_id: userId, role_id: roleId });
  fail(error);
}

export async function removeRole(serverId: string, userId: string, roleId: string): Promise<void> {
  const { error } = await supabase
    .from("server_member_roles")
    .delete()
    .eq("server_id", serverId)
    .eq("user_id", userId)
    .eq("role_id", roleId);
  fail(error);
}

export async function kickMember(serverId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from("server_members")
    .delete()
    .eq("server_id", serverId)
    .eq("user_id", userId);
  fail(error);
}

export async function myPermissions(
  serverId: string,
  ownerId: string,
): Promise<Record<PermissionKey, boolean>> {
  const all: Record<PermissionKey, boolean> = {
    manage_server: false,
    manage_channels: false,
    manage_roles: false,
    manage_members: false,
    manage_messages: false,
    send_messages: true,
    view_channels: true,
    create_invites: true,
  };
  const me = await getCurrentUserId();
  if (me === ownerId) {
    return Object.fromEntries(Object.keys(all).map((key) => [key, true])) as Record<
      PermissionKey,
      boolean
    >;
  }
  const rows = await listMemberRoles(serverId);
  for (const row of rows) {
    if (row.user_id !== me) continue;
    const perms = (row.role.permissions ?? {}) as Record<string, unknown>;
    if (perms["all"] === true) {
      return Object.fromEntries(Object.keys(all).map((key) => [key, true])) as Record<
        PermissionKey,
        boolean
      >;
    }
    for (const key of Object.keys(all) as PermissionKey[]) {
      if (perms[key] === true) all[key] = true;
      if (perms[key] === false) all[key] = false;
    }
  }
  return all;
}

export async function listChannelAccess(channelId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("channel_role_access")
    .select("role_id")
    .eq("channel_id", channelId);
  if (error) return [];
  return (data ?? []).map((row) => row.role_id);
}

export async function setChannelAccess(channelId: string, roleIds: string[]): Promise<void> {
  const { error: deleteError } = await supabase
    .from("channel_role_access")
    .delete()
    .eq("channel_id", channelId);
  if (deleteError) fail(deleteError);
  if (!roleIds.length) return;
  const { error } = await supabase
    .from("channel_role_access")
    .insert(roleIds.map((role_id) => ({ channel_id: channelId, role_id })));
  fail(error);
}

export async function inviteToServer(serverId: string, username: string): Promise<string> {
  const { data, error } = await supabase.rpc("invite_to_server", {
    _server: serverId,
    _username: username.replace(/^@/, "").trim(),
  });
  fail(error);
  if (!data) throw new Error("invite failed");
  return data;
}

export async function listIncomingInvites(): Promise<ServerInvite[]> {
  const { data, error } = await supabase.rpc("my_invites");
  if (error) return [];
  return Promise.all(
    (data ?? []).map(async (row) => ({
      id: row.invite_id,
      server_id: row.server_id,
      inviter_id: row.inviter_id,
      invitee_id: "",
      status: "pending",
      created_at: row.created_at,
      responded_at: null,
      server: {
        id: row.server_id,
        name: row.server_name,
        icon_url: await resolveMedia(row.server_icon_url),
      },
      inviter: {
        id: row.inviter_id,
        username: row.inviter_username,
        display_name: row.inviter_name,
        avatar_url: await resolveMedia(row.inviter_avatar_url),
      },
    })),
  );
}

export async function listPendingInvites(
  serverId: string,
): Promise<{ id: string; invitee: Author; created_at: string }[]> {
  const { data, error } = await supabase.rpc("server_pending_invites", { _server: serverId });
  if (error) return [];
  return Promise.all(
    (data ?? []).map(async (row) => ({
      id: row.invite_id,
      created_at: row.created_at,
      invitee: {
        id: row.invitee_id,
        username: row.invitee_username,
        display_name: row.invitee_name,
        avatar_url: await resolveMedia(row.invitee_avatar_url),
      },
    })),
  );
}

export async function acceptInvite(inviteId: string): Promise<string> {
  const { data, error } = await supabase.rpc("accept_server_invite", { _invite: inviteId });
  fail(error);
  if (!data) throw new Error("invite unavailable");
  return data;
}

export async function declineInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc("decline_server_invite", { _invite: inviteId });
  fail(error);
}

export async function cancelInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.from("server_invites").delete().eq("id", inviteId);
  fail(error);
}

// ------------------------------------------------------------------ friends

export type Friendship = {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: string;
  created_at: string;
  requester: Author;
  recipient: Author;
};

function fallbackAuthor(id: string): Author {
  return { id, username: "unknown", display_name: "Unknown", avatar_url: null };
}

export async function listFriendships(): Promise<Friendship[]> {
  const { data, error } = await supabase
    .from("friendships")
    .select(
      "*, requester:profiles!friendships_requester_id_fkey(id,username,display_name,avatar_url), recipient:profiles!friendships_recipient_id_fkey(id,username,display_name,avatar_url)",
    )
    .order("created_at", { ascending: false })
    .limit(200);
  fail(error);
  return Promise.all(
    (data ?? []).map(async (row) => ({
      id: row.id,
      requester_id: row.requester_id,
      recipient_id: row.recipient_id,
      status: row.status,
      created_at: row.created_at,
      requester: row.requester ? await mapAuthor(row.requester) : fallbackAuthor(row.requester_id),
      recipient: row.recipient ? await mapAuthor(row.recipient) : fallbackAuthor(row.recipient_id),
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

export async function blockUser(userId: string): Promise<void> {
  const me = await getCurrentUserId();
  const { error } = await supabase
    .from("user_blocks")
    .insert({ blocker_id: me, blocked_id: userId });
  fail(error);
}

export async function unblockUser(userId: string): Promise<void> {
  const me = await getCurrentUserId();
  const { error } = await supabase
    .from("user_blocks")
    .delete()
    .eq("blocker_id", me)
    .eq("blocked_id", userId);
  fail(error);
}

export type BlockRow = { blocked_id: string; blocked: Author };

export async function listBlocks(): Promise<BlockRow[]> {
  const me = await getCurrentUserId();
  const { data, error } = await supabase
    .from("user_blocks")
    .select("blocked_id")
    .eq("blocker_id", me);
  if (error) return [];
  const profiles = await Promise.all(
    (data ?? []).map(async (row) => {
      try {
        const profile = await getPublicProfile(row.blocked_id);
        return {
          blocked_id: row.blocked_id,
          blocked: {
            id: profile.id,
            username: profile.username,
            display_name: profile.display_name,
            avatar_url: profile.avatar_url,
          },
        };
      } catch {
        return null;
      }
    }),
  );
  return profiles.filter((p): p is BlockRow => p !== null);
}

export const searchPeople = searchProfiles;
export const sendFriendRequest = async (userId: string): Promise<void> => {
  const profile = await getPublicProfile(userId);
  await requestFriend(profile.username);
};
export const acceptFriendRequest = acceptFriend;
export const rejectFriendRequest = removeFriend;
export const removeFriendship = removeFriend;

export async function openDirectConversation(friendId: string): Promise<string> {
  const { data, error } = await supabase.rpc("open_direct_conversation", { _friend_id: friendId });
  fail(error);
  if (!data) throw new Error("conversation unavailable");
  return data;
}

// ------------------------------------------------------------------ direct inbox

export async function listDirectThreads(): Promise<DirectThread[]> {
  const { data, error } = await supabase.rpc("direct_inbox");
  if (!error) {
    return Promise.all(
      (data ?? []).map(async (row) => ({
        conversationId: row.conversation_id,
        peer: {
          id: row.peer_id,
          username: row.peer_username,
          display_name: row.peer_display_name,
          avatar_url: await resolveMedia(row.peer_avatar_url),
          last_seen_at: row.peer_last_seen,
          dm_privacy: row.peer_dm_privacy,
        },
        lastMessage: textPreview(row.last_message),
        lastMessageAt: row.last_message_at,
        lastAuthorId: row.last_author_id,
        unread: Number(row.unread),
        pinnedAt: row.pinned_at,
      })),
    );
  }

  const me = await getCurrentUserId();
  const { data: conversations, error: convError } = await supabase
    .from("direct_conversations")
    .select(
      "*, one:profiles!direct_conversations_user_one_id_fkey(id,username,display_name,avatar_url), two:profiles!direct_conversations_user_two_id_fkey(id,username,display_name,avatar_url)",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  fail(convError);
  const { data: recent } = await supabase
    .from("direct_messages")
    .select("conversation_id,content,created_at,author_id")
    .order("created_at", { ascending: false })
    .limit(300);
  const lastByConversation = new Map<
    string,
    { content: string; created_at: string; author_id: string }
  >();
  for (const row of recent ?? []) {
    if (!lastByConversation.has(row.conversation_id)) {
      lastByConversation.set(row.conversation_id, row);
    }
  }
  return Promise.all(
    (conversations ?? []).map(async (row) => {
      const peerRow = (row.user_one_id === me ? row.two : row.one) as {
        id: string;
        username: string;
        display_name: string;
        avatar_url: string | null;
        last_seen_at?: string;
        dm_privacy?: string;
      } | null;
      const last = lastByConversation.get(row.id);
      return {
        conversationId: row.id,
        peer: {
          id: peerRow?.id ?? "",
          username: peerRow?.username ?? "",
          display_name: peerRow?.display_name ?? "",
          avatar_url: await resolveMedia(peerRow?.avatar_url ?? null),
          last_seen_at: peerRow?.last_seen_at ?? new Date().toISOString(),
          dm_privacy: peerRow?.dm_privacy ?? "friends",
        },
        lastMessage: last ? textPreview(last.content) : "",
        lastMessageAt: last?.created_at ?? null,
        lastAuthorId: last?.author_id ?? null,
        unread: 0,
        pinnedAt: null,
      };
    }),
  );
}

export async function pinConversation(conversationId: string, pinned: boolean): Promise<void> {
  const me = await getCurrentUserId();
  if (pinned) {
    const { error } = await supabase
      .from("conversation_pins")
      .upsert({ user_id: me, conversation_id: conversationId });
    fail(error);
  } else {
    const { error } = await supabase
      .from("conversation_pins")
      .delete()
      .eq("user_id", me)
      .eq("conversation_id", conversationId);
    fail(error);
  }
}

// ------------------------------------------------------------------ messages

type PageRow = {
  id: string;
  author_id: string;
  content: string;
  content_length: number;
  reply_to_id: string | null;
  created_at: string;
  edited_at?: string | null;
  pinned_at?: string | null;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

async function attachmentsFor(ids: string[], direct: boolean): Promise<Map<string, Attachment[]>> {
  const grouped = new Map<string, Attachment[]>();
  if (!ids.length) return grouped;
  const query = direct
    ? supabase.from("message_attachments").select("*").in("direct_message_id", ids)
    : supabase.from("message_attachments").select("*").in("channel_message_id", ids);
  const { data, error } = await query;
  if (error) return grouped;
  await Promise.all(
    (data ?? []).map(async (row) => {
      const key = (direct ? row.direct_message_id : row.channel_message_id) ?? "";
      if (!key || row.mime_type === LONG_BODY_MIME) return;
      const list = grouped.get(key) ?? [];
      list.push({
        id: row.id,
        file_name: row.file_name,
        mime_type: row.mime_type,
        size_bytes: row.size_bytes,
        width: row.width,
        height: row.height,
        path: row.storage_path,
        url: await resolveMedia(`attachments:${row.storage_path}`),
      });
      grouped.set(key, list);
    }),
  );
  return grouped;
}

async function reactionsFor(
  ids: string[],
  direct: boolean,
  viewerId: string,
): Promise<Map<string, ReactionSummary[]>> {
  const grouped = new Map<string, ReactionSummary[]>();
  if (!ids.length) return grouped;
  const query = direct
    ? supabase.from("message_reactions").select("*").in("direct_message_id", ids)
    : supabase.from("message_reactions").select("*").in("channel_message_id", ids);
  const { data, error } = await query;
  if (error) return grouped;
  const byKey = new Map<string, Map<string, ReactionSummary>>();
  for (const row of data ?? []) {
    const key = (direct ? row.direct_message_id : row.channel_message_id) ?? "";
    if (!key) continue;
    const emojiMap = byKey.get(key) ?? new Map<string, ReactionSummary>();
    const summary = emojiMap.get(row.emoji) ?? {
      emoji: row.emoji,
      count: 0,
      mine: false,
      users: [],
    };
    summary.count += 1;
    summary.users.push(row.user_id);
    if (row.user_id === viewerId) summary.mine = true;
    emojiMap.set(row.emoji, summary);
    byKey.set(key, emojiMap);
  }
  for (const [key, emojiMap] of byKey) grouped.set(key, [...emojiMap.values()]);
  return grouped;
}

async function buildMessages(rows: PageRow[], direct: boolean): Promise<Message[]> {
  const ids = rows.map((row) => row.id);
  const viewerId = await getCurrentUserId();
  const [attachments, reactions] = await Promise.all([
    attachmentsFor(ids, direct),
    reactionsFor(ids, direct, viewerId),
  ]);
  return Promise.all(
    rows.map(async (row) => {
      const parsed = parseLongBody(row.content);
      return {
        id: row.id,
        author_id: row.author_id,
        content: parsed.text,
        content_length: parsed.longBody?.chars ?? row.content_length,
        reply_to_id: row.reply_to_id,
        created_at: row.created_at,
        edited_at: row.edited_at ?? null,
        pinned_at: row.pinned_at ?? null,
        direct,
        author: await mapAuthor({
          id: row.author_id,
          username: row.username,
          display_name: row.display_name,
          avatar_url: row.avatar_url,
        }),
        attachments: (attachments.get(row.id) ?? []).filter(
          (attachment) => attachment.path !== parsed.longBody?.path,
        ),
        reactions: reactions.get(row.id) ?? [],
        long_body: parsed.longBody,
      };
    }),
  );
}

export async function listMessages(
  roomId: string,
  cursor?: MessageCursor,
  direct = false,
): Promise<Message[]> {
  const args = {
    _room: roomId,
    _direct: direct,
    ...(cursor ? { _before_time: cursor.time, _before_id: cursor.id } : {}),
  };
  const page = await supabase.rpc("nexus_message_page", args);
  let rows: PageRow[] = [];
  if (page.error) {
    if (!isMissing(page.error)) fail(page.error);
    const legacy = await supabase.rpc("message_page", args);
    fail(legacy.error);
    rows = (legacy.data ?? []).map((row) => ({
      ...row,
      reply_to_id: row.reply_to_id ?? null,
      edited_at: null,
      pinned_at: null,
    }));
  } else {
    rows = (page.data ?? []).map((row) => ({ ...row })) as PageRow[];
  }
  return buildMessages(rows.reverse(), direct);
}

export type PendingAttachment = {
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  width?: number | null;
  height?: number | null;
};

export async function sendMessage(input: {
  roomId: string;
  content: string;
  direct: boolean;
  replyToId?: string | null;
  attachments?: PendingAttachment[];
  onBodyProgress?: (percent: number) => void;
}): Promise<string> {
  const author_id = await getCurrentUserId();
  const metrics = messageMetrics(input.content);
  const limitError = validateMessage(input.content, metrics);
  if (limitError) throw new Error(limitError);
  const storeBody = shouldStoreMessageBody(input.content, metrics);
  let bodyPath: string | null = null;
  let content = input.content;

  if (storeBody) {
    input.onBodyProgress?.(0);
    bodyPath = await uploadAttachment(
      new File([input.content], LONG_BODY_FILE_NAME, { type: "text/plain" }),
      input.onBodyProgress,
    );
    content = encodeLongBody(
      {
        path: bodyPath,
        bytes: metrics.bytes,
        chars: metrics.characters,
        words: metrics.words,
      },
      input.content,
    );
  }

  let messageId: string;
  try {
    if (input.direct) {
      const row = {
        conversation_id: input.roomId,
        author_id,
        content,
        reply_to_id: input.replyToId ?? null,
      };
      let { data, error } = await supabase
        .from("direct_messages")
        .insert(row)
        .select("id")
        .single();
      if (error && isMissing(error) && /reply_to_id/i.test(error.message)) {
        const { reply_to_id: _unused, ...legacyRow } = row;
        ({ data, error } = await supabase
          .from("direct_messages")
          .insert(legacyRow)
          .select("id")
          .single());
      }
      fail(error);
      if (!data) throw new Error("send failed");
      messageId = data.id;
    } else {
      const { data, error } = await supabase
        .from("messages")
        .insert({
          channel_id: input.roomId,
          author_id,
          content,
          reply_to_id: input.replyToId ?? null,
        })
        .select("id")
        .single();
      fail(error);
      if (!data) throw new Error("send failed");
      messageId = data.id;
    }
  } catch (error) {
    if (bodyPath) await deleteStoredMedia(`attachments:${bodyPath}`);
    throw error;
  }

  const attachments = input.attachments ?? [];
  const rows = attachments.map((attachment) => ({
    uploader_id: author_id,
    storage_path: attachment.path,
    file_name: attachment.file_name,
    mime_type: attachment.mime_type,
    size_bytes: attachment.size_bytes,
    width: attachment.width ?? null,
    height: attachment.height ?? null,
    ...(input.direct ? { direct_message_id: messageId } : { channel_message_id: messageId }),
  }));
  if (bodyPath) {
    rows.push({
      uploader_id: author_id,
      storage_path: bodyPath,
      file_name: LONG_BODY_FILE_NAME,
      mime_type: LONG_BODY_MIME,
      size_bytes: metrics.bytes,
      width: null,
      height: null,
      ...(input.direct ? { direct_message_id: messageId } : { channel_message_id: messageId }),
    });
  }
  if (rows.length) {
    const { error } = await supabase.from("message_attachments").insert(rows);
    if (error) {
      await supabase
        .from(input.direct ? "direct_messages" : "messages")
        .delete()
        .eq("id", messageId);
      if (bodyPath) await deleteStoredMedia(`attachments:${bodyPath}`);
      throw new Error(error.message);
    }
  }
  return messageId;
}

export async function editMessage(
  id: string,
  content: string,
  direct: boolean,
  options: { previousBodyPath?: string | null; onBodyProgress?: (percent: number) => void } = {},
): Promise<void> {
  const table = direct ? "direct_messages" : "messages";
  const edited_at = new Date().toISOString();
  const metrics = messageMetrics(content);
  const limitError = validateMessage(content, metrics);
  if (limitError) throw new Error(limitError);
  const storeBody = shouldStoreMessageBody(content, metrics);
  let bodyPath: string | null = null;
  let nextContent = content;

  if (storeBody) {
    options.onBodyProgress?.(0);
    bodyPath = await uploadAttachment(
      new File([content], LONG_BODY_FILE_NAME, { type: "text/plain" }),
      options.onBodyProgress,
    );
    nextContent = encodeLongBody(
      {
        path: bodyPath,
        bytes: metrics.bytes,
        chars: metrics.characters,
        words: metrics.words,
      },
      content,
    );
    const { error: attachError } = await supabase.from("message_attachments").insert({
      uploader_id: await getCurrentUserId(),
      storage_path: bodyPath,
      file_name: LONG_BODY_FILE_NAME,
      mime_type: LONG_BODY_MIME,
      size_bytes: metrics.bytes,
      ...(direct ? { direct_message_id: id } : { channel_message_id: id }),
    });
    if (attachError) {
      await deleteStoredMedia(`attachments:${bodyPath}`);
      throw new Error(attachError.message);
    }
  }

  let { data, error } = await supabase
    .from(table)
    .update({ content: nextContent, edited_at })
    .eq("id", id)
    .select("id");
  if (error && isMissing(error) && /edited_at/i.test(error.message)) {
    ({ data, error } = await supabase
      .from(table)
      .update({ content: nextContent })
      .eq("id", id)
      .select("id"));
  }
  if (error || !data?.length) {
    if (bodyPath) {
      await supabase.from("message_attachments").delete().eq("storage_path", bodyPath);
      await deleteStoredMedia(`attachments:${bodyPath}`);
    }
    if (error) throw new Error(error.message);
    throw new Error("edit not permitted");
  }

  if (options.previousBodyPath && options.previousBodyPath !== bodyPath) {
    await supabase
      .from("message_attachments")
      .delete()
      .eq("storage_path", options.previousBodyPath);
    await deleteStoredMedia(`attachments:${options.previousBodyPath}`);
  }
}

export async function deleteMessage(id: string, direct: boolean): Promise<void> {
  const table = direct ? "direct_messages" : "messages";
  const { data: attachments } = await supabase
    .from("message_attachments")
    .select("storage_path")
    .eq(direct ? "direct_message_id" : "channel_message_id", id);
  const { error } = await supabase.from(table).delete().eq("id", id);
  fail(error);
  for (const attachment of attachments ?? []) {
    await deleteStoredMedia(`attachments:${attachment.storage_path}`);
  }
}

export async function toggleReaction(id: string, emoji: string, direct: boolean): Promise<void> {
  const me = await getCurrentUserId();
  const existing = direct
    ? await supabase
        .from("message_reactions")
        .select("id")
        .eq("direct_message_id", id)
        .eq("user_id", me)
        .eq("emoji", emoji)
        .maybeSingle()
    : await supabase
        .from("message_reactions")
        .select("id")
        .eq("channel_message_id", id)
        .eq("user_id", me)
        .eq("emoji", emoji)
        .maybeSingle();
  if (existing.error) fail(existing.error);
  if (existing.data) {
    const { error } = await supabase.from("message_reactions").delete().eq("id", existing.data.id);
    fail(error);
    return;
  }
  const { error } = await supabase
    .from("message_reactions")
    .insert(
      direct
        ? { direct_message_id: id, user_id: me, emoji }
        : { channel_message_id: id, user_id: me, emoji },
    );
  fail(error);
}

export async function setMessagePin(id: string, direct: boolean, pinned: boolean): Promise<void> {
  const { error } = await supabase.rpc("set_message_pin", {
    _id: id,
    _direct: direct,
    _pinned: pinned,
  });
  fail(error);
}

export async function listPinnedMessages(roomId: string, direct: boolean): Promise<Message[]> {
  if (direct) {
    const { data, error } = await supabase
      .from("direct_messages")
      .select(
        "id,author_id,content,created_at,edited_at,pinned_at,reply_to_id, author:profiles(id,username,display_name,avatar_url)",
      )
      .eq("conversation_id", roomId)
      .not("pinned_at", "is", null)
      .order("pinned_at", { ascending: false })
      .limit(30);
    if (error) return [];
    return Promise.all(
      (data ?? []).map(async (row) => ({
        id: row.id,
        author_id: row.author_id,
        content: row.content,
        content_length: row.content.length,
        reply_to_id: row.reply_to_id ?? null,
        created_at: row.created_at,
        edited_at: row.edited_at,
        pinned_at: row.pinned_at,
        direct: true,
        author: row.author ? await mapAuthor(row.author) : null,
        attachments: [],
        reactions: [],
      })),
    );
  }

  const { data, error } = await supabase
    .from("messages")
    .select(
      "id,author_id,content,created_at,edited_at,pinned_at,reply_to_id, author:profiles(id,username,display_name,avatar_url)",
    )
    .eq("channel_id", roomId)
    .not("pinned_at", "is", null)
    .order("pinned_at", { ascending: false })
    .limit(30);
  if (error) return [];
  return Promise.all(
    (data ?? []).map(async (row) => ({
      id: row.id,
      author_id: row.author_id,
      content: row.content,
      content_length: row.content.length,
      reply_to_id: row.reply_to_id,
      created_at: row.created_at,
      edited_at: row.edited_at,
      pinned_at: row.pinned_at,
      direct: false,
      author: row.author ? await mapAuthor(row.author) : null,
      attachments: [],
      reactions: [],
    })),
  );
}

export async function saveMessage(message: Message, note = ""): Promise<void> {
  const me = await getCurrentUserId();
  const { error } = await supabase.from("saved_messages").insert({
    user_id: me,
    source_type: message.direct ? "direct" : "channel",
    source_id: message.id,
    room_id: null,
    author_id: message.author_id,
    content: message.content,
    attachment_count: message.attachments.length,
    note,
  });
  fail(error);
}

export async function listSavedMessages(): Promise<SavedMessage[]> {
  const me = await getCurrentUserId();
  const { data, error } = await supabase
    .from("saved_messages")
    .select("*")
    .eq("user_id", me)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return [];
  return data ?? [];
}

export async function deleteSavedMessage(id: string): Promise<void> {
  const { error } = await supabase.from("saved_messages").delete().eq("id", id);
  fail(error);
}

export async function updateSavedNote(id: string, note: string): Promise<void> {
  const { error } = await supabase.from("saved_messages").update({ note }).eq("id", id);
  fail(error);
}

export async function getMessageText(id: string, direct: boolean): Promise<string> {
  const { data, error } = await supabase
    .from(direct ? "direct_messages" : "messages")
    .select("content")
    .eq("id", id)
    .single();
  fail(error);
  if (!data) throw new Error("message unavailable");
  const parsed = parseLongBody(data.content);
  if (parsed.longBody) return fetchStoredBody(parsed.longBody.path);
  return data.content;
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

// ------------------------------------------------------------------ read state

export async function markRoomRead(
  roomId: string,
  roomType: "channel" | "direct",
  at: string,
): Promise<void> {
  const { error } = await supabase.rpc("set_read_state", {
    _room: roomId,
    _room_type: roomType,
    _at: at,
  });
  if (error) return;
}

export async function getPeerReadAt(conversationId: string): Promise<string | null> {
  const me = await getCurrentUserId();
  const { data, error } = await supabase
    .from("read_states")
    .select("user_id,last_read_at")
    .eq("room_id", conversationId)
    .eq("room_type", "direct")
    .neq("user_id", me)
    .order("last_read_at", { ascending: false })
    .limit(1);
  if (error || !data?.length) return null;
  return data[0]?.last_read_at ?? null;
}

export async function purgeOldMessages(days: number): Promise<{ channel: number; direct: number }> {
  const { data, error } = await supabase.rpc("purge_old_messages", { _days: days });
  fail(error);
  const row = data?.[0];
  return { channel: Number(row?.channel_deleted ?? 0), direct: Number(row?.direct_deleted ?? 0) };
}

// ------------------------------------------------------------------ notifications

export async function listNotifications(): Promise<Notification[]> {
  const me = await getCurrentUserId();
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", me)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) return [];
  return (data ?? []).map((row) => ({ ...row, actor: null }));
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);
  fail(error);
}

export async function markAllNotificationsRead(): Promise<void> {
  const me = await getCurrentUserId();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", me)
    .is("read_at", null);
  fail(error);
}

// ------------------------------------------------------------------ prompts

export async function listPrompts(): Promise<Prompt[]> {
  const me = await getCurrentUserId();
  const { data, error } = await supabase
    .from("prompts")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(300);
  if (error) return [];
  return (data ?? []).map((row) => ({ ...row, shared: row.owner_id !== me }));
}

export async function createPrompt(input: {
  title: string;
  description: string;
  content: string;
  tags: string[];
}): Promise<PromptRow> {
  const owner_id = await getCurrentUserId();
  const { data, error } = await supabase
    .from("prompts")
    .insert({ ...input, owner_id })
    .select()
    .single();
  fail(error);
  if (!data) throw new Error("could not create prompt");
  await supabase.from("prompt_versions").insert({
    prompt_id: data.id,
    title: data.title,
    content: data.content,
    created_by: owner_id,
  });
  return data;
}

export async function updatePrompt(
  promptId: string,
  input: Partial<Pick<PromptRow, "title" | "description" | "content" | "tags" | "is_favorite">>,
): Promise<void> {
  const me = await getCurrentUserId();
  const { data: current } = await supabase
    .from("prompts")
    .select("title,content")
    .eq("id", promptId)
    .maybeSingle();
  if (current) {
    await supabase.from("prompt_versions").insert({
      prompt_id: promptId,
      title: current.title,
      content: current.content,
      created_by: me,
    });
  }
  const { error } = await supabase
    .from("prompts")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", promptId);
  fail(error);
}

export async function deletePrompt(promptId: string): Promise<void> {
  const { error } = await supabase.from("prompts").delete().eq("id", promptId);
  fail(error);
}

export async function togglePromptFavorite(promptId: string, favorite: boolean): Promise<void> {
  const { error } = await supabase
    .from("prompts")
    .update({ is_favorite: favorite })
    .eq("id", promptId);
  fail(error);
}

export async function listPromptVersions(promptId: string): Promise<PromptVersion[]> {
  const { data, error } = await supabase
    .from("prompt_versions")
    .select("*")
    .eq("prompt_id", promptId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return [];
  return data ?? [];
}

export async function restorePromptVersion(
  promptId: string,
  version: PromptVersion,
): Promise<void> {
  await updatePrompt(promptId, { title: version.title, content: version.content });
}

export async function sharePrompt(promptId: string, username: string): Promise<void> {
  const { error } = await supabase.rpc("share_prompt", {
    _prompt: promptId,
    _username: username.replace(/^@/, "").trim(),
  });
  fail(error);
}

// ------------------------------------------------------------------ kanban

export async function listKanbanTasks(channelId: string): Promise<KanbanTask[]> {
  const { data, error } = await supabase
    .from("kanban_tasks")
    .select("*")
    .eq("channel_id", channelId)
    .order("position")
    .order("created_at");
  if (error) return [];
  const assigneeIds = [
    ...new Set((data ?? []).flatMap((row) => (row.assignee_id ? [row.assignee_id] : []))),
  ];
  const assignees = new Map<string, Author>();
  if (assigneeIds.length) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id,username,display_name,avatar_url")
      .in("id", assigneeIds);
    for (const profile of profiles ?? []) {
      assignees.set(profile.id, await mapAuthor(profile));
    }
  }
  return (data ?? []).map((row) => ({
    ...row,
    assignee: row.assignee_id ? (assignees.get(row.assignee_id) ?? null) : null,
  }));
}

export async function createKanbanTask(input: {
  channelId: string;
  title: string;
  description?: string;
  status?: KanbanStatus;
  priority?: string;
  assigneeId?: string | null;
  dueDate?: string | null;
  promptId?: string | null;
}): Promise<KanbanTaskRow> {
  const created_by = await getCurrentUserId();
  const { data, error } = await supabase
    .from("kanban_tasks")
    .insert({
      channel_id: input.channelId,
      title: input.title,
      description: input.description ?? "",
      status: input.status ?? "todo",
      priority: input.priority ?? "normal",
      assignee_id: input.assigneeId ?? null,
      due_date: input.dueDate ?? null,
      prompt_id: input.promptId ?? null,
      created_by,
      position: Date.now(),
    })
    .select()
    .single();
  fail(error);
  if (!data) throw new Error("could not create task");
  return data;
}

export async function updateKanbanTask(
  id: string,
  input: Partial<
    Pick<
      KanbanTaskRow,
      "title" | "description" | "status" | "priority" | "assignee_id" | "due_date" | "position"
    >
  >,
): Promise<void> {
  const { error } = await supabase
    .from("kanban_tasks")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id);
  fail(error);
}

export async function deleteKanbanTask(id: string): Promise<void> {
  const { error } = await supabase.from("kanban_tasks").delete().eq("id", id);
  fail(error);
}

// ------------------------------------------------------------------ files + search

export async function listFiles(): Promise<FileItem[]> {
  const { data, error } = await supabase
    .from("message_attachments")
    .select("*")
    .neq("mime_type", LONG_BODY_MIME)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return [];
  const channelMessageIds = (data ?? []).flatMap((row) =>
    row.channel_message_id ? [row.channel_message_id] : [],
  );
  const roomByMessage = new Map<string, { roomId: string; roomName: string }>();
  if (channelMessageIds.length) {
    const { data: messages } = await supabase
      .from("messages")
      .select("id,channel_id")
      .in("id", channelMessageIds);
    const channelIds = [...new Set((messages ?? []).map((row) => row.channel_id))];
    const { data: channels } = channelIds.length
      ? await supabase.from("channels").select("id,name,server_id").in("id", channelIds)
      : { data: [] as { id: string; name: string; server_id: string }[] };
    const channelName = new Map((channels ?? []).map((row) => [row.id, row.name]));
    for (const message of messages ?? []) {
      roomByMessage.set(message.id, {
        roomId: message.channel_id,
        roomName: channelName.get(message.channel_id) ?? "",
      });
    }
  }
  return Promise.all(
    (data ?? []).map(async (row) => {
      const room = row.channel_message_id ? roomByMessage.get(row.channel_message_id) : undefined;
      return {
        id: row.id,
        file_name: row.file_name,
        mime_type: row.mime_type,
        size_bytes: row.size_bytes,
        width: row.width,
        height: row.height,
        path: row.storage_path,
        url: await resolveMedia(`attachments:${row.storage_path}`),
        created_at: row.created_at,
        uploader_id: row.uploader_id,
        channel_message_id: row.channel_message_id,
        direct_message_id: row.direct_message_id,
        room_id: room?.roomId ?? null,
        room_name: room?.roomName ?? null,
      };
    }),
  );
}

export async function searchEverything(query: string): Promise<SearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const pattern = `%${q}%`;
  const hits: SearchHit[] = [];

  const people = await searchProfiles(q);
  for (const person of people.slice(0, 6)) {
    hits.push({
      kind: "person",
      id: person.id,
      title: person.display_name || person.username,
      subtitle: `@${person.username}`,
      href: `/app/u/${person.id}`,
      avatar_url: person.avatar_url,
    });
  }

  const { data: channels } = await supabase
    .from("channels")
    .select("id,name,server_id,servers(name)")
    .ilike("name", pattern)
    .limit(8);
  for (const channel of channels ?? []) {
    hits.push({
      kind: "channel",
      id: channel.id,
      title: `#${channel.name}`,
      subtitle: channel.servers?.name ?? "",
      href: `/app/servers/${channel.server_id}/${channel.id}`,
    });
  }

  const me = await getCurrentUserId();
  const { data: prompts } = await supabase
    .from("prompts")
    .select("id,title,description,updated_at")
    .or(`title.ilike.${pattern},content.ilike.${pattern},description.ilike.${pattern}`)
    .limit(8);
  for (const prompt of prompts ?? []) {
    hits.push({
      kind: "prompt",
      id: prompt.id,
      title: prompt.title,
      subtitle: prompt.description,
      href: `/app/prompts?prompt=${prompt.id}`,
      created_at: prompt.updated_at,
    });
  }

  const { data: channelMessages } = await supabase
    .from("messages")
    .select("id,content,created_at,channel_id,channels(name,server_id)")
    .ilike("content", pattern)
    .order("created_at", { ascending: false })
    .limit(10);
  for (const message of channelMessages ?? []) {
    const channel = message.channels;
    hits.push({
      kind: "message",
      id: message.id,
      title: textPreview(message.content).slice(0, 140),
      subtitle: channel ? `#${channel.name}` : "",
      href: channel
        ? `/app/servers/${channel.server_id}/${message.channel_id}#message-${message.id}`
        : "/app/messages",
      created_at: message.created_at,
    });
  }

  const { data: directMessages } = await supabase
    .from("direct_messages")
    .select("id,content,created_at,conversation_id")
    .ilike("content", pattern)
    .order("created_at", { ascending: false })
    .limit(10);
  const threads = directMessages?.length ? await listDirectThreads() : [];
  const threadMap = new Map(threads.map((thread) => [thread.conversationId, thread]));
  for (const message of directMessages ?? []) {
    const thread = threadMap.get(message.conversation_id);
    hits.push({
      kind: "message",
      id: message.id,
      title: textPreview(message.content).slice(0, 140),
      subtitle: thread ? thread.peer.display_name || thread.peer.username : "",
      href: `/app/messages/${message.conversation_id}#message-${message.id}`,
      created_at: message.created_at,
    });
  }

  const { data: files } = await supabase
    .from("message_attachments")
    .select("id,file_name,size_bytes,created_at")
    .neq("mime_type", LONG_BODY_MIME)
    .ilike("file_name", pattern)
    .order("created_at", { ascending: false })
    .limit(8);
  for (const file of files ?? []) {
    hits.push({
      kind: "file",
      id: file.id,
      title: file.file_name,
      subtitle: `${Math.round(file.size_bytes / 1024)} KB`,
      href: "/app/files",
      created_at: file.created_at,
    });
  }

  void me;
  return hits;
}

// ------------------------------------------------------------------ storage uploads

function storageObjectUrl(path: string): string {
  const base = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/+$/, "");
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/attachments/${encoded}`;
}

export async function uploadAttachment(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const id = await getCurrentUserId();
  const extension = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${id}/${crypto.randomUUID()}.${extension || "bin"}`;
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  const key = String(import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "");

  try {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", storageObjectUrl(path));
      xhr.setRequestHeader("apikey", key);
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      xhr.setRequestHeader("x-upsert", "false");
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error(`upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error("upload failed"));
      xhr.send(file);
    });
    onProgress?.(100);
    return path;
  } catch {
    const { error } = await supabase.storage.from("attachments").upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    fail(error);
    onProgress?.(100);
    return path;
  }
}

export async function uploadServerImage(
  serverId: string,
  file: File,
  kind: "icon" | "banner",
): Promise<string> {
  const extension = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `servers/${serverId}/${kind}-${crypto.randomUUID()}.${extension || "png"}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  fail(error);
  return `avatars:${path}`;
}
