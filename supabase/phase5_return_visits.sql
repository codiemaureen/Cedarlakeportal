-- Applied in Cedar Lake Forms Supabase. Stores reasons for unfinished builder scope.
create table if not exists public.job_return_items (
 job_id uuid not null references public.jobs(id) on delete cascade,
 scope_item_id uuid not null references public.job_scope_items(id) on delete cascade,
 reason text not null check (reason in ('materials_missing','area_not_ready','other')),
 notes text not null default '',
 reported_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now(),
 primary key (job_id,scope_item_id)
);
create index if not exists job_return_items_job_idx on public.job_return_items(job_id);
alter table public.job_return_items enable row level security;
grant select on public.job_return_items to authenticated;
drop policy if exists "Admin or assigned crew view return items" on public.job_return_items;
create policy "Admin or assigned crew view return items" on public.job_return_items for select to authenticated
using (exists(select 1 from public.jobs j where j.id=job_return_items.job_id));
-- Writes occur exclusively via authenticated server API routes.
