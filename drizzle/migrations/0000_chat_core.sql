CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  bio text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'online',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles readable" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE base text;
BEGIN
  base := lower(regexp_replace(coalesce(NEW.raw_user_meta_data->>'username', split_part(NEW.email,'@',1), 'user'), '[^a-zA-Z0-9_]', '', 'g'));
  IF base = '' THEN base := 'user'; END IF;
  INSERT INTO public.profiles (id, username, display_name, avatar_url)
  VALUES (NEW.id, base || '_' || substr(replace(NEW.id::text,'-',''),1,5),
    coalesce(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', base),
    NEW.raw_user_meta_data->>'avatar_url');
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.servers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  icon_url text,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invite_code text NOT NULL UNIQUE DEFAULT substr(md5(random()::text), 1, 8),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.server_members (
  server_id uuid NOT NULL REFERENCES public.servers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (server_id, user_id)
);
CREATE INDEX server_members_user_idx ON public.server_members (user_id, server_id);
CREATE TABLE public.channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  server_id uuid NOT NULL REFERENCES public.servers(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 50),
  topic text NOT NULL DEFAULT '',
  position int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX channels_server_idx ON public.channels (server_id, position);
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 8000),
  reply_to_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  edited_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_channel_idx ON public.messages (channel_id, created_at DESC);
CREATE INDEX messages_author_idx ON public.messages (author_id);
CREATE INDEX messages_reply_idx ON public.messages (reply_to_id);
CREATE INDEX servers_owner_idx ON public.servers (owner_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.servers, public.channels, public.messages TO authenticated;
GRANT SELECT, DELETE ON public.server_members TO authenticated;
GRANT ALL ON public.servers, public.server_members, public.channels, public.messages TO service_role;

CREATE OR REPLACE FUNCTION public.user_server_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT server_id FROM public.server_members WHERE user_id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.user_server_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.user_server_ids() TO authenticated, service_role;

ALTER TABLE public.servers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.server_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members see servers" ON public.servers FOR SELECT TO authenticated USING (id IN (select public.user_server_ids()) OR owner_id = (select auth.uid()));
CREATE POLICY "Create own server" ON public.servers FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owner updates server" ON public.servers FOR UPDATE TO authenticated USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owner deletes server" ON public.servers FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));

CREATE POLICY "Members see members" ON public.server_members FOR SELECT TO authenticated USING (server_id IN (select public.user_server_ids()));
CREATE POLICY "Leave server" ON public.server_members FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE POLICY "Members see channels" ON public.channels FOR SELECT TO authenticated USING (server_id IN (select public.user_server_ids()));
CREATE POLICY "Owner creates channels" ON public.channels FOR INSERT TO authenticated WITH CHECK (server_id IN (select id from public.servers where owner_id = (select auth.uid())));
CREATE POLICY "Owner updates channels" ON public.channels FOR UPDATE TO authenticated USING (server_id IN (select id from public.servers where owner_id = (select auth.uid())));
CREATE POLICY "Owner deletes channels" ON public.channels FOR DELETE TO authenticated USING (server_id IN (select id from public.servers where owner_id = (select auth.uid())));

CREATE POLICY "Members read messages" ON public.messages FOR SELECT TO authenticated USING (channel_id IN (select id from public.channels where server_id IN (select public.user_server_ids())));
CREATE POLICY "Members post messages" ON public.messages FOR INSERT TO authenticated WITH CHECK (author_id = (select auth.uid()) AND channel_id IN (select id from public.channels where server_id IN (select public.user_server_ids())));
CREATE POLICY "Authors edit messages" ON public.messages FOR UPDATE TO authenticated USING (author_id = (select auth.uid())) WITH CHECK (author_id = (select auth.uid()));
CREATE POLICY "Authors delete messages" ON public.messages FOR DELETE TO authenticated USING (author_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_server() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.server_members (server_id, user_id) VALUES (NEW.id, NEW.owner_id);
  INSERT INTO public.channels (server_id, name, topic, position) VALUES (NEW.id, 'general', 'General chat', 0);
  RETURN NEW;
END $$;
CREATE TRIGGER on_server_created AFTER INSERT ON public.servers FOR EACH ROW EXECUTE FUNCTION public.handle_new_server();

CREATE OR REPLACE FUNCTION public.join_server(_code text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE sid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  SELECT id INTO sid FROM public.servers WHERE invite_code = trim(_code);
  IF sid IS NULL THEN RAISE EXCEPTION 'invalid invite'; END IF;
  INSERT INTO public.server_members (server_id, user_id) VALUES (sid, auth.uid()) ON CONFLICT DO NOTHING;
  RETURN sid;
END $$;
REVOKE EXECUTE ON FUNCTION public.join_server(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_server(text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_server() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;