-- Schema for the Village by CA space reservation app.
-- Run this in the Supabase SQL editor (or via `supabase db push`).

create extension if not exists "pgcrypto";

-- Spaces available for booking (meeting rooms, coworking desks, offices...).
create table if not exists public.spaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  capacity_min int not null default 1,
  capacity_max int not null,
  equipment text,
  description text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- Reservations booked against a space.
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  title text not null,
  reserved_by text not null,
  reserved_by_email text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  created_at timestamptz not null default now(),
  constraint reservations_end_after_start check (end_time > start_time)
);

create index if not exists reservations_space_id_idx on public.reservations (space_id);
create index if not exists reservations_start_time_idx on public.reservations (start_time);

alter table public.spaces enable row level security;
alter table public.reservations enable row level security;

-- Spaces are public reference data: readable by anyone.
create policy "Spaces are viewable by everyone"
  on public.spaces for select
  using (true);

-- The calendar is shared/public: reservations are readable and creatable by anyone.
create policy "Reservations are viewable by everyone"
  on public.reservations for select
  using (true);

create policy "Anyone can create a reservation"
  on public.reservations for insert
  with check (true);

-- Seed data: the 8 bookable spaces with their full descriptions.
insert into public.spaces (slug, name, capacity_min, capacity_max, equipment, description, sort_order)
values
  ('salle-de-reunion', 'Salle de réunion', 1, 15, 'Conf call possible', '1 à 15 personnes, conf call possible', 1),
  ('salle-visio', 'Salle Visio', 1, 8, 'Conf call possible', '1 à 8 personnes, conf call possible', 2),
  ('sauna-a-idees', 'Sauna à idées', 1, 8, 'Mini amphi avec écran interactif', '1 à 8 personnes, mini amphi avec écran interactif', 3),
  ('coworking-a', 'Coworking A', 1, 1, 'Prises courant + USB', '1 poste équipé prises courant + USB', 4),
  ('coworking-b', 'Coworking B', 1, 1, 'Prises courant + USB', '1 poste équipé prises courant + USB', 5),
  ('coworking-c', 'Coworking C', 1, 1, 'Prises courant + USB', '1 poste équipé prises courant + USB', 6),
  ('bureau-1', 'Bureau 1', 1, 3, 'Prises courant + USB', '3 postes équipés prises courant + USB', 7),
  ('bureau-5', 'Bureau 5', 1, 3, 'Prises courant + USB', '3 postes équipés prises courant + USB', 8)
on conflict (slug) do update set
  name = excluded.name,
  capacity_min = excluded.capacity_min,
  capacity_max = excluded.capacity_max,
  equipment = excluded.equipment,
  description = excluded.description,
  sort_order = excluded.sort_order;
