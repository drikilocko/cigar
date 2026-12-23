-- Vitola — Supabase schema (phase 2). NOT used by the MVP, which is local-first.
-- Mirrors src/types/index.ts (camelCase in app <-> snake_case here).
-- Every user-owned row is protected by RLS: user_id = auth.uid().

create extension if not exists "pgcrypto";

-- Public reference catalog (read-only for users)
create table public.cigars (
  id text primary key,
  brand text not null,
  line text not null,
  vitola text not null,
  length_in numeric(4,2),
  ring_gauge int,
  country text,
  wrapper text,
  wrapper_shade text,
  binder text,
  filler text,
  strength text,
  flavors text[] default '{}',
  price_single numeric(10,2),
  price_box numeric(10,2),
  box_count int,
  rating numeric(3,2) default 0,
  rating_count int default 0,
  description text,
  pairings text[] default '{}',
  created_at timestamptz default now()
);
alter table public.cigars enable row level security;
create policy "catalog readable" on public.cigars for select using (true);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  user_name text,
  currency text default 'EUR',
  save_location boolean default true,
  created_at timestamptz default now()
);

create table public.humidors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  name text not null,
  kind text not null,
  capacity int default 0,
  target_humidity_min numeric(4,1) default 65,
  target_humidity_max numeric(4,1) default 70,
  target_temp_min numeric(4,1) default 16,
  target_temp_max numeric(4,1) default 21,
  created_at timestamptz default now()
);

create table public.humidor_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  humidor_id uuid not null references public.humidors on delete cascade,
  humidity numeric(4,1) not null,
  temperature numeric(4,1) not null,
  at timestamptz not null default now()
);

create table public.collection_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  catalog_id text references public.cigars,
  brand text not null,
  line text not null,
  vitola text,
  country text,
  wrapper_shade text,
  strength text,
  humidor_id uuid references public.humidors on delete set null,
  photo_path text,                -- Supabase Storage path (bucket "cigar-photos")
  resting_since timestamptz not null default now(),
  notes text,
  created_at timestamptz default now()
);

create table public.lots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  item_id uuid not null references public.collection_items on delete cascade,
  quantity int not null default 0 check (quantity >= 0),
  price_paid numeric(10,2) default 0,
  purchased_at timestamptz default now(),
  shop text
);

create table public.smoke_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  item_id uuid references public.collection_items on delete set null,
  catalog_id text references public.cigars,
  cigar_name text not null,
  smoked_at timestamptz not null default now(),
  duration_min int,
  rating_flavor smallint, rating_aroma smallint, rating_construction smallint,
  rating_draw smallint, rating_burn smallint,
  overall numeric(2,1),
  flavors text[] default '{}',
  pairing text,
  notes text,
  -- location captured when the cigar is smoked
  latitude double precision,
  longitude double precision,
  place_label text,
  city text,
  country text
);

create table public.lists (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  kind text not null check (kind in ('favorites','wishlist')),
  catalog_id text not null references public.cigars,
  created_at timestamptz default now(),
  primary key (user_id, kind, catalog_id)
);

-- RLS: owner-only access on every user table
do $$
declare t text;
begin
  foreach t in array array['humidors','humidor_readings','collection_items','lots','smoke_logs','lists'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());

create index on public.smoke_logs (user_id, smoked_at desc);
create index on public.humidor_readings (humidor_id, at desc);
create index on public.lots (item_id);
