ALTER TABLE public.servers
  ALTER COLUMN invite_code SET DEFAULT encode(gen_random_bytes(16), 'hex');

UPDATE public.servers
SET invite_code = encode(gen_random_bytes(16), 'hex');

DROP POLICY "Profiles readable" ON public.profiles;
CREATE POLICY "Profiles readable" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (select auth.uid())
    OR id IN (
      SELECT sm.user_id
      FROM public.server_members AS sm
      WHERE sm.server_id IN (select public.user_server_ids())
    )
  );