-- NEXUS platform upgrade: roles, invites, kanban, attachments, reactions,
-- read receipts, pins, saved messages, prompts, notifications, privacy.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
alter table public.profiles
  add column if not exists cover_url text,
  add column if not exists animated_avatar_url text,
  add column if not exists dm_privacy text not null default 'friends',
  add column if not exists last_seen_at timestamptz not null default now(),
  add column if not exists accent text not null default '#f4f4f5';

do $$
begin
  alter table public.profiles
    add constraint profiles_dm_privacy_check check (dm_privacy in ('everyone', 'friends', 'nobody'));
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------- servers/channels/messages
alter table public.servers
  add column if not exists description text not null default '',
  add column if not exists banner_url text;

alter table public.channels
  add column if not exists kind text not null default 'text',
  add column if not exists is_private boolean not null default false,
  add column if not exists created_by uuid;

do $$
begin
  alter table public.channels
    add constraint channels_kind_check check (kind in ('text', 'kanban'));
exception when duplicate_object then null;
end $$;

alter table public.messages
  add column if not exists pinned_at timestamptz,
  add column if not exists pinned_by uuid;

alter table public.direct_messages
  add column if not exists edited_at timestamptz,
  add column if not exists pinned_at timestamptz,
  add column if not exists pinned_by uuid;

create index if not exists messages_pinned_idx on public.messages (channel_id, pinned_at desc) where pinned_at is not null;

-- ---------------------------------------------------------------- roles
create table if not exists public.server_roles (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 32),
  color text not null default '#a1a1aa',
  position int not null default 0,
  permissions jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (server_id, name)
);

create table if not exists public.server_member_roles (
  server_id uuid not null references public.servers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.server_roles(id) on delete cascade,
  primary key (server_id, user_id, role_id)
);

create index if not exists server_member_roles_user_idx on public.server_member_roles (user_id, server_id);

create table if not exists public.channel_role_access (
  channel_id uuid not null references public.channels(id) on delete cascade,
  role_id uuid not null references public.server_roles(id) on delete cascade,
  primary key (channel_id, role_id)
);

-- ---------------------------------------------------------------- invites
create table if not exists public.server_invites (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create unique index if not exists server_invites_pending_idx
  on public.server_invites (server_id, invitee_id) where status = 'pending';

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null default '',
  body text not null default '',
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------- blocks
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- ---------------------------------------------------------------- attachments
create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  channel_message_id uuid references public.messages(id) on delete cascade,
  direct_message_id uuid references public.direct_messages(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  file_name text not null default '',
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  width int,
  height int,
  created_at timestamptz not null default now(),
  check (num_nonnulls(channel_message_id, direct_message_id) = 1)
);

create index if not exists message_attachments_channel_idx on public.message_attachments (channel_message_id);
create index if not exists message_attachments_direct_idx on public.message_attachments (direct_message_id);

-- ---------------------------------------------------------------- reactions
create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  channel_message_id uuid references public.messages(id) on delete cascade,
  direct_message_id uuid references public.direct_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  check (num_nonnulls(channel_message_id, direct_message_id) = 1)
);

create unique index if not exists message_reactions_channel_uniq
  on public.message_reactions (channel_message_id, user_id, emoji) where channel_message_id is not null;
create unique index if not exists message_reactions_direct_uniq
  on public.message_reactions (direct_message_id, user_id, emoji) where direct_message_id is not null;

-- ---------------------------------------------------------------- read state / pins
create table if not exists public.read_states (
  user_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid not null,
  room_type text not null check (room_type in ('channel', 'direct')),
  last_read_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, room_id, room_type)
);

create table if not exists public.conversation_pins (
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  pinned_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);

-- ---------------------------------------------------------------- saved messages / prompts
create table if not exists public.saved_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source_type text not null check (source_type in ('channel', 'direct')),
  source_id uuid not null,
  room_id uuid,
  author_id uuid,
  content text not null,
  attachment_count int not null default 0,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists saved_messages_user_idx on public.saved_messages (user_id, created_at desc);

create table if not exists public.prompts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Untitled prompt',
  description text not null default '',
  content text not null default '',
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists prompts_owner_idx on public.prompts (owner_id, updated_at desc);
create index if not exists prompts_search_idx on public.prompts using gin (to_tsvector('simple', title || ' ' || description || ' ' || content));

create table if not exists public.prompt_versions (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  title text not null default '',
  content text not null default '',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.prompt_shares (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  shared_with uuid not null references public.profiles(id) on delete cascade,
  can_edit boolean not null default false,
  created_at timestamptz not null default now(),
  unique (prompt_id, shared_with)
);

-- ---------------------------------------------------------------- kanban
create table if not exists public.kanban_tasks (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 240),
  description text not null default '',
  status text not null default 'todo' check (status in ('backlog', 'todo', 'doing', 'review', 'done')),
  position int not null default 0,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  assignee_id uuid references public.profiles(id) on delete set null,
  due_date date,
  prompt_id uuid references public.prompts(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists kanban_tasks_channel_idx on public.kanban_tasks (channel_id, status, position);

-- ---------------------------------------------------------------- search indexes
create extension if not exists pg_trgm;
create index if not exists messages_content_trgm on public.messages using gin (content gin_trgm_ops);
create index if not exists direct_messages_content_trgm on public.direct_messages using gin (content gin_trgm_ops);
create index if not exists prompts_content_trgm on public.prompts using gin (content gin_trgm_ops);
create index if not exists prompts_title_trgm on public.prompts using gin (title gin_trgm_ops);
create index if not exists attachments_name_trgm on public.message_attachments using gin (file_name gin_trgm_ops);

-- ---------------------------------------------------------------- permission helpers
create or replace function public.is_server_member(_server uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.server_members
    where server_id = _server and user_id = (select auth.uid())
  );
$$;

create or replace function public.has_server_permission(_server uuid, _perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select true from public.servers where id = _server and owner_id = (select auth.uid())
  ), false)
  or exists (
    select 1
    from public.server_members sm
    join public.server_member_roles smr
      on smr.server_id = sm.server_id and smr.user_id = sm.user_id
    join public.server_roles r on r.id = smr.role_id
    where sm.server_id = _server
      and sm.user_id = (select auth.uid())
      and (r.permissions ? 'all' or coalesce((r.permissions ->> _perm)::boolean, false))
  );
$$;

create or replace function public.can_view_channel(_channel uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.channels c
    where c.id = _channel
      and public.is_server_member(c.server_id)
      and public.has_server_permission(c.server_id, 'view_channels')
      and (
        not c.is_private
        or exists (select 1 from public.servers s where s.id = c.server_id and s.owner_id = (select auth.uid()))
        or exists (
          select 1
          from public.channel_role_access cra
          join public.server_member_roles smr on smr.role_id = cra.role_id
          where cra.channel_id = c.id and smr.user_id = (select auth.uid())
        )
      )
  );
$$;

create or replace function public.can_view_direct(_conversation uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.direct_conversations c
    where c.id = _conversation
      and (c.user_one_id = (select auth.uid()) or c.user_two_id = (select auth.uid()))
  );
$$;

create or replace function public.is_blocked_pair(_a uuid, _b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = _a and blocked_id = _b) or (blocker_id = _b and blocked_id = _a)
  );
$$;

create or replace function public.are_friends(_a uuid, _b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and least(requester_id, recipient_id) = least(_a, _b)
      and greatest(requester_id, recipient_id) = greatest(_a, _b)
  );
$$;

create or replace function public.nexus_schema_version()
returns integer language sql immutable as $$ select 4 $$;

revoke all on function public.is_server_member(uuid) from public, anon;
revoke all on function public.has_server_permission(uuid, text) from public, anon;
revoke all on function public.can_view_channel(uuid) from public, anon;
revoke all on function public.can_view_direct(uuid) from public, anon;
revoke all on function public.is_blocked_pair(uuid, uuid) from public, anon;
revoke all on function public.are_friends(uuid, uuid) from public, anon;
grant execute on function public.is_server_member(uuid), public.has_server_permission(uuid, text),
  public.can_view_channel(uuid), public.can_view_direct(uuid), public.is_blocked_pair(uuid, uuid),
  public.are_friends(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- directory
create or replace function public.search_profiles(_q text)
returns table(id uuid, username text, display_name text, avatar_url text, bio text, status text, last_seen_at timestamptz, dm_privacy text)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.bio, p.status, p.last_seen_at, p.dm_privacy
  from public.profiles p
  where (select auth.uid()) is not null
    and p.id <> (select auth.uid())
    and not public.is_blocked_pair((select auth.uid()), p.id)
    and (
      p.username ilike '%' || trim(_q) || '%'
      or p.display_name ilike '%' || trim(_q) || '%'
    )
  order by (p.username ilike trim(_q) || '%') desc, p.username
  limit 12;
$$;

create or replace function public.public_profile(_id uuid)
returns table(id uuid, username text, display_name text, avatar_url text, animated_avatar_url text, cover_url text, bio text, status text, last_seen_at timestamptz, dm_privacy text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.animated_avatar_url, p.cover_url,
    p.bio, p.status, p.last_seen_at, p.dm_privacy, p.created_at
  from public.profiles p
  where p.id = _id and (select auth.uid()) is not null;
$$;

revoke all on function public.search_profiles(text) from public, anon;
revoke all on function public.public_profile(uuid) from public, anon;
grant execute on function public.search_profiles(text), public.public_profile(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- default roles on new servers
create or replace function public.handle_new_server()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner_role uuid;
begin
  insert into public.server_members (server_id, user_id) values (new.id, new.owner_id);
  insert into public.channels (server_id, name, topic, position)
    values (new.id, 'general', 'دردشة عامة', 0);

  insert into public.server_roles (server_id, name, color, position, permissions, is_default)
  values (new.id, 'Owner', '#fafafa', 100,
    '{"all":true}'::jsonb, false)
  returning id into owner_role;

  insert into public.server_roles (server_id, name, color, position, permissions, is_default)
  values (new.id, 'Admin', '#d4d4d8', 80,
    '{"manage_server":true,"manage_channels":true,"manage_roles":true,"manage_members":true,"manage_messages":true,"send_messages":true,"view_channels":true,"create_invites":true}'::jsonb, false);

  insert into public.server_roles (server_id, name, color, position, permissions, is_default)
  values (new.id, 'Member', '#71717a', 10,
    '{"manage_server":false,"manage_channels":false,"manage_roles":false,"manage_members":false,"manage_messages":false,"send_messages":true,"view_channels":true,"create_invites":true}'::jsonb, true);

  insert into public.server_member_roles (server_id, user_id, role_id)
    values (new.id, new.owner_id, owner_role);
  return new;
end $$;

-- backfill existing servers
insert into public.server_roles (server_id, name, color, position, permissions, is_default)
select s.id, 'Owner', '#fafafa', 100, '{"all":true}'::jsonb, false
from public.servers s
where not exists (select 1 from public.server_roles r where r.server_id = s.id and r.name = 'Owner');

insert into public.server_roles (server_id, name, color, position, permissions, is_default)
select s.id, 'Admin', '#d4d4d8', 80,
  '{"manage_server":true,"manage_channels":true,"manage_roles":true,"manage_members":true,"manage_messages":true,"send_messages":true,"view_channels":true,"create_invites":true}'::jsonb, false
from public.servers s
where not exists (select 1 from public.server_roles r where r.server_id = s.id and r.name = 'Admin');

insert into public.server_roles (server_id, name, color, position, permissions, is_default)
select s.id, 'Member', '#71717a', 10,
  '{"manage_server":false,"manage_channels":false,"manage_roles":false,"manage_members":false,"manage_messages":false,"send_messages":true,"view_channels":true,"create_invites":true}'::jsonb, true
from public.servers s
where not exists (select 1 from public.server_roles r where r.server_id = s.id and r.name = 'Member');

insert into public.server_member_roles (server_id, user_id, role_id)
select s.id, s.owner_id, r.id
from public.servers s
join public.server_roles r on r.server_id = s.id and r.name = 'Owner'
on conflict do nothing;

insert into public.server_member_roles (server_id, user_id, role_id)
select sm.server_id, sm.user_id, r.id
from public.server_members sm
join public.server_roles r on r.server_id = sm.server_id and r.name = 'Member' and r.is_default
where not exists (
  select 1 from public.server_member_roles x where x.server_id = sm.server_id and x.user_id = sm.user_id
)
on conflict do nothing;

-- ---------------------------------------------------------------- invite functions
create or replace function public.invite_to_server(_server uuid, _username text)
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid; result uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if not public.is_server_member(_server) then raise exception 'not a member'; end if;
  if not public.has_server_permission(_server, 'create_invites') then raise exception 'not allowed'; end if;

  select id into target from public.profiles where username = lower(trim(both '@' from _username));
  if target is null then raise exception 'username not found'; end if;
  if target = (select auth.uid()) then raise exception 'cannot invite yourself'; end if;
  if exists (select 1 from public.server_members where server_id = _server and user_id = target) then
    raise exception 'already a member';
  end if;
  if public.is_blocked_pair((select auth.uid()), target) then raise exception 'not allowed'; end if;

  insert into public.server_invites (server_id, inviter_id, invitee_id)
  values (_server, (select auth.uid()), target)
  on conflict (server_id, invitee_id) where status = 'pending'
  do update set created_at = now()
  returning id into result;

  return result;
end $$;

create or replace function public.accept_server_invite(_invite uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.server_invites; default_role uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  select * into inv from public.server_invites where id = _invite for update;
  if inv is null or inv.invitee_id <> (select auth.uid()) or inv.status <> 'pending' then
    raise exception 'invite unavailable';
  end if;

  insert into public.server_members (server_id, user_id)
  values (inv.server_id, inv.invitee_id)
  on conflict do nothing;

  select id into default_role from public.server_roles
    where server_id = inv.server_id and is_default limit 1;
  if default_role is not null then
    insert into public.server_member_roles (server_id, user_id, role_id)
    values (inv.server_id, inv.invitee_id, default_role)
    on conflict do nothing;
  end if;

  update public.server_invites set status = 'accepted', responded_at = now() where id = _invite;
  return inv.server_id;
end $$;

create or replace function public.decline_server_invite(_invite uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.server_invites
  set status = 'declined', responded_at = now()
  where id = _invite and invitee_id = (select auth.uid()) and status = 'pending';
end $$;

revoke all on function public.invite_to_server(uuid, text) from public, anon;
revoke all on function public.accept_server_invite(uuid) from public, anon;
revoke all on function public.decline_server_invite(uuid) from public, anon;
grant execute on function public.invite_to_server(uuid, text), public.accept_server_invite(uuid),
  public.decline_server_invite(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- inbox / unread
create or replace function public.direct_inbox()
returns table(
  conversation_id uuid, peer_id uuid, peer_username text, peer_display_name text,
  peer_avatar_url text, peer_last_seen timestamptz, peer_dm_privacy text,
  last_message text, last_message_at timestamptz, last_author_id uuid,
  unread bigint, pinned_at timestamptz
) language sql stable security definer set search_path = public as $$
  select c.id, p.id, p.username, p.display_name, p.avatar_url, p.last_seen_at, p.dm_privacy,
    left(coalesce(lm.content, ''), 200), lm.created_at, lm.author_id,
    (select count(*) from public.direct_messages dm
      where dm.conversation_id = c.id
        and dm.created_at > coalesce(rs.last_read_at, '-infinity'::timestamptz)
        and dm.author_id <> (select auth.uid())),
    cp.pinned_at
  from public.direct_conversations c
  join public.profiles p on p.id = case when c.user_one_id = (select auth.uid()) then c.user_two_id else c.user_one_id end
  left join lateral (
    select dm.content, dm.created_at, dm.author_id
    from public.direct_messages dm
    where dm.conversation_id = c.id
    order by dm.created_at desc, dm.id desc limit 1
  ) lm on true
  left join public.read_states rs
    on rs.user_id = (select auth.uid()) and rs.room_id = c.id and rs.room_type = 'direct'
  left join public.conversation_pins cp
    on cp.user_id = (select auth.uid()) and cp.conversation_id = c.id
  where c.user_one_id = (select auth.uid()) or c.user_two_id = (select auth.uid())
  order by cp.pinned_at desc nulls last, coalesce(lm.created_at, c.created_at) desc;
$$;

create or replace function public.channel_unread(_server uuid)
returns table(channel_id uuid, unread bigint)
language sql stable security definer set search_path = public as $$
  select c.id,
    (select count(*) from public.messages m
      where m.channel_id = c.id
        and m.created_at > coalesce(rs.last_read_at, '-infinity'::timestamptz)
        and m.author_id <> (select auth.uid()))
  from public.channels c
  left join public.read_states rs
    on rs.user_id = (select auth.uid()) and rs.room_id = c.id and rs.room_type = 'channel'
  where c.server_id = _server and public.can_view_channel(c.id);
$$;

create or replace function public.nexus_message_page(
  _room uuid,
  _direct boolean default false,
  _before_time timestamptz default null,
  _before_id uuid default null
) returns table(
  id uuid, author_id uuid, content text, content_length integer, reply_to_id uuid,
  created_at timestamptz, edited_at timestamptz, pinned_at timestamptz,
  username text, display_name text, avatar_url text
) language plpgsql stable security invoker set search_path = public as $$
begin
  if _direct then
    return query
      select m.id, m.author_id, left(m.content, 4000), char_length(m.content), null::uuid,
        m.created_at, m.edited_at, m.pinned_at, p.username, p.display_name, p.avatar_url
      from public.direct_messages m
      left join public.profiles p on p.id = m.author_id
      where m.conversation_id = _room
        and (_before_time is null or (m.created_at, m.id) < (_before_time, _before_id))
      order by m.created_at desc, m.id desc limit 50;
  else
    return query
      select m.id, m.author_id, left(m.content, 4000), char_length(m.content), m.reply_to_id,
        m.created_at, m.edited_at, m.pinned_at, p.username, p.display_name, p.avatar_url
      from public.messages m
      left join public.profiles p on p.id = m.author_id
      where m.channel_id = _room
        and (_before_time is null or (m.created_at, m.id) < (_before_time, _before_id))
      order by m.created_at desc, m.id desc limit 50;
  end if;
end $$;

revoke all on function public.direct_inbox(), public.channel_unread(uuid), public.nexus_message_page(uuid, boolean, timestamptz, uuid) from public, anon;
grant execute on function public.direct_inbox(), public.channel_unread(uuid), public.nexus_message_page(uuid, boolean, timestamptz, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- pins + read state helpers
create or replace function public.set_message_pin(_id uuid, _direct boolean, _pinned boolean)
returns void language plpgsql security definer set search_path = public as $$
declare room uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if _direct then
    select conversation_id into room from public.direct_messages where id = _id;
    if room is null or not public.can_view_direct(room) then raise exception 'not allowed'; end if;
    update public.direct_messages
      set pinned_at = case when _pinned then now() else null end,
          pinned_by = case when _pinned then (select auth.uid()) else null end
      where id = _id;
  else
    select channel_id into room from public.messages where id = _id;
    if room is null or not public.can_view_channel(room) then raise exception 'not allowed'; end if;
    update public.messages
      set pinned_at = case when _pinned then now() else null end,
          pinned_by = case when _pinned then (select auth.uid()) else null end
      where id = _id;
  end if;
end $$;

create or replace function public.set_read_state(_room uuid, _room_type text, _at timestamptz default now())
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if _room_type = 'direct' and not public.can_view_direct(_room) then raise exception 'not allowed'; end if;
  if _room_type = 'channel' and not public.can_view_channel(_room) then raise exception 'not allowed'; end if;
  insert into public.read_states (user_id, room_id, room_type, last_read_at, updated_at)
  values ((select auth.uid()), _room, _room_type, _at, now())
  on conflict (user_id, room_id, room_type)
  do update set last_read_at = greatest(public.read_states.last_read_at, excluded.last_read_at),
                updated_at = now();
end $$;

revoke all on function public.set_message_pin(uuid, boolean, boolean), public.set_read_state(uuid, text, timestamptz) from public, anon;
grant execute on function public.set_message_pin(uuid, boolean, boolean), public.set_read_state(uuid, text, timestamptz) to authenticated, service_role;

create or replace function public.purge_old_messages(_days integer)
returns table(channel_deleted bigint, direct_deleted bigint)
language plpgsql security definer set search_path = public as $$
declare channel_count bigint := 0; direct_count bigint := 0; cutoff timestamptz;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if _days < 1 then raise exception 'invalid retention'; end if;
  cutoff := now() - make_interval(days => _days);

  delete from public.messages m
  where m.author_id = (select auth.uid())
    and m.created_at < cutoff
    and m.pinned_at is null
    and not exists (
      select 1 from public.saved_messages s
      where s.user_id = (select auth.uid()) and s.source_type = 'channel' and s.source_id = m.id
    );
  get diagnostics channel_count = row_count;

  delete from public.direct_messages m
  where m.author_id = (select auth.uid())
    and m.created_at < cutoff
    and m.pinned_at is null
    and not exists (
      select 1 from public.saved_messages s
      where s.user_id = (select auth.uid()) and s.source_type = 'direct' and s.source_id = m.id
    );
  get diagnostics direct_count = row_count;

  return query select channel_count, direct_count;
end $$;

revoke all on function public.purge_old_messages(integer) from public, anon;
grant execute on function public.purge_old_messages(integer) to authenticated, service_role;

-- ---------------------------------------------------------------- DM creation + privacy
create or replace function public.open_direct_conversation(_friend_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare result uuid; privacy text;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if _friend_id = (select auth.uid()) then raise exception 'invalid target'; end if;
  if public.is_blocked_pair((select auth.uid()), _friend_id) then raise exception 'blocked'; end if;

  select dm_privacy into privacy from public.profiles where id = _friend_id;
  if not public.are_friends((select auth.uid()), _friend_id) and coalesce(privacy, 'friends') <> 'everyone' then
    raise exception 'friendship required';
  end if;

  insert into public.direct_conversations (user_one_id, user_two_id)
  values (least((select auth.uid()), _friend_id), greatest((select auth.uid()), _friend_id))
  on conflict (user_one_id, user_two_id) do update set user_one_id = excluded.user_one_id
  returning id into result;
  return result;
end $$;

-- friend requests respect blocks
create or replace function public.request_friend(_username text)
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid; result uuid;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  select id into target from public.profiles where username = lower(trim(both '@' from _username));
  if target is null or target = (select auth.uid()) then raise exception 'invalid username'; end if;
  if public.is_blocked_pair((select auth.uid()), target) then raise exception 'not allowed'; end if;
  insert into public.friendships (requester_id, recipient_id)
  values ((select auth.uid()), target) returning id into result;
  return result;
end $$;

-- ---------------------------------------------------------------- invite lists / prompt sharing
create or replace function public.my_invites()
returns table(
  invite_id uuid, server_id uuid, server_name text, server_icon_url text,
  inviter_id uuid, inviter_name text, inviter_username text, inviter_avatar_url text,
  created_at timestamptz
) language sql stable security definer set search_path = public as $$
  select i.id, s.id, s.name, s.icon_url, p.id, p.display_name, p.username, p.avatar_url, i.created_at
  from public.server_invites i
  join public.servers s on s.id = i.server_id
  join public.profiles p on p.id = i.inviter_id
  where i.invitee_id = (select auth.uid()) and i.status = 'pending'
  order by i.created_at desc;
$$;

create or replace function public.server_pending_invites(_server uuid)
returns table(
  invite_id uuid, invitee_id uuid, invitee_username text, invitee_name text,
  invitee_avatar_url text, created_at timestamptz
) language sql stable security definer set search_path = public as $$
  select i.id, p.id, p.username, p.display_name, p.avatar_url, i.created_at
  from public.server_invites i
  join public.profiles p on p.id = i.invitee_id
  where i.server_id = _server and i.status = 'pending'
    and public.is_server_member(_server)
  order by i.created_at desc;
$$;

create or replace function public.share_prompt(_prompt uuid, _username text)
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid; pname text;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.prompts where id = _prompt and owner_id = (select auth.uid())) then
    raise exception 'not allowed';
  end if;
  select id into target from public.profiles where username = lower(trim(both '@' from _username));
  if target is null or target = (select auth.uid()) then raise exception 'invalid username'; end if;

  insert into public.prompt_shares (prompt_id, shared_with)
  values (_prompt, target)
  on conflict (prompt_id, shared_with) do nothing;

  select title into pname from public.prompts where id = _prompt;
  insert into public.notifications (user_id, type, title, body, data)
  values (target, 'prompt_share', 'برومبت مشترك معك',
    'تمت مشاركة البرومبت «' || coalesce(pname, '') || '» معك',
    jsonb_build_object('prompt_id', _prompt, 'from', (select auth.uid())));
  return target;
end $$;

revoke all on function public.my_invites(), public.server_pending_invites(uuid), public.share_prompt(uuid, text) from public, anon;
grant execute on function public.my_invites(), public.server_pending_invites(uuid), public.share_prompt(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------- RLS: profiles / servers / channels / messages
drop policy if exists "Owner updates server" on public.servers;
create policy "Admins update server" on public.servers for update to authenticated
  using (owner_id = (select auth.uid()) or public.has_server_permission(id, 'manage_server'))
  with check (owner_id = (select auth.uid()) or public.has_server_permission(id, 'manage_server'));

drop policy if exists "Members see channels" on public.channels;
create policy "Members see channels" on public.channels for select to authenticated
  using (public.can_view_channel(id));

drop policy if exists "Owner creates channels" on public.channels;
create policy "Admins create channels" on public.channels for insert to authenticated
  with check (public.has_server_permission(server_id, 'manage_channels'));

drop policy if exists "Owner updates channels" on public.channels;
create policy "Admins update channels" on public.channels for update to authenticated
  using (public.has_server_permission(server_id, 'manage_channels'))
  with check (public.has_server_permission(server_id, 'manage_channels'));

drop policy if exists "Owner deletes channels" on public.channels;
create policy "Admins delete channels" on public.channels for delete to authenticated
  using (public.has_server_permission(server_id, 'manage_channels'));

drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages" on public.messages for select to authenticated
  using (public.can_view_channel(channel_id));

drop policy if exists "Members post messages" on public.messages;
create policy "Members post messages" on public.messages for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_view_channel(channel_id)
    and public.has_server_permission(
      (select c.server_id from public.channels c where c.id = channel_id), 'send_messages')
  );

drop policy if exists "Authors edit messages" on public.messages;
create policy "Authors edit messages" on public.messages for update to authenticated
  using (
    author_id = (select auth.uid())
    or public.has_server_permission(
      (select c.server_id from public.channels c where c.id = channel_id), 'manage_messages')
  )
  with check (public.can_view_channel(channel_id));

drop policy if exists "Authors delete messages" on public.messages;
create policy "Authors delete messages" on public.messages for delete to authenticated
  using (
    author_id = (select auth.uid())
    or public.has_server_permission(
      (select c.server_id from public.channels c where c.id = channel_id), 'manage_messages')
  );

drop policy if exists "Friends send direct messages" on public.direct_messages;
create policy "Participants send direct messages" on public.direct_messages for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_view_direct(conversation_id)
    and not exists (
      select 1 from public.direct_conversations c
      where c.id = conversation_id and public.is_blocked_pair(c.user_one_id, c.user_two_id)
    )
  );

drop policy if exists "Authors delete direct messages" on public.direct_messages;
create policy "Authors delete direct messages" on public.direct_messages for delete to authenticated
  using (author_id = (select auth.uid()));

drop policy if exists "Participants update direct messages" on public.direct_messages;
create policy "Participants update direct messages" on public.direct_messages for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));

drop policy if exists "Members see members" on public.server_members;
create policy "Members see members" on public.server_members for select to authenticated
  using (public.is_server_member(server_id));

drop policy if exists "Leave server" on public.server_members;
create policy "Leave server" on public.server_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.has_server_permission(server_id, 'manage_members'));

-- ---------------------------------------------------------------- RLS: new tables
alter table public.server_roles enable row level security;
alter table public.server_member_roles enable row level security;
alter table public.channel_role_access enable row level security;
alter table public.server_invites enable row level security;
alter table public.notifications enable row level security;
alter table public.user_blocks enable row level security;
alter table public.message_attachments enable row level security;
alter table public.message_reactions enable row level security;
alter table public.read_states enable row level security;
alter table public.conversation_pins enable row level security;
alter table public.saved_messages enable row level security;
alter table public.prompts enable row level security;
alter table public.prompt_versions enable row level security;
alter table public.prompt_shares enable row level security;
alter table public.kanban_tasks enable row level security;

grant select, insert, update, delete on public.server_roles, public.server_member_roles, public.channel_role_access to authenticated;
grant select, insert, update, delete on public.server_invites to authenticated;
grant select, update on public.notifications to authenticated;
grant select, insert, delete on public.user_blocks to authenticated;
grant select, insert, delete on public.message_attachments to authenticated;
grant select, insert, delete on public.message_reactions to authenticated;
grant select, insert, update on public.read_states to authenticated;
grant select, insert, delete on public.conversation_pins to authenticated;
grant select, insert, update, delete on public.saved_messages to authenticated;
grant select, insert, update, delete on public.prompts, public.prompt_versions, public.prompt_shares to authenticated;
grant select, insert, update, delete on public.kanban_tasks to authenticated;
grant all on public.server_roles, public.server_member_roles, public.channel_role_access,
  public.server_invites, public.notifications, public.user_blocks, public.message_attachments,
  public.message_reactions, public.read_states, public.conversation_pins, public.saved_messages,
  public.prompts, public.prompt_versions, public.prompt_shares, public.kanban_tasks to service_role;

drop policy if exists "Members read roles" on public.server_roles;
create policy "Members read roles" on public.server_roles for select to authenticated
  using (public.is_server_member(server_id));

drop policy if exists "Admins write roles" on public.server_roles;
create policy "Admins write roles" on public.server_roles for insert to authenticated
  with check (public.has_server_permission(server_id, 'manage_roles'));
drop policy if exists "Admins update roles" on public.server_roles;
create policy "Admins update roles" on public.server_roles for update to authenticated
  using (public.has_server_permission(server_id, 'manage_roles'))
  with check (public.has_server_permission(server_id, 'manage_roles'));
drop policy if exists "Admins delete roles" on public.server_roles;
create policy "Admins delete roles" on public.server_roles for delete to authenticated
  using (public.has_server_permission(server_id, 'manage_roles'));

drop policy if exists "Members read member roles" on public.server_member_roles;
create policy "Members read member roles" on public.server_member_roles for select to authenticated
  using (public.is_server_member(server_id));
drop policy if exists "Admins assign roles" on public.server_member_roles;
create policy "Admins assign roles" on public.server_member_roles for insert to authenticated
  with check (public.has_server_permission(server_id, 'manage_roles'));
drop policy if exists "Admins remove roles" on public.server_member_roles;
create policy "Admins remove roles" on public.server_member_roles for delete to authenticated
  using (public.has_server_permission(server_id, 'manage_roles'));

drop policy if exists "Members read channel access" on public.channel_role_access;
create policy "Members read channel access" on public.channel_role_access for select to authenticated
  using (exists (select 1 from public.channels c where c.id = channel_id and public.is_server_member(c.server_id)));
drop policy if exists "Admins write channel access" on public.channel_role_access;
create policy "Admins write channel access" on public.channel_role_access for insert to authenticated
  with check (exists (select 1 from public.channels c where c.id = channel_id and public.has_server_permission(c.server_id, 'manage_channels')));
drop policy if exists "Admins delete channel access" on public.channel_role_access;
create policy "Admins delete channel access" on public.channel_role_access for delete to authenticated
  using (exists (select 1 from public.channels c where c.id = channel_id and public.has_server_permission(c.server_id, 'manage_channels')));

drop policy if exists "Invite participants read" on public.server_invites;
create policy "Invite participants read" on public.server_invites for select to authenticated
  using (invitee_id = (select auth.uid()) or inviter_id = (select auth.uid()));
drop policy if exists "Invite participants update" on public.server_invites;
create policy "Invite participants update" on public.server_invites for update to authenticated
  using (invitee_id = (select auth.uid())) with check (invitee_id = (select auth.uid()));
drop policy if exists "Invite participants delete" on public.server_invites;
create policy "Invite participants delete" on public.server_invites for delete to authenticated
  using (inviter_id = (select auth.uid()) or invitee_id = (select auth.uid()));

drop policy if exists "Own notifications" on public.notifications;
create policy "Own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "Own notifications update" on public.notifications;
create policy "Own notifications update" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Own blocks" on public.user_blocks;
create policy "Own blocks" on public.user_blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "Own blocks insert" on public.user_blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "Own blocks delete" on public.user_blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

drop policy if exists "Read attachments" on public.message_attachments;
create policy "Read attachments" on public.message_attachments for select to authenticated
  using (
    exists (select 1 from public.messages m where m.id = channel_message_id and public.can_view_channel(m.channel_id))
    or exists (select 1 from public.direct_messages m where m.id = direct_message_id and public.can_view_direct(m.conversation_id))
  );
drop policy if exists "Attach to own message" on public.message_attachments;
create policy "Attach to own message" on public.message_attachments for insert to authenticated
  with check (
    uploader_id = (select auth.uid())
    and (
      exists (select 1 from public.messages m where m.id = channel_message_id and m.author_id = (select auth.uid()))
      or exists (select 1 from public.direct_messages m where m.id = direct_message_id and m.author_id = (select auth.uid()))
    )
  );
drop policy if exists "Delete own attachments" on public.message_attachments;
create policy "Delete own attachments" on public.message_attachments for delete to authenticated
  using (uploader_id = (select auth.uid()));

drop policy if exists "Read reactions" on public.message_reactions;
create policy "Read reactions" on public.message_reactions for select to authenticated
  using (
    exists (select 1 from public.messages m where m.id = channel_message_id and public.can_view_channel(m.channel_id))
    or exists (select 1 from public.direct_messages m where m.id = direct_message_id and public.can_view_direct(m.conversation_id))
  );
drop policy if exists "Add own reactions" on public.message_reactions;
create policy "Add own reactions" on public.message_reactions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      exists (select 1 from public.messages m where m.id = channel_message_id and public.can_view_channel(m.channel_id))
      or exists (select 1 from public.direct_messages m where m.id = direct_message_id and public.can_view_direct(m.conversation_id))
    )
  );
drop policy if exists "Remove own reactions" on public.message_reactions;
create policy "Remove own reactions" on public.message_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Read states visible" on public.read_states;
create policy "Read states visible" on public.read_states for select to authenticated
  using (
    user_id = (select auth.uid())
    or (room_type = 'direct' and public.can_view_direct(room_id))
    or (room_type = 'channel' and public.can_view_channel(room_id))
  );
drop policy if exists "Write own read state" on public.read_states;
create policy "Write own read state" on public.read_states for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "Update own read state" on public.read_states;
create policy "Update own read state" on public.read_states for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Own conversation pins" on public.conversation_pins;
create policy "Own conversation pins" on public.conversation_pins for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Own saved messages" on public.saved_messages;
create policy "Own saved messages" on public.saved_messages for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Own prompts" on public.prompts;
create policy "Own prompts" on public.prompts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "Shared prompts read" on public.prompts;
create policy "Shared prompts read" on public.prompts for select to authenticated
  using (exists (select 1 from public.prompt_shares s where s.prompt_id = id and s.shared_with = (select auth.uid())));

drop policy if exists "Prompt versions read" on public.prompt_versions;
create policy "Prompt versions read" on public.prompt_versions for select to authenticated
  using (
    exists (select 1 from public.prompts p where p.id = prompt_id and p.owner_id = (select auth.uid()))
    or exists (select 1 from public.prompt_shares s where s.prompt_id = prompt_versions.prompt_id and s.shared_with = (select auth.uid()))
  );
drop policy if exists "Prompt versions write" on public.prompt_versions;
create policy "Prompt versions write" on public.prompt_versions for insert to authenticated
  with check (exists (select 1 from public.prompts p where p.id = prompt_id and p.owner_id = (select auth.uid())));

drop policy if exists "Prompt shares read" on public.prompt_shares;
create policy "Prompt shares read" on public.prompt_shares for select to authenticated
  using (shared_with = (select auth.uid()) or exists (select 1 from public.prompts p where p.id = prompt_id and p.owner_id = (select auth.uid())));
drop policy if exists "Prompt shares write" on public.prompt_shares;
create policy "Prompt shares write" on public.prompt_shares for all to authenticated
  using (exists (select 1 from public.prompts p where p.id = prompt_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.prompts p where p.id = prompt_id and p.owner_id = (select auth.uid())));

drop policy if exists "Kanban read" on public.kanban_tasks;
create policy "Kanban read" on public.kanban_tasks for select to authenticated
  using (public.can_view_channel(channel_id));
drop policy if exists "Kanban write" on public.kanban_tasks;
create policy "Kanban write" on public.kanban_tasks for insert to authenticated
  with check (public.can_view_channel(channel_id) and created_by = (select auth.uid()));
drop policy if exists "Kanban update" on public.kanban_tasks;
create policy "Kanban update" on public.kanban_tasks for update to authenticated
  using (public.can_view_channel(channel_id)) with check (public.can_view_channel(channel_id));
drop policy if exists "Kanban delete" on public.kanban_tasks;
create policy "Kanban delete" on public.kanban_tasks for delete to authenticated
  using (public.can_view_channel(channel_id));

-- ---------------------------------------------------------------- notifications triggers
create or replace function public.notify_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(
    jsonb_build_object('id', new.id, 'type', new.type),
    'notification',
    'inbox:' || new.user_id::text,
    true
  );
  return null;
end $$;

drop trigger if exists on_notification_created on public.notifications;
create trigger on_notification_created after insert on public.notifications
  for each row execute function public.notify_notification();

create or replace function public.notify_friend_request()
returns trigger language plpgsql security definer set search_path = public as $$
declare name text;
begin
  if new.status = 'pending' then
    select display_name into name from public.profiles where id = new.requester_id;
    insert into public.notifications (user_id, type, title, body, data)
    values (new.recipient_id, 'friend_request', 'طلب صداقة جديد',
      coalesce(name, 'مستخدم') || ' يريد إضافتك كصديق',
      jsonb_build_object('friendship_id', new.id, 'requester_id', new.requester_id));
  end if;
  return null;
end $$;

drop trigger if exists on_friend_request_created on public.friendships;
create trigger on_friend_request_created after insert on public.friendships
  for each row execute function public.notify_friend_request();

create or replace function public.notify_server_invite()
returns trigger language plpgsql security definer set search_path = public as $$
declare sname text; iname text;
begin
  if new.status = 'pending' then
    select name into sname from public.servers where id = new.server_id;
    select display_name into iname from public.profiles where id = new.inviter_id;
    insert into public.notifications (user_id, type, title, body, data)
    values (new.invitee_id, 'server_invite', 'دعوة للانضمام إلى سيرفر',
      coalesce(iname, 'عضو') || ' دعاك إلى ' || coalesce(sname, 'سيرفر'),
      jsonb_build_object('invite_id', new.id, 'server_id', new.server_id));
  end if;
  return null;
end $$;

drop trigger if exists on_server_invite_created on public.server_invites;
create trigger on_server_invite_created after insert on public.server_invites
  for each row execute function public.notify_server_invite();

-- ---------------------------------------------------------------- realtime room broadcasts
create or replace function public.notify_room_side_effect()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  room uuid;
  target uuid;
  channel_msg uuid;
  direct_msg uuid;
  room_type_value text;
begin
  if tg_table_name in ('message_reactions', 'message_attachments') then
    if tg_op = 'DELETE' then
      channel_msg := old.channel_message_id;
      direct_msg := old.direct_message_id;
    else
      channel_msg := new.channel_message_id;
      direct_msg := new.direct_message_id;
    end if;

    if channel_msg is not null then
      select channel_id into room from public.messages where id = channel_msg;
      if room is not null then
        perform realtime.send('{}'::jsonb, 'changed', 'chat:' || room::text, true);
      end if;
    elsif direct_msg is not null then
      select conversation_id into room from public.direct_messages where id = direct_msg;
      if room is not null then
        for target in select user_one_id from public.direct_conversations where id = room
          union select user_two_id from public.direct_conversations where id = room
        loop
          perform realtime.send('{}'::jsonb, 'changed', 'inbox:' || target::text, true);
        end loop;
      end if;
    end if;
  elsif tg_table_name = 'kanban_tasks' then
    if tg_op = 'DELETE' then
      perform realtime.send('{}'::jsonb, 'changed', 'chat:' || old.channel_id::text, true);
    else
      perform realtime.send('{}'::jsonb, 'changed', 'chat:' || new.channel_id::text, true);
    end if;
  elsif tg_table_name = 'read_states' then
    if tg_op = 'DELETE' then
      room := old.room_id;
      room_type_value := old.room_type;
    else
      room := new.room_id;
      room_type_value := new.room_type;
    end if;
    if room_type_value = 'channel' then
      perform realtime.send('{}'::jsonb, 'changed', 'chat:' || room::text, true);
    else
      for target in select user_one_id from public.direct_conversations where id = room
        union select user_two_id from public.direct_conversations where id = room
      loop
        perform realtime.send('{}'::jsonb, 'changed', 'inbox:' || target::text, true);
      end loop;
    end if;
  end if;
  return null;
end $$;

drop trigger if exists notify_reaction_change on public.message_reactions;
create trigger notify_reaction_change after insert or delete on public.message_reactions
  for each row execute function public.notify_room_side_effect();
drop trigger if exists notify_attachment_change on public.message_attachments;
create trigger notify_attachment_change after insert or delete on public.message_attachments
  for each row execute function public.notify_room_side_effect();
drop trigger if exists notify_kanban_change on public.kanban_tasks;
create trigger notify_kanban_change after insert or update or delete on public.kanban_tasks
  for each row execute function public.notify_room_side_effect();
drop trigger if exists notify_read_change on public.read_states;
create trigger notify_read_change after insert or update on public.read_states
  for each row execute function public.notify_room_side_effect();

drop trigger if exists notify_direct_update on public.direct_messages;
create trigger notify_direct_update after update on public.direct_messages
  referencing new table as changed_rows
  for each statement execute function public.notify_chat_change();

-- ---------------------------------------------------------------- storage bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'attachments', 'attachments', false, 26214400,
  array['image/png','image/jpeg','image/webp','image/gif','application/pdf','text/plain',
        'text/markdown','application/json','application/zip','video/mp4','audio/mpeg',
        'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
on conflict (id) do nothing;

drop policy if exists "Upload own attachments" on storage.objects;
create policy "Upload own attachments" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Read permitted attachments" on storage.objects;
create policy "Read permitted attachments" on storage.objects for select to authenticated
  using (
    bucket_id = 'attachments'
    and exists (
      select 1 from public.message_attachments a
      where a.storage_path = name
        and (
          exists (select 1 from public.messages m where m.id = a.channel_message_id and public.can_view_channel(m.channel_id))
          or exists (select 1 from public.direct_messages m where m.id = a.direct_message_id and public.can_view_direct(m.conversation_id))
        )
    )
  );

drop policy if exists "Delete own attachments objects" on storage.objects;
create policy "Delete own attachments objects" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------- realtime authorization
drop policy if exists "Private chat notifications" on realtime.messages;
drop policy if exists "Nexus realtime receive" on realtime.messages;
create policy "Nexus realtime receive" on realtime.messages for select to authenticated
  using (
    realtime.topic() = 'inbox:' || (select auth.uid())::text
    or exists (
      select 1 from public.channels c
      where realtime.topic() = 'chat:' || c.id::text and public.can_view_channel(c.id)
    )
    or exists (
      select 1 from public.direct_conversations c
      where realtime.topic() = 'dm:' || c.id::text
        and (c.user_one_id = (select auth.uid()) or c.user_two_id = (select auth.uid()))
    )
  );

drop policy if exists "Nexus realtime send" on realtime.messages;
create policy "Nexus realtime send" on realtime.messages for insert to authenticated
  with check (
    realtime.topic() = 'inbox:' || (select auth.uid())::text
    or exists (
      select 1 from public.channels c
      where realtime.topic() = 'chat:' || c.id::text and public.can_view_channel(c.id)
    )
    or exists (
      select 1 from public.direct_conversations c
      where realtime.topic() = 'dm:' || c.id::text
        and (c.user_one_id = (select auth.uid()) or c.user_two_id = (select auth.uid()))
    )
  );

-- ---------------------------------------------------------------- realtime publication
do $$
declare t text;
begin
  foreach t in array array['direct_messages','server_invites','notifications','kanban_tasks',
                           'message_reactions','message_attachments','read_states']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
