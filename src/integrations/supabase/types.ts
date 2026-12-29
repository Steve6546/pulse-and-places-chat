export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      channels: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          is_private: boolean;
          kind: string;
          name: string;
          position: number;
          server_id: string;
          topic: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_private?: boolean;
          kind?: string;
          name: string;
          position?: number;
          server_id: string;
          topic?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_private?: boolean;
          kind?: string;
          name?: string;
          position?: number;
          server_id?: string;
          topic?: string;
        };
        Relationships: [
          {
            foreignKeyName: "channels_server_id_fkey";
            columns: ["server_id"];
            isOneToOne: false;
            referencedRelation: "servers";
            referencedColumns: ["id"];
          },
        ];
      };
      direct_conversations: {
        Row: {
          created_at: string;
          id: string;
          user_one_id: string;
          user_two_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          user_one_id: string;
          user_two_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          user_one_id?: string;
          user_two_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "direct_conversations_user_one_id_fkey";
            columns: ["user_one_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_conversations_user_two_id_fkey";
            columns: ["user_two_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      direct_messages: {
        Row: {
          author_id: string;
          content: string;
          conversation_id: string;
          created_at: string;
          edited_at: string | null;
          id: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          content: string;
          conversation_id: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          pinned_at?: string | null;
          pinned_by?: string | null;
          reply_to_id?: string | null;
        };
        Update: {
          author_id?: string;
          content?: string;
          conversation_id?: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          pinned_at?: string | null;
          pinned_by?: string | null;
          reply_to_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "direct_messages_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "direct_conversations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "direct_messages_reply_to_id_fkey";
            columns: ["reply_to_id"];
            isOneToOne: false;
            referencedRelation: "direct_messages";
            referencedColumns: ["id"];
          },
        ];
      };
      friendships: {
        Row: {
          created_at: string;
          id: string;
          recipient_id: string;
          requester_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          recipient_id: string;
          requester_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          recipient_id?: string;
          requester_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friendships_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          author_id: string;
          channel_id: string;
          content: string;
          created_at: string;
          edited_at: string | null;
          id: string;
          pinned_at: string | null;
          pinned_by: string | null;
          reply_to_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          channel_id: string;
          content: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          pinned_at?: string | null;
          pinned_by?: string | null;
          reply_to_id?: string | null;
        };
        Update: {
          author_id?: string;
          channel_id?: string;
          content?: string;
          created_at?: string;
          edited_at?: string | null;
          id?: string;
          pinned_at?: string | null;
          pinned_by?: string | null;
          reply_to_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "messages_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_channel_id_fkey";
            columns: ["channel_id"];
            isOneToOne: false;
            referencedRelation: "channels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey";
            columns: ["reply_to_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          accent: string;
          animated_avatar_url: string | null;
          avatar_url: string | null;
          bio: string;
          cover_url: string | null;
          created_at: string;
          display_name: string;
          dm_privacy: string;
          id: string;
          last_seen_at: string;
          status: string;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          accent?: string;
          animated_avatar_url?: string | null;
          avatar_url?: string | null;
          bio?: string;
          cover_url?: string | null;
          created_at?: string;
          display_name?: string;
          dm_privacy?: string;
          id: string;
          last_seen_at?: string;
          status?: string;
          username: string;
        };
        Update: {
          accent?: string;
          animated_avatar_url?: string | null;
          avatar_url?: string | null;
          bio?: string;
          cover_url?: string | null;
          created_at?: string;
          display_name?: string;
          dm_privacy?: string;
          id?: string;
          last_seen_at?: string;
          status?: string;
          username?: string;
        };
        Relationships: [];
      };
      server_members: {
        Row: {
          joined_at: string;
          server_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          joined_at?: string;
          server_id: string;
          user_id: string;
        };
        Update: {
          joined_at?: string;
          server_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "server_members_server_id_fkey";
            columns: ["server_id"];
            isOneToOne: false;
            referencedRelation: "servers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "server_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      servers: {
        Row: {
          banner_url: string | null;
          created_at: string;
          description: string;
          icon_url: string | null;
          id: string;
          invite_code: string;
          name: string;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          banner_url?: string | null;
          created_at?: string;
          description?: string;
          icon_url?: string | null;
          id?: string;
          invite_code?: string;
          name: string;
          owner_id: string;
        };
        Update: {
          banner_url?: string | null;
          created_at?: string;
          description?: string;
          icon_url?: string | null;
          id?: string;
          invite_code?: string;
          name?: string;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "servers_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      channel_role_access: {
        Row: { channel_id: string; role_id: string };
        ComputedFields: never;
        Insert: { channel_id: string; role_id: string };
        Update: { channel_id?: string; role_id?: string };
        Relationships: [];
      };
      conversation_pins: {
        Row: { conversation_id: string; pinned_at: string; user_id: string };
        ComputedFields: never;
        Insert: { conversation_id: string; pinned_at?: string; user_id: string };
        Update: { conversation_id?: string; pinned_at?: string; user_id?: string };
        Relationships: [];
      };
      kanban_tasks: {
        Row: {
          assignee_id: string | null;
          channel_id: string;
          created_at: string;
          created_by: string;
          description: string;
          due_date: string | null;
          id: string;
          position: number;
          priority: string;
          prompt_id: string | null;
          status: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assignee_id?: string | null;
          channel_id: string;
          created_at?: string;
          created_by: string;
          description?: string;
          due_date?: string | null;
          id?: string;
          position?: number;
          priority?: string;
          prompt_id?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          assignee_id?: string | null;
          channel_id?: string;
          created_at?: string;
          created_by?: string;
          description?: string;
          due_date?: string | null;
          id?: string;
          position?: number;
          priority?: string;
          prompt_id?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      message_attachments: {
        Row: {
          channel_message_id: string | null;
          created_at: string;
          direct_message_id: string | null;
          file_name: string;
          height: number | null;
          id: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          uploader_id: string;
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          channel_message_id?: string | null;
          created_at?: string;
          direct_message_id?: string | null;
          file_name?: string;
          height?: number | null;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          storage_path: string;
          uploader_id: string;
          width?: number | null;
        };
        Update: {
          channel_message_id?: string | null;
          created_at?: string;
          direct_message_id?: string | null;
          file_name?: string;
          height?: number | null;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          storage_path?: string;
          uploader_id?: string;
          width?: number | null;
        };
        Relationships: [];
      };
      message_reactions: {
        Row: {
          channel_message_id: string | null;
          created_at: string;
          direct_message_id: string | null;
          emoji: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel_message_id?: string | null;
          created_at?: string;
          direct_message_id?: string | null;
          emoji: string;
          id?: string;
          user_id: string;
        };
        Update: {
          channel_message_id?: string | null;
          created_at?: string;
          direct_message_id?: string | null;
          emoji?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          data: Json;
          id: string;
          read_at: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string;
          created_at?: string;
          data?: Json;
          id?: string;
          read_at?: string | null;
          title?: string;
          type: string;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          data?: Json;
          id?: string;
          read_at?: string | null;
          title?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      prompt_shares: {
        Row: {
          can_edit: boolean;
          created_at: string;
          id: string;
          prompt_id: string;
          shared_with: string;
        };
        ComputedFields: never;
        Insert: {
          can_edit?: boolean;
          created_at?: string;
          id?: string;
          prompt_id: string;
          shared_with: string;
        };
        Update: {
          can_edit?: boolean;
          created_at?: string;
          id?: string;
          prompt_id?: string;
          shared_with?: string;
        };
        Relationships: [];
      };
      prompt_versions: {
        Row: {
          content: string;
          created_at: string;
          created_by: string;
          id: string;
          prompt_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          content?: string;
          created_at?: string;
          created_by: string;
          id?: string;
          prompt_id: string;
          title?: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          created_by?: string;
          id?: string;
          prompt_id?: string;
          title?: string;
        };
        Relationships: [];
      };
      prompts: {
        Row: {
          content: string;
          created_at: string;
          description: string;
          id: string;
          is_favorite: boolean;
          owner_id: string;
          tags: string[];
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content?: string;
          created_at?: string;
          description?: string;
          id?: string;
          is_favorite?: boolean;
          owner_id: string;
          tags?: string[];
          title?: string;
          updated_at?: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          description?: string;
          id?: string;
          is_favorite?: boolean;
          owner_id?: string;
          tags?: string[];
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      read_states: {
        Row: {
          last_read_at: string;
          room_id: string;
          room_type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          last_read_at?: string;
          room_id: string;
          room_type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          last_read_at?: string;
          room_id?: string;
          room_type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      saved_messages: {
        Row: {
          attachment_count: number;
          author_id: string | null;
          content: string;
          created_at: string;
          id: string;
          note: string;
          room_id: string | null;
          source_id: string;
          source_type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attachment_count?: number;
          author_id?: string | null;
          content: string;
          created_at?: string;
          id?: string;
          note?: string;
          room_id?: string | null;
          source_id: string;
          source_type: string;
          user_id: string;
        };
        Update: {
          attachment_count?: number;
          author_id?: string | null;
          content?: string;
          created_at?: string;
          id?: string;
          note?: string;
          room_id?: string | null;
          source_id?: string;
          source_type?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      server_invites: {
        Row: {
          created_at: string;
          id: string;
          invitee_id: string;
          inviter_id: string;
          responded_at: string | null;
          server_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          invitee_id: string;
          inviter_id: string;
          responded_at?: string | null;
          server_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          invitee_id?: string;
          inviter_id?: string;
          responded_at?: string | null;
          server_id?: string;
          status?: string;
        };
        Relationships: [];
      };
      server_member_roles: {
        Row: { role_id: string; server_id: string; user_id: string };
        ComputedFields: never;
        Insert: { role_id: string; server_id: string; user_id: string };
        Update: { role_id?: string; server_id?: string; user_id?: string };
        Relationships: [];
      };
      server_roles: {
        Row: {
          color: string;
          created_at: string;
          id: string;
          is_default: boolean;
          name: string;
          permissions: Json;
          position: number;
          server_id: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name: string;
          permissions?: Json;
          position?: number;
          server_id: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name?: string;
          permissions?: Json;
          position?: number;
          server_id?: string;
        };
        Relationships: [];
      };
      user_blocks: {
        Row: { blocked_id: string; blocker_id: string; created_at: string };
        ComputedFields: never;
        Insert: { blocked_id: string; blocker_id: string; created_at?: string };
        Update: { blocked_id?: string; blocker_id?: string; created_at?: string };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      join_server: { Args: { _code: string }; Returns: string };
      message_chunk: {
        Args: { _direct?: boolean; _id: string; _offset?: number };
        Returns: string;
      };
      message_page: {
        Args: {
          _before_id?: string;
          _before_time?: string;
          _direct?: boolean;
          _room: string;
        };
        Returns: {
          author_id: string;
          avatar_url: string;
          content: string;
          content_length: number;
          created_at: string;
          display_name: string;
          id: string;
          reply_to_id: string;
          username: string;
        }[];
      };
      open_direct_conversation: {
        Args: { _friend_id: string };
        Returns: string;
      };
      request_friend: { Args: { _username: string }; Returns: string };
      user_server_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      accept_server_invite: { Args: { _invite: string }; Returns: string };
      decline_server_invite: { Args: { _invite: string }; Returns: undefined };
      invite_to_server: { Args: { _server: string; _username: string }; Returns: string };
      nexus_schema_version: { Args: Record<PropertyKey, never>; Returns: number };
      search_profiles: {
        Args: { _q: string };
        Returns: {
          id: string;
          username: string;
          display_name: string;
          avatar_url: string | null;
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
          avatar_url: string | null;
          animated_avatar_url: string | null;
          cover_url: string | null;
          bio: string;
          status: string;
          last_seen_at: string;
          dm_privacy: string;
          created_at: string;
        }[];
      };
      direct_inbox: {
        Args: Record<PropertyKey, never>;
        Returns: {
          conversation_id: string;
          peer_id: string;
          peer_username: string;
          peer_display_name: string;
          peer_avatar_url: string | null;
          peer_last_seen: string;
          peer_dm_privacy: string;
          last_message: string;
          last_message_at: string | null;
          last_author_id: string | null;
          unread: number;
          pinned_at: string | null;
        }[];
      };
      channel_unread: {
        Args: { _server: string };
        Returns: { channel_id: string; unread: number }[];
      };
      nexus_message_page: {
        Args: {
          _before_id?: string;
          _before_time?: string;
          _direct?: boolean;
          _room: string;
        };
        Returns: {
          author_id: string;
          avatar_url: string | null;
          content: string;
          content_length: number;
          created_at: string;
          display_name: string;
          edited_at: string | null;
          id: string;
          pinned_at: string | null;
          reply_to_id: string | null;
          username: string;
        }[];
      };
      set_message_pin: {
        Args: { _direct: boolean; _id: string; _pinned: boolean };
        Returns: undefined;
      };
      set_read_state: {
        Args: { _at?: string; _room: string; _room_type: string };
        Returns: undefined;
      };
      my_invites: {
        Args: Record<PropertyKey, never>;
        Returns: {
          invite_id: string;
          server_id: string;
          server_name: string;
          server_icon_url: string | null;
          inviter_id: string;
          inviter_name: string;
          inviter_username: string;
          inviter_avatar_url: string | null;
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
          invitee_avatar_url: string | null;
          created_at: string;
        }[];
      };
      share_prompt: { Args: { _prompt: string; _username: string }; Returns: string };
      purge_old_messages: {
        Args: { _days: number };
        Returns: { channel_deleted: number; direct_deleted: number }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
