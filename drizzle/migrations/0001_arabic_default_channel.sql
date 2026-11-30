CREATE OR REPLACE FUNCTION public.handle_new_server() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.server_members (server_id, user_id) VALUES (NEW.id, NEW.owner_id);
  INSERT INTO public.channels (server_id, name, topic, position) VALUES (NEW.id, 'general', 'دردشة عامة', 0);
  RETURN NEW;
END $$;
UPDATE public.channels SET topic = 'دردشة عامة' WHERE topic = 'General chat';