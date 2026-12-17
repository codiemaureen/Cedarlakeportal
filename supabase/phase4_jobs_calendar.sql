-- Cedar Lake Forms: job-centric builder PO and Google Calendar schedule.
-- Apply after phase2.sql and phase3_builder_po.sql. Does not change existing submissions.
create table if not exists public.jobs (
 id uuid primary key default gen_random_uuid(),
 builder_name text not null default '',
 builder_po_number text not null,
 subdivision text not null,
 project_address text not null default '',
 lot text not null default '',
 model_elevation text not null default '',
 superintendent text not null default '',
 superintendent_phone text not null default '',
 purchasing_agent text not null default '',
 terms text not null default '',
 builder_order_date text not null default '',
 authorized_total numeric(14,2) not null default 0,
 original_pdf_path text not null,
 google_calendar_event_id text,
 google_calendar_id text,
 scheduled_start timestamptz,
 scheduled_end timestamptz,
 status text not null default 'open' check(status in ('open','completed','archived')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 unique(builder_name,builder_po_number)
);
create table if not exists public.job_scope_items(
 id uuid primary key default gen_random_uuid(),
 job_id uuid not null references public.jobs(id) on delete cascade,
 sort_order integer not null,
 builder_line_number text not null,
 description text not null,
 quantity numeric(12,3) not null,
 unit text not null default 'LS',
 unit_price numeric(14,4) not null default 0,
 amount numeric(14,2) not null default 0,
 unique(job_id,sort_order)
);
create table if not exists public.job_assignments(
 job_id uuid not null references public.jobs(id) on delete cascade,
 employee_id uuid not null references auth.users(id) on delete cascade,
 assigned_at timestamptz not null default now(),
 primary key(job_id,employee_id)
);
create table if not exists public.job_completion_checks(
 job_id uuid not null references public.jobs(id) on delete cascade,
 scope_item_id uuid not null references public.job_scope_items(id) on delete cascade,
 checked_by uuid not null references auth.users(id),
 checked_at timestamptz not null default now(),
 primary key(job_id,scope_item_id)
);
create table if not exists public.job_additional_work(
 id uuid primary key default gen_random_uuid(),
 job_id uuid not null references public.jobs(id) on delete cascade,
 entered_by uuid not null references auth.users(id),
 description text not null,
 quantity numeric(12,3) not null default 1,
 unit text not null default 'LS',
 estimated_unit_price numeric(14,2),
 vpo_submission_id uuid references public.submissions(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists jobs_scheduled_start_idx on public.jobs(scheduled_start);
create index if not exists job_assignments_employee_idx on public.job_assignments(employee_id);
create index if not exists job_scope_items_job_idx on public.job_scope_items(job_id);
create index if not exists job_additional_work_job_idx on public.job_additional_work(job_id);
alter table public.jobs enable row level security;
alter table public.job_scope_items enable row level security;
alter table public.job_assignments enable row level security;
alter table public.job_completion_checks enable row level security;
alter table public.job_additional_work enable row level security;
grant select on public.jobs,public.job_scope_items,public.job_assignments,public.job_completion_checks,public.job_additional_work to authenticated;
-- Only admin-authorized server routes can INSERT/UPDATE/DELETE records using server-only credentials.
create policy "Admin or assigned crew can view jobs" on public.jobs for select to authenticated
using (
  exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active=true and p.role='admin')
  or exists(select 1 from public.job_assignments a where a.job_id=jobs.id and a.employee_id=(select auth.uid())
     and exists(select 1 from public.profiles p where p.id=a.employee_id and p.active=true))
);
create policy "Admin or assigned crew can view scope" on public.job_scope_items for select to authenticated
using(exists(select 1 from public.jobs j where j.id=job_scope_items.job_id));
create policy "Admin or employee can view own assignments" on public.job_assignments for select to authenticated
using(employee_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active=true and p.role='admin'));
create policy "Admin or assigned crew can view checks" on public.job_completion_checks for select to authenticated
using(exists(select 1 from public.jobs j where j.id=job_completion_checks.job_id));
create policy "Admin or assigned crew can view additional work" on public.job_additional_work for select to authenticated
using(exists(select 1 from public.jobs j where j.id=job_additional_work.job_id));
-- Completed VPOs can reference the source job.
alter table public.submissions add column if not exists job_id uuid references public.jobs(id) on delete set null;
create index if not exists submissions_job_idx on public.submissions(job_id);
