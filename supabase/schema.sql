-- Vetri Signature Salon — Supabase PostgreSQL Schema
-- Run this inside the Supabase SQL Editor before deploying with Supabase env vars.

create table if not exists public.clients (
  id text primary key,
  name text not null,
  phone text not null unique,
  email text,
  gender text not null default 'Prefer not to say',
  preferred_stylist text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clients_phone_idx on public.clients (phone);

create table if not exists public.services (
  id text primary key,
  name text not null,
  category text not null,
  price integer not null,
  duration_minutes integer not null,
  description text not null default '',
  featured boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.bookings (
  id text primary key,
  client_id text references public.clients(id) on delete set null,
  customer_name text not null,
  phone text not null,
  email text,
  gender text not null,
  preferred_stylist text,
  notes text,
  internal_notes text,
  service_ids text[] not null,
  service_names text[] not null,
  total_price integer not null,
  total_duration_minutes integer not null,
  booking_date text not null,
  booking_day text not null,
  booking_time text not null,
  end_time text,
  status text not null default 'Pending' check (status in ('Pending', 'Confirmed', 'In Service', 'Completed', 'Cancelled', 'No-show')),
  whatsapp_dispatch_status text not null default 'click_to_chat',
  seen_by_admin boolean not null default false,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_date_idx on public.bookings (booking_date);
create index if not exists bookings_phone_idx on public.bookings (phone);
create index if not exists bookings_client_idx on public.bookings (client_id);

-- Atomic multi-slot reservation table:
-- A 90-minute booking at 02:00 PM inserts rows for 02:00 PM, 02:30 PM, 03:00 PM.
-- Unique primary key guarantees no two concurrent transactions can overbook any slot.
create table if not exists public.booking_slots (
  booking_date text not null,
  slot_time text not null,
  seat_no integer not null default 1,
  booking_id text not null references public.bookings(id) on delete cascade,
  primary key (booking_date, slot_time, seat_no)
);

create index if not exists booking_slots_booking_idx on public.booking_slots (booking_id);

create table if not exists public.blocked_slots (
  id text primary key,
  block_date text not null,
  start_time text, -- null means full day is blocked
  end_time text,
  reason text not null default 'Unavailable',
  created_at timestamptz not null default now()
);

create index if not exists blocked_slots_date_idx on public.blocked_slots (block_date);

create table if not exists public.slot_holds (
  token text primary key,
  hold_date text not null,
  hold_time text not null,
  duration_minutes integer not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists slot_holds_date_idx on public.slot_holds (hold_date);

create table if not exists public.salon_app_state (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (API routes use SUPABASE_SERVICE_ROLE_KEY server-side;
-- public anon clients cannot read client PII directly).
alter table public.clients enable row level security;
alter table public.services enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_slots enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.slot_holds enable row level security;
alter table public.salon_app_state enable row level security;


