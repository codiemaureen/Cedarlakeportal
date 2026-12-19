-- Include Shoe & Hardware among tracked reasons for a return visit.
-- Already applied to Cedar Lake Forms Supabase project.
alter table public.job_return_items drop constraint if exists job_return_items_reason_check;
alter table public.job_return_items
 add constraint job_return_items_reason_check
 check (reason in ('materials_missing','area_not_ready','shoe_hardware','other'));
