import type { Database, Json } from "@/integrations/supabase/types";

// Contract for the existing optional platform upgrade in 0004/0005.
// This describes API expectations, not the live schema. Missing-schema fallbacks
// in chat-api keep core chat available until that upgrade is applied.
type ApiTable<Row, Required extends keyof Row = never, Relationships extends unknown[] = []> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: Relationships;
};

type ExtendTable<T extends { Row: unknown; Insert: unknown; Update: unknown }, Extra> = Omit<
  T,
  "Row" | "Insert" | "Update"
> & {
  Row: T["Row"] & Extra;
  Insert: T["Insert"] & Partial<Extra>;
  Update: T["Update"] & Partial<Extra>;
};

type PlatformTables = {
  server_roles: ApiTable<
    {
      id: string;
      server_id: string;
      name: string;
      color: string;
      position: number;
      permissions: Json;
      is_default: boolean;
      created_at: string;
    },
    "server_id" | "name",
    [
      {
        foreignKeyName: "server_roles_server_id_fkey";
        columns: ["server_id"];
        isOneToOne: false;
        referencedRelation: "servers";
        referencedColumns: ["id"];
      },
    ]
  >;
  server_member_roles: ApiTable<
    {
      server_id: string;
      user_id: string;
      role_id: string;
    },
    "server_id" | "user_id" | "role_id",
    [
      {
        foreignKeyName: "server_member_roles_server_id_fkey";
        columns: ["server_id"];
        isOneToOne: false;
        referencedRelation: "servers";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "server_member_roles_user_id_fkey";
        columns: ["user_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "server_member_roles_role_id_fkey";
        columns: ["role_id"];
        isOneToOne: false;
        referencedRelation: "server_roles";
        referencedColumns: ["id"];
      },
    ]
  >;
  channel_role_access: ApiTable<
    {
      channel_id: string;
      role_id: string;
    },
    "channel_id" | "role_id",
    [
      {
        foreignKeyName: "channel_role_access_channel_id_fkey";
        columns: ["channel_id"];
        isOneToOne: false;
        referencedRelation: "channels";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "channel_role_access_role_id_fkey";
        columns: ["role_id"];
        isOneToOne: false;
        referencedRelation: "server_roles";
        referencedColumns: ["id"];
      },
    ]
  >;
  server_invites: ApiTable<
    {
      id: string;
      server_id: string;
      inviter_id: string;
      invitee_id: string;
      status: string;
      created_at: string;
      responded_at: string | null;
    },
    "server_id" | "inviter_id" | "invitee_id",
    [
      {
        foreignKeyName: "server_invites_server_id_fkey";
        columns: ["server_id"];
        isOneToOne: false;
        referencedRelation: "servers";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "server_invites_inviter_id_fkey";
        columns: ["inviter_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "server_invites_invitee_id_fkey";
        columns: ["invitee_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  notifications: ApiTable<
    {
      id: string;
      user_id: string;
      type: string;
      title: string;
      body: string;
      data: Json;
      read_at: string | null;
      created_at: string;
    },
    "user_id" | "type",
    [
      {
        foreignKeyName: "notifications_user_id_fkey";
        columns: ["user_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  user_blocks: ApiTable<
    {
      blocker_id: string;
      blocked_id: string;
      created_at: string;
    },
    "blocker_id" | "blocked_id",
    [
      {
        foreignKeyName: "user_blocks_blocker_id_fkey";
        columns: ["blocker_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "user_blocks_blocked_id_fkey";
        columns: ["blocked_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  message_attachments: ApiTable<
    {
      id: string;
      channel_message_id: string | null;
      direct_message_id: string | null;
      uploader_id: string;
      storage_path: string;
      file_name: string;
      mime_type: string;
      size_bytes: number;
      width: number | null;
      height: number | null;
      created_at: string;
    },
    "uploader_id" | "storage_path",
    [
      {
        foreignKeyName: "message_attachments_channel_message_id_fkey";
        columns: ["channel_message_id"];
        isOneToOne: false;
        referencedRelation: "messages";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "message_attachments_direct_message_id_fkey";
        columns: ["direct_message_id"];
        isOneToOne: false;
        referencedRelation: "direct_messages";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "message_attachments_uploader_id_fkey";
        columns: ["uploader_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  message_reactions: ApiTable<
    {
      id: string;
      channel_message_id: string | null;
      direct_message_id: string | null;
      user_id: string;
      emoji: string;
      created_at: string;
    },
    "user_id" | "emoji",
    [
      {
        foreignKeyName: "message_reactions_channel_message_id_fkey";
        columns: ["channel_message_id"];
        isOneToOne: false;
        referencedRelation: "messages";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "message_reactions_direct_message_id_fkey";
        columns: ["direct_message_id"];
        isOneToOne: false;
        referencedRelation: "direct_messages";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "message_reactions_user_id_fkey";
        columns: ["user_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  read_states: ApiTable<
    {
      user_id: string;
      room_id: string;
      room_type: string;
      last_read_at: string;
      updated_at: string;
    },
    "user_id" | "room_id" | "room_type",
    [
      {
        foreignKeyName: "read_states_user_id_fkey";
        columns: ["user_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  conversation_pins: ApiTable<
    {
      user_id: string;
      conversation_id: string;
      pinned_at: string;
    },
    "user_id" | "conversation_id",
    [
      {
        foreignKeyName: "conversation_pins_user_id_fkey";
        columns: ["user_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "conversation_pins_conversation_id_fkey";
        columns: ["conversation_id"];
        isOneToOne: false;
        referencedRelation: "direct_conversations";
        referencedColumns: ["id"];
      },
    ]
  >;
  saved_messages: ApiTable<
    {
      id: string;
      user_id: string;
      source_type: string;
      source_id: string;
      room_id: string | null;
      author_id: string | null;
      content: string;
      attachment_count: number;
      note: string;
      created_at: string;
    },
    "user_id" | "source_type" | "source_id" | "content",
    [
      {
        foreignKeyName: "saved_messages_user_id_fkey";
        columns: ["user_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  prompts: ApiTable<
    {
      id: string;
      owner_id: string;
      title: string;
      description: string;
      content: string;
      tags: string[];
      is_favorite: boolean;
      created_at: string;
      updated_at: string;
    },
    "owner_id",
    [
      {
        foreignKeyName: "prompts_owner_id_fkey";
        columns: ["owner_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  prompt_versions: ApiTable<
    {
      id: string;
      prompt_id: string;
      title: string;
      content: string;
      created_by: string;
      created_at: string;
    },
    "prompt_id" | "created_by",
    [
      {
        foreignKeyName: "prompt_versions_prompt_id_fkey";
        columns: ["prompt_id"];
        isOneToOne: false;
        referencedRelation: "prompts";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "prompt_versions_created_by_fkey";
        columns: ["created_by"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  prompt_shares: ApiTable<
    {
      id: string;
      prompt_id: string;
      shared_with: string;
      can_edit: boolean;
      created_at: string;
    },
    "prompt_id" | "shared_with",
    [
      {
        foreignKeyName: "prompt_shares_prompt_id_fkey";
        columns: ["prompt_id"];
        isOneToOne: false;
        referencedRelation: "prompts";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "prompt_shares_shared_with_fkey";
        columns: ["shared_with"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
  kanban_tasks: ApiTable<
    {
      id: string;
      channel_id: string;
      title: string;
      description: string;
      status: string;
      position: number;
      priority: string;
      assignee_id: string | null;
      due_date: string | null;
      prompt_id: string | null;
      created_by: string;
      created_at: string;
      updated_at: string;
    },
    "channel_id" | "created_by",
    [
      {
        foreignKeyName: "kanban_tasks_channel_id_fkey";
        columns: ["channel_id"];
        isOneToOne: false;
        referencedRelation: "channels";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "kanban_tasks_assignee_id_fkey";
        columns: ["assignee_id"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "kanban_tasks_prompt_id_fkey";
        columns: ["prompt_id"];
        isOneToOne: false;
        referencedRelation: "prompts";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "kanban_tasks_created_by_fkey";
        columns: ["created_by"];
        isOneToOne: false;
        referencedRelation: "profiles";
        referencedColumns: ["id"];
      },
    ]
  >;
};
type PlatformColumns = {
  profiles: {
    cover_url: string | null;
    animated_avatar_url: string | null;
    dm_privacy: string;
    last_seen_at: string;
    accent: string;
  };
  servers: { description: string; banner_url: string | null };
  channels: { kind: string; is_private: boolean; created_by: string | null };
  messages: { pinned_at: string | null; pinned_by: string | null };
  direct_messages: {
    edited_at: string | null;
    pinned_at: string | null;
    pinned_by: string | null;
    reply_to_id: string | null;
  };
};
type LiveTables = Database["public"]["Tables"];
type ApiTables = {
  [K in keyof LiveTables]: K extends keyof PlatformColumns
    ? ExtendTable<LiveTables[K], PlatformColumns[K]>
    : LiveTables[K];
} & PlatformTables;
type PlatformFunctions = {
  is_server_member: { Args: { _server: string }; Returns: boolean };
  has_server_permission: { Args: { _server: string; _perm: string }; Returns: boolean };
  can_view_channel: { Args: { _channel: string }; Returns: boolean };
  can_view_direct: { Args: { _conversation: string }; Returns: boolean };
  is_blocked_pair: { Args: { _a: string; _b: string }; Returns: boolean };
  are_friends: { Args: { _a: string; _b: string }; Returns: boolean };
  nexus_schema_version: { Args: Record<string, never>; Returns: number };
  search_profiles: {
    Args: { _q: string };
    Returns: {
      id: string;
      username: string;
      display_name: string;
      avatar_url: string;
      bio: string;
      status: string;
      last_seen_at: string;
      dm_privacy: string;
    }[];
  };
  public_profile: {
    Args: { _id: string };
    Returns: {
      id: string;
      username: string;
      display_name: string;
      avatar_url: string;
      animated_avatar_url: string;
      cover_url: string;
      bio: string;
      status: string;
      last_seen_at: string;
      dm_privacy: string;
      created_at: string;
    }[];
  };
  invite_to_server: { Args: { _server: string; _username: string }; Returns: string };
  accept_server_invite: { Args: { _invite: string }; Returns: string };
  decline_server_invite: { Args: { _invite: string }; Returns: undefined };
  direct_inbox: {
    Args: Record<string, never>;
    Returns: {
      conversation_id: string;
      peer_id: string;
      peer_username: string;
      peer_display_name: string;
      peer_avatar_url: string;
      peer_last_seen: string;
      peer_dm_privacy: string;
      last_message: string;
      last_message_at: string;
      last_author_id: string;
      unread: number;
      pinned_at: string;
    }[];
  };
  channel_unread: { Args: { _server: string }; Returns: { channel_id: string; unread: number }[] };
  nexus_message_page: {
    Args: {
      _room: string;
      _direct?: boolean;
      _before_time?: string | null;
      _before_id?: string | null;
    };
    Returns: {
      id: string;
      author_id: string;
      content: string;
      content_length: number;
      reply_to_id: string;
      created_at: string;
      edited_at: string;
      pinned_at: string;
      username: string;
      display_name: string;
      avatar_url: string;
    }[];
  };
  set_message_pin: {
    Args: { _id: string; _direct: boolean; _pinned: boolean };
    Returns: undefined;
  };
  set_read_state: { Args: { _room: string; _room_type: string; _at?: string }; Returns: undefined };
  purge_old_messages: {
    Args: { _days: number };
    Returns: { channel_deleted: number; direct_deleted: number }[];
  };
  open_direct_conversation: { Args: { _friend_id: string }; Returns: string };
  request_friend: { Args: { _username: string }; Returns: string };
  my_invites: {
    Args: Record<string, never>;
    Returns: {
      invite_id: string;
      server_id: string;
      server_name: string;
      server_icon_url: string;
      inviter_id: string;
      inviter_name: string;
      inviter_username: string;
      inviter_avatar_url: string;
      created_at: string;
    }[];
  };
  server_pending_invites: {
    Args: { _server: string };
    Returns: {
      invite_id: string;
      invitee_id: string;
      invitee_username: string;
      invitee_name: string;
      invitee_avatar_url: string;
      created_at: string;
    }[];
  };
  share_prompt: { Args: { _prompt: string; _username: string }; Returns: string };
};
export type NexusDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables" | "Functions"> & {
    Tables: ApiTables;
    Functions: Database["public"]["Functions"] & PlatformFunctions;
  };
};
export type NexusTables<K extends keyof ApiTables> = ApiTables[K]["Row"];
