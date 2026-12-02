-- L.I.B — Our Japanese Table · Purwokerto
-- Jalankan skrip ini sekali di Supabase Dashboard -> SQL Editor untuk mengaktifkan
-- penyimpanan PostgreSQL & sinkronisasi real-time antar perangkat (Pelanggan, KDS, TV, Admin).

create table if not exists public.lib_menu_items (
  id text primary key,
  slug text not null,
  category text not null,
  station text not null,
  name text not null,
  japanese_name text,
  description text not null,
  price integer not null,
  price_badge text,
  variants jsonb,
  prep_time_seconds integer not null,
  featured boolean not null default false,
  available boolean not null default true,
  is_addon boolean not null default false,
  image text not null,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.lib_orders (
  id text primary key,
  table_number integer not null,
  status text not null check (status in ('RECEIVED', 'PREPARING', 'READY_TO_SERVE', 'COMPLETED')),
  items jsonb not null default '[]'::jsonb,
  notes text not null default '',
  subtotal integer not null default 0,
  ordered_at bigint not null,
  estimated_ready_at bigint not null,
  t_order_seconds integer not null,
  t_queue_seconds integer not null,
  t_total_seconds integer not null,
  timestamps jsonb not null default '{}'::jsonb,
  source text not null check (source in ('SELF_ORDER', 'ESB_WEBHOOK', 'ESB_CASHIER')),
  updated_at timestamptz not null default now()
);

create table if not exists public.lib_app_settings (
  id text primary key,
  order_sequence integer not null default 104,
  esb_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_lib_orders_ordered_at on public.lib_orders (ordered_at asc);
create index if not exists idx_lib_orders_status on public.lib_orders (status);
create index if not exists idx_lib_menu_sort_order on public.lib_menu_items (sort_order asc);

-- Aktifkan Realtime (postgres_changes) pada ketiga tabel secara idempoten
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'lib_menu_items'
  ) then
    alter publication supabase_realtime add table public.lib_menu_items;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'lib_orders'
  ) then
    alter publication supabase_realtime add table public.lib_orders;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'lib_app_settings'
  ) then
    alter publication supabase_realtime add table public.lib_app_settings;
  end if;
end $$;

-- Row Level Security (RLS)
alter table public.lib_menu_items enable row level security;
alter table public.lib_orders enable row level security;
alter table public.lib_app_settings enable row level security;

-- Kebijakan akses awal agar semua portal (Pelanggan, TV, KDS, Admin) dapat membaca & sinkronisasi real-time.
-- Catatan produksi: sebelum live publik, batasi kebijakan INSERT/UPDATE/DELETE hanya untuk akun staf (Supabase Auth).
drop policy if exists "Allow public read menu" on public.lib_menu_items;
create policy "Allow public read menu"
  on public.lib_menu_items for select
  using (true);

drop policy if exists "Allow public write menu" on public.lib_menu_items;
create policy "Allow public write menu"
  on public.lib_menu_items for all
  using (true)
  with check (true);

drop policy if exists "Allow public read orders" on public.lib_orders;
create policy "Allow public read orders"
  on public.lib_orders for select
  using (true);

drop policy if exists "Allow public write orders" on public.lib_orders;
create policy "Allow public write orders"
  on public.lib_orders for all
  using (true)
  with check (true);

drop policy if exists "Allow public read settings" on public.lib_app_settings;
create policy "Allow public read settings"
  on public.lib_app_settings for select
  using (true);

drop policy if exists "Allow public write settings" on public.lib_app_settings;
create policy "Allow public write settings"
  on public.lib_app_settings for all
  using (true)
  with check (true);
