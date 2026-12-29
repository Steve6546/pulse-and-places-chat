-- Direct message replies + full-page reply metadata.
alter table public.direct_messages
  add column if not exists reply_to_id uuid references public.direct_messages(id) on delete set null;

create index if not exists direct_messages_reply_idx on public.direct_messages (reply_to_id);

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
      select m.id, m.author_id, left(m.content, 4000), char_length(m.content), m.reply_to_id,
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
