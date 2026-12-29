ALTER POLICY "Visible profile avatar" ON storage.objects TO authenticated USING (
 bucket_id = 'avatars'
 AND (SELECT auth.uid()) IS NOT NULL
 AND (
   (storage.foldername(name))[1] = (SELECT auth.uid())::text
   OR EXISTS (
     SELECT 1 FROM public.server_members avatar_member
     WHERE avatar_member.user_id::text = (storage.foldername(objects.name))[1]
     AND EXISTS (SELECT 1 FROM public.server_members caller_member WHERE caller_member.server_id = avatar_member.server_id AND caller_member.user_id = (SELECT auth.uid()))
   )
   OR EXISTS (
     SELECT 1 FROM public.friendships f
     WHERE (f.requester_id = (SELECT auth.uid()) AND f.recipient_id::text = (storage.foldername(objects.name))[1])
        OR (f.recipient_id = (SELECT auth.uid()) AND f.requester_id::text = (storage.foldername(objects.name))[1])
   )
   OR EXISTS (
     SELECT 1 FROM public.direct_conversations c
     WHERE (c.user_one_id = (SELECT auth.uid()) AND c.user_two_id::text = (storage.foldername(objects.name))[1])
        OR (c.user_two_id = (SELECT auth.uid()) AND c.user_one_id::text = (storage.foldername(objects.name))[1])
   )
 )
);