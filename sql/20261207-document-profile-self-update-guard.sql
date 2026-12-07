-- Security verification: seller self-updates cannot modify privileged profile fields.
-- The existing public.guard_profile_privileged_fields trigger restores protected fields
-- from OLD for self-updates and only allows the platform-admin path to change them.
-- This migration records the verified hardening state for deployment history.
COMMENT ON FUNCTION public.guard_profile_privileged_fields() IS
  'Protects membership, balance, seller approval, domain routing, and other privileged profile fields from seller self-updates.';
