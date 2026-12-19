-- Contract rate cards for planned builder PO price checks and VPO autofill.
-- This is groundwork only. No uploaded contract is interpreted automatically yet.
create table if not exists public.builder_contracts (
 id uuid primary key default gen_random_uuid(),
 builder_name text not null,
 subdivision text not null,
 contract_name text not null,
 effective_from date,
 effective_to date,
 contract_pdf_path text,
 status text not null default 'draft' check(status in ('draft','active','archived')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
create table if not exists public.builder_contract_prices (
 id uuid primary key default gen_random_uuid(),
 contract_id uuid not null references public.builder_contracts(id) on delete cascade,
 scope_code text not null,
 description text not null,
 unit text not null default 'EA',
 unit_price numeric(14,4) not null check(unit_price>=0),
 pricing_basis text not null default 'unit',
 created_at timestamptz not null default now(),
 unique(contract_id,scope_code)
);
create index if not exists contract_lookup_idx on public.builder_contracts(builder_name,subdivision,status);
create index if not exists contract_prices_code_idx on public.builder_contract_prices(contract_id,scope_code);
alter table public.builder_contracts enable row level security;
alter table public.builder_contract_prices enable row level security;
grant select on public.builder_contracts,public.builder_contract_prices to authenticated;
create policy "Admins view contracts" on public.builder_contracts for select to authenticated
 using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.active=true));
create policy "Admins view rate cards" on public.builder_contract_prices for select to authenticated
 using(exists(select 1 from public.builder_contracts c where c.id=contract_id));
-- Contract editing and imports must be protected by server-side admin validation.
