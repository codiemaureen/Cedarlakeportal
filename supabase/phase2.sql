-- Run AFTER phase1.sql in YOUR Cedar Lake Forms Supabase project.
-- This file is additive. It does not alter profiles or auth.users.
create table if not exists public.submissions (
 id uuid primary key,
 employee_id uuid not null references auth.users(id),
 form_type text not null check (form_type in ('po','vpo')),
 project_name text not null,
 address text not null default '',
 lot text not null default '',
 superintendent text not null default '',
 superintendent_phone text not null default '',
 notes text not null default '',
 items jsonb not null,
 total numeric(14,2) not null default 0,
 pdf_path text,
 email_status text not null default 'processing' check(email_status in ('processing','pending','sent','failed')),
 emailed_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists submissions_employee_created on public.submissions(employee_id,created_at desc);
alter table public.submissions enable row level security;
grant select on public.submissions to authenticated;
drop policy if exists "employee reads own submissions or admin reads all" on public.submissions;
create policy "employee reads own submissions or admin reads all" on public.submissions for select to authenticated
using ((select auth.uid()) = employee_id or exists (select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.active=true));
-- Client writes are intentionally denied. Only the authenticated server route writes after identity validation.
insert into storage.buckets(id,name,public) values ('forms','forms',false) on conflict (id) do update set public=false;
-- No public read policies: protected server download checks the requesting employee/admin.
