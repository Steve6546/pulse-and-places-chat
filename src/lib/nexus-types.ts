import type { Tables } from "@/integrations/supabase/types";
import type { LongBodyMeta } from "@/lib/long-message";

export type ProfileRow = Tables<"profiles">;
export type ServerRow = Tables<"servers">;
export type ChannelRow = Tables<"channels">;
export type RoleRow = Tables<"server_roles">;
export type KanbanTaskRow = Tables<"kanban_tasks">;
export type PromptRow = Tables<"prompts">;
export type SavedMessageRow = Tables<"saved_messages">;
export type NotificationRow = Tables<"notifications">;
export type ServerInviteRow = Tables<"server_invites">;

export type Author = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

export type Profile = ProfileRow & {
  avatar_source: string | null;
  cover_source: string | null;
  animated_source: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  animated_avatar_url: string | null;
};

export type Attachment = {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  path: string;
  url: string | null;
};

export type ReactionSummary = {
  emoji: string;
  count: number;
  mine: boolean;
  users: string[];
};

export type Message = {
  id: string;
  author_id: string;
  content: string;
  content_length: number;
  reply_to_id: string | null;
  created_at: string;
  edited_at: string | null;
  pinned_at: string | null;
  direct: boolean;
  author: Author | null;
  attachments: Attachment[];
  reactions: ReactionSummary[];
  long_body?: LongBodyMeta | null;
};

export type MessageCursor = { time: string; id: string };

export type DirectThread = {
  conversationId: string;
  peer: Author & { last_seen_at: string; dm_privacy: string };
  lastMessage: string;
  lastMessageAt: string | null;
  lastAuthorId: string | null;
  unread: number;
  pinnedAt: string | null;
};

export type ChannelUnread = { channelId: string; unread: number };

export type ServerMember = Author & {
  joined_at: string;
  roles: RoleRow[];
  last_seen_at: string;
};

export type PermissionKey =
  | "manage_server"
  | "manage_channels"
  | "manage_roles"
  | "manage_members"
  | "manage_messages"
  | "send_messages"
  | "view_channels"
  | "create_invites";

export type ServerInvite = ServerInviteRow & {
  server: Pick<ServerRow, "id" | "name" | "icon_url"> | null;
  inviter: Author | null;
};

export type Notification = NotificationRow & {
  actor: Author | null;
};

export type Prompt = PromptRow & { shared: boolean };

export type PromptVersion = {
  id: string;
  prompt_id: string;
  title: string;
  content: string;
  created_at: string;
  created_by: string;
};

export type SavedMessage = SavedMessageRow;

export type KanbanStatus = "backlog" | "todo" | "doing" | "review" | "done";

export type KanbanTask = KanbanTaskRow & {
  assignee: Author | null;
};

export type FileItem = Attachment & {
  created_at: string;
  uploader_id: string;
  channel_message_id: string | null;
  direct_message_id: string | null;
  room_id: string | null;
  room_name: string | null;
};

export type SearchHit = {
  kind: "person" | "message" | "channel" | "prompt" | "file";
  id: string;
  title: string;
  subtitle: string;
  href: string;
  avatar_url?: string | null;
  created_at?: string | null;
};

export type SendAttachmentInput = {
  file: File;
  path: string;
  width?: number | null;
  height?: number | null;
};
