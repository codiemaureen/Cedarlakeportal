-- Run once in the Cedar Lake Forms Supabase SQL Editor before using builder PO imports.
-- Additive schema change; no employee records or existing submissions are removed.
alter table public.submissions
 add column if not exists builder_po_number text,
 add column if not exists builder_name text,
 add column if not exists builder_order_date text,
 add column if not exists completion_date text,
 add column if not exists model_elevation text,
 add column if not exists purchasing_agent text,
 add column if not exists terms text,
 add column if not exists builder_authorized_total numeric(14,2),
 add column if not exists source_pdf_path text;
create index if not exists submissions_builder_po_idx on public.submissions(builder_po_number)
where builder_po_number is not null;
