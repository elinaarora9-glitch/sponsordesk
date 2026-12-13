-- 0009_storage_buckets_and_policies.sql
-- Workspace-scoped Supabase Storage buckets and RLS policies

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('workspace-logos', 'workspace-logos', FALSE, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('deliverable-proofs', 'deliverable-proofs', FALSE, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
  ('deal-attachments', 'deal-attachments', FALSE, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT (id) DO NOTHING;

-- Object path convention: {workspace_id}/{entity_id}/{filename}
CREATE POLICY storage_workspace_read ON storage.objects FOR SELECT
  USING (
    bucket_id IN ('workspace-logos', 'deliverable-proofs', 'deal-attachments')
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

CREATE POLICY storage_workspace_insert ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN ('workspace-logos', 'deliverable-proofs', 'deal-attachments')
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.has_workspace_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'lead', 'member']::public.member_role[])
  );

CREATE POLICY storage_workspace_update ON storage.objects FOR UPDATE
  USING (
    bucket_id IN ('workspace-logos', 'deliverable-proofs', 'deal-attachments')
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.has_workspace_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'lead', 'member']::public.member_role[])
  );

CREATE POLICY storage_workspace_delete ON storage.objects FOR DELETE
  USING (
    bucket_id IN ('workspace-logos', 'deliverable-proofs', 'deal-attachments')
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.has_workspace_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'lead']::public.member_role[])
  );
