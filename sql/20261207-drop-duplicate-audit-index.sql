-- Remove the duplicate created_at DESC index; keep audit_logs_created_at_desc_idx.
DROP INDEX IF EXISTS public.audit_logs_created_idx;
