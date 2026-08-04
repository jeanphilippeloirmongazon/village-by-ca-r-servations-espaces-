-- Schema for the Village by CA budget tracking module (/budget/*).
-- Run this in the Supabase SQL editor (or via `supabase db push`), after
-- `schema.sql` (the space reservation schema). Independent set of tables,
-- does not touch `public.spaces` / `public.reservations`.
--
-- All monetary amounts use `numeric(14,2)` — never a floating point type —
-- so cumulative sums over a fiscal year never drift from rounding error.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

insert into public.organizations (id, name)
values ('00000000-0000-0000-0000-000000000001', 'Village by CA Alsace Vosges')
on conflict (id) do nothing;

-- Application role, one row per authenticated Supabase Auth user.
create type public.app_role as enum ('admin', 'manager', 'reader');

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id),
  full_name text not null,
  role public.app_role not null default 'reader',
  created_at timestamptz not null default now()
);

create table if not exists public.fiscal_years (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  year int not null,
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  constraint fiscal_years_unique unique (organization_id, year),
  constraint fiscal_years_end_after_start check (ends_on > starts_on)
);

-- ---------------------------------------------------------------------------
-- Budget categories & budgets
-- ---------------------------------------------------------------------------

create table if not exists public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  code text not null,
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint budget_categories_unique_code unique (organization_id, code)
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.budget_categories (id) on delete cascade,
  fiscal_year_id uuid not null references public.fiscal_years (id) on delete cascade,
  annual_amount_ht numeric(14, 2) not null default 0,
  monthly_amount_ht numeric(14, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint budgets_unique unique (category_id, fiscal_year_id),
  constraint budgets_annual_amount_non_negative check (annual_amount_ht >= 0)
);

-- ---------------------------------------------------------------------------
-- Suppliers
-- ---------------------------------------------------------------------------

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  normalized_name text not null,
  default_category_id uuid references public.budget_categories (id),
  created_at timestamptz not null default now(),
  constraint suppliers_unique_normalized_name unique (organization_id, normalized_name)
);

-- ---------------------------------------------------------------------------
-- Documents (1 row per imported PDF) and invoices (extracted structured data)
-- ---------------------------------------------------------------------------

-- An invoice's lifecycle (imported → to_review/validated → accounted, or
-- rejected/duplicate/excluded) is distinct from a document's own processing
-- lifecycle below — kept as separate enums rather than one shared status.
create type public.invoice_status as enum (
  'pending', 'processing', 'imported', 'to_review', 'validated',
  'accounted', 'rejected', 'duplicate', 'excluded'
);

-- A document is the raw uploaded PDF; its status tracks the
-- upload → extraction → parsing pipeline (module 3), not the resulting
-- invoice's own review/validation lifecycle above.
create type public.document_processing_status as enum (
  'pending', 'processing', 'imported', 'to_review', 'duplicate', 'error'
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  file_hash text not null,
  file_size_bytes bigint,
  status public.document_processing_status not null default 'pending',
  ocr_used boolean not null default false,
  raw_text text,
  uploaded_by uuid references public.profiles (id),
  uploaded_at timestamptz not null default now(),
  processed_at timestamptz,
  error_message text,
  -- Set when a hash-identical upload short-circuits the pipeline (see
  -- section 8 of the analysis doc). Fuzzy duplicate matching across
  -- distinct files is duplicate_candidates below (module 7).
  duplicate_of_document_id uuid references public.documents (id),
  constraint documents_unique_hash unique (organization_id, file_hash)
);

create index if not exists documents_status_idx on public.documents (status);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  document_id uuid references public.documents (id) on delete cascade,
  fiscal_year_id uuid not null references public.fiscal_years (id),
  -- Denormalized supplier name, always set directly (manual entry or OCR
  -- extraction). supplier_id is filled in once the supplier is matched/
  -- deduplicated against public.suppliers (classification module) — until
  -- then it stays null, so invoices never depend on supplier management.
  supplier_name text not null,
  supplier_id uuid references public.suppliers (id),
  invoice_number text,
  document_date date,
  invoice_date date,
  accounting_month date, -- first day of the accounting month
  description text,
  amount_ht numeric(14, 2) not null default 0,
  vat_amount numeric(14, 2) not null default 0,
  amount_ttc numeric(14, 2) not null default 0,
  vat_rate numeric(5, 2),
  currency text not null default 'EUR',
  document_type text,
  purchase_order_number text,
  period_covered text,
  status public.invoice_status not null default 'imported',
  confidence_score numeric(3, 2),
  amounts_consistent boolean generated always as (
    abs((amount_ht + vat_amount) - amount_ttc) <= 0.01
  ) stored,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoices_document_id_idx on public.invoices (document_id);
create index if not exists invoices_fiscal_year_id_idx on public.invoices (fiscal_year_id);
create index if not exists invoices_status_idx on public.invoices (status);
create index if not exists invoices_supplier_id_idx on public.invoices (supplier_id);

-- A single invoice can be split across several budget categories.
create table if not exists public.invoice_allocations (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  category_id uuid not null references public.budget_categories (id),
  amount_ht numeric(14, 2) not null,
  vat_amount numeric(14, 2) not null default 0,
  confidence_score numeric(3, 2),
  suggested_by text, -- 'rule' | 'history' | 'manual'
  comment text,
  created_at timestamptz not null default now(),
  constraint invoice_allocations_amount_non_negative check (amount_ht >= 0)
);

create index if not exists invoice_allocations_invoice_id_idx on public.invoice_allocations (invoice_id);
create index if not exists invoice_allocations_category_id_idx on public.invoice_allocations (category_id);

-- ---------------------------------------------------------------------------
-- Forecasts, classification rules, exclusions, duplicates, audit
-- ---------------------------------------------------------------------------

create table if not exists public.monthly_forecasts (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.budget_categories (id) on delete cascade,
  fiscal_year_id uuid not null references public.fiscal_years (id) on delete cascade,
  month int not null,
  forecast_amount_ht numeric(14, 2) not null default 0,
  method text not null default 'linear', -- 'linear' | 'last_3_months' | 'manual'
  is_manual boolean not null default false,
  created_at timestamptz not null default now(),
  constraint monthly_forecasts_unique unique (category_id, fiscal_year_id, month),
  constraint monthly_forecasts_month_range check (month between 1 and 12)
);

create table if not exists public.classification_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  category_id uuid not null references public.budget_categories (id),
  pattern text not null, -- matched against supplier name / description, case-insensitive
  match_field text not null default 'description', -- 'supplier' | 'description'
  priority int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id)
);

create index if not exists classification_rules_category_id_idx on public.classification_rules (category_id);

create type public.exclusion_reason as enum (
  'duplicate', 'not_accounting', 'certificate', 'membership_card', 'agreement',
  'booking_confirmation', 'cash_movement', 'currency_not_converted', 'unreadable', 'other'
);

-- Exclusion is a decision about an *invoice* (a document without accounting
-- value never becomes an invoice with allocations in the first place — see
-- the pipeline in src/lib/budget/documents-data.ts), so this references
-- invoices rather than documents directly.
create table if not exists public.excluded_documents (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  reason public.exclusion_reason not null,
  linked_invoice_id uuid references public.invoices (id),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz not null default now(),
  comment text,
  reintegrated_at timestamptz,
  reintegrated_by uuid references public.profiles (id)
);

create index if not exists excluded_documents_invoice_id_idx on public.excluded_documents (invoice_id);

create table if not exists public.duplicate_candidates (
  id uuid primary key default gen_random_uuid(),
  invoice_a_id uuid not null references public.invoices (id) on delete cascade,
  invoice_b_id uuid not null references public.invoices (id) on delete cascade,
  similarity_score numeric(4, 3) not null,
  -- Which of section 8's weighted signals matched, e.g. {invoice_number_supplier,amount_ttc}.
  matched_signals text[] not null default '{}',
  status text not null default 'pending', -- 'pending' | 'confirmed' | 'rejected'
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint duplicate_candidates_distinct_invoices check (invoice_a_id <> invoice_b_id)
);

create index if not exists duplicate_candidates_status_idx on public.duplicate_candidates (status);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  table_name text not null,
  record_id uuid not null,
  action text not null, -- 'insert' | 'update' | 'delete'
  old_value jsonb,
  new_value jsonb,
  actor_id uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_table_record_idx on public.audit_logs (table_name, record_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.fiscal_years enable row level security;
alter table public.budget_categories enable row level security;
alter table public.budgets enable row level security;
alter table public.suppliers enable row level security;
alter table public.documents enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_allocations enable row level security;
alter table public.monthly_forecasts enable row level security;
alter table public.classification_rules enable row level security;
alter table public.excluded_documents enable row level security;
alter table public.duplicate_candidates enable row level security;
alter table public.audit_logs enable row level security;

create or replace function public.current_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create policy "Authenticated users read profiles" on public.profiles
  for select using (auth.uid() is not null);

-- Read access: any authenticated user (Admin, Gestionnaire, Lecteur).
create policy "Authenticated read" on public.fiscal_years for select using (auth.uid() is not null);
create policy "Authenticated read" on public.budget_categories for select using (auth.uid() is not null);
create policy "Authenticated read" on public.budgets for select using (auth.uid() is not null);
create policy "Authenticated read" on public.suppliers for select using (auth.uid() is not null);
create policy "Authenticated read" on public.documents for select using (auth.uid() is not null);
create policy "Authenticated read" on public.invoices for select using (auth.uid() is not null);
create policy "Authenticated read" on public.invoice_allocations for select using (auth.uid() is not null);
create policy "Authenticated read" on public.monthly_forecasts for select using (auth.uid() is not null);
create policy "Authenticated read" on public.classification_rules for select using (auth.uid() is not null);
create policy "Authenticated read" on public.excluded_documents for select using (auth.uid() is not null);
create policy "Authenticated read" on public.duplicate_candidates for select using (auth.uid() is not null);
create policy "Admin reads audit log" on public.audit_logs for select using (public.current_role() = 'admin');

-- Write access: Gestionnaire + Admin on operational tables.
create policy "Manager writes documents" on public.documents for all
  using (public.current_role() in ('manager', 'admin'))
  with check (public.current_role() in ('manager', 'admin'));
create policy "Manager writes invoices" on public.invoices for all
  using (public.current_role() in ('manager', 'admin'))
  with check (public.current_role() in ('manager', 'admin'));
create policy "Manager writes invoice_allocations" on public.invoice_allocations for all
  using (public.current_role() in ('manager', 'admin'))
  with check (public.current_role() in ('manager', 'admin'));
create policy "Manager writes excluded_documents" on public.excluded_documents for all
  using (public.current_role() in ('manager', 'admin'))
  with check (public.current_role() in ('manager', 'admin'));
create policy "Manager writes duplicate_candidates" on public.duplicate_candidates for all
  using (public.current_role() in ('manager', 'admin'))
  with check (public.current_role() in ('manager', 'admin'));
create policy "Manager writes suppliers" on public.suppliers for all
  using (public.current_role() in ('manager', 'admin'))
  with check (public.current_role() in ('manager', 'admin'));
create policy "Manager writes monthly_forecasts" on public.monthly_forecasts for all
  using (public.current_role() in ('manager', 'admin'))
  with check (public.current_role() in ('manager', 'admin'));

-- Admin-only: budget configuration, categories, rules, user roles.
create policy "Admin writes budget_categories" on public.budget_categories for all
  using (public.current_role() = 'admin') with check (public.current_role() = 'admin');
create policy "Admin writes budgets" on public.budgets for all
  using (public.current_role() = 'admin') with check (public.current_role() = 'admin');
create policy "Admin writes classification_rules" on public.classification_rules for all
  using (public.current_role() = 'admin') with check (public.current_role() = 'admin');
create policy "Admin writes fiscal_years" on public.fiscal_years for all
  using (public.current_role() = 'admin') with check (public.current_role() = 'admin');
create policy "Admin writes profiles" on public.profiles for all
  using (public.current_role() = 'admin') with check (public.current_role() = 'admin');

-- ---------------------------------------------------------------------------
-- Seed data: fiscal year 2026 and the 8 initial budget lines (all HT).
-- ---------------------------------------------------------------------------

insert into public.fiscal_years (organization_id, year, starts_on, ends_on)
values ('00000000-0000-0000-0000-000000000001', 2026, '2026-01-01', '2026-12-31')
on conflict (organization_id, year) do nothing;

insert into public.budget_categories (organization_id, code, name, sort_order)
values
  ('00000000-0000-0000-0000-000000000001', 'loyer', 'Loyer', 1),
  ('00000000-0000-0000-0000-000000000001', 'charges_locatives', 'Charges locatives', 2),
  ('00000000-0000-0000-0000-000000000001', 'maintenance', 'Maintenance, entretien et réparation', 3),
  ('00000000-0000-0000-0000-000000000001', 'autres_prestataires', 'Autres prestataires', 4),
  ('00000000-0000-0000-0000-000000000001', 'animation_reception_communication', 'Animation, réception et communication', 5),
  ('00000000-0000-0000-0000-000000000001', 'refacturation_salariale', 'Refacturation partielle salariale', 6),
  ('00000000-0000-0000-0000-000000000001', 'budget_commun', 'Budget commun', 7),
  ('00000000-0000-0000-0000-000000000001', 'impots_taxes', 'Impôts et taxes', 8)
on conflict (organization_id, code) do update set
  name = excluded.name,
  sort_order = excluded.sort_order;

insert into public.budgets (category_id, fiscal_year_id, annual_amount_ht)
select c.id, fy.id, v.amount
from public.budget_categories c
join public.fiscal_years fy
  on fy.organization_id = c.organization_id and fy.year = 2026
join (
  values
    ('loyer', 50000.00),
    ('charges_locatives', 23000.00),
    ('maintenance', 5000.00),
    ('autres_prestataires', 20000.00),
    ('animation_reception_communication', 35000.00),
    ('refacturation_salariale', 20000.00),
    ('budget_commun', 6500.00),
    ('impots_taxes', 7500.00)
) as v (code, amount) on v.code = c.code
where c.organization_id = '00000000-0000-0000-0000-000000000001'
on conflict (category_id, fiscal_year_id) do update set
  annual_amount_ht = excluded.annual_amount_ht,
  updated_at = now();
