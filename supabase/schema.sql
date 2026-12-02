-- L.I.B — Our Japanese Table · Purwokerto
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor (New snippet) -> Run.
-- Skrip ini bersifat idempoten (aman dijalankan ulang) dan mengamankan akses tulis
-- menggunakan Supabase Auth + whitelist staf (lib_staff) + Row Level Security (RLS).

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

-- Tabel Staf Resmi & Undangan Staf (RBAC untuk /admin dan /kds)
create table if not exists public.lib_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null check (role in ('ADMIN', 'KDS')),
  created_at timestamptz not null default now()
);

create table if not exists public.lib_staff_invites (
  email text primary key,
  role text not null check (role in ('ADMIN', 'KDS')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_lib_orders_ordered_at on public.lib_orders (ordered_at asc);
create index if not exists idx_lib_orders_status on public.lib_orders (status);
create index if not exists idx_lib_menu_sort_order on public.lib_menu_items (sort_order asc);

-- Helper fungsi RBAC & bootstrap Admin pertama (SECURITY DEFINER + search_path aman)
create or replace function public.is_lib_staff(required_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.lib_staff
    where user_id = auth.uid()
      and role = any(required_roles)
  );
$$;

create or replace function public.has_any_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.lib_staff);
$$;

create or replace function public.claim_initial_admin()
returns public.lib_staff
language plpgsql
security definer
set search_path = public
as $$
declare
  current_uid uuid := auth.uid();
  current_email text;
  created_row public.lib_staff;
begin
  if current_uid is null then
    raise exception 'Harus login terlebih dahulu.';
  end if;

  lock table public.lib_staff in share row exclusive mode;

  if exists (select 1 from public.lib_staff) then
    raise exception 'Akun admin pertama sudah terdaftar.';
  end if;

  select email into current_email from auth.users where id = current_uid;
  if current_email is null or trim(current_email) = '' then
    raise exception 'Email akun tidak ditemukan.';
  end if;

  insert into public.lib_staff (user_id, email, role)
  values (current_uid, lower(trim(current_email)), 'ADMIN')
  returning * into created_row;

  return created_row;
end;
$$;

create or replace function public.sync_my_staff_role()
returns public.lib_staff
language plpgsql
security definer
set search_path = public
as $$
declare
  current_uid uuid := auth.uid();
  existing_row public.lib_staff;
  auth_email text;
  confirmed_at timestamptz;
  invite_role text;
  promoted_row public.lib_staff;
begin
  if current_uid is null then
    raise exception 'Harus login terlebih dahulu.';
  end if;

  select * into existing_row from public.lib_staff where user_id = current_uid;
  if found then
    return existing_row;
  end if;

  select email, email_confirmed_at
    into auth_email, confirmed_at
    from auth.users
   where id = current_uid;

  if auth_email is null or confirmed_at is null then
    return null;
  end if;

  select role into invite_role
    from public.lib_staff_invites
   where lower(trim(email)) = lower(trim(auth_email));

  if invite_role is null then
    return null;
  end if;

  insert into public.lib_staff (user_id, email, role)
  values (current_uid, lower(trim(auth_email)), invite_role)
  on conflict (user_id) do update set role = excluded.role
  returning * into promoted_row;

  delete from public.lib_staff_invites where lower(trim(email)) = lower(trim(auth_email));

  return promoted_row;
end;
$$;

-- Aktifkan Realtime (postgres_changes) pada tabel operasional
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

-- Hak akses minimum (Principle of Least Privilege)
grant usage on schema public to anon, authenticated;

revoke all on table public.lib_menu_items from anon, authenticated;
grant select on table public.lib_menu_items to anon, authenticated;
grant insert, update, delete on table public.lib_menu_items to authenticated;

revoke all on table public.lib_orders from anon, authenticated;
grant select on table public.lib_orders to anon, authenticated;
grant insert, update, delete on table public.lib_orders to authenticated;

revoke all on table public.lib_app_settings from anon, authenticated;
grant select, insert, update, delete on table public.lib_app_settings to authenticated;

revoke all on table public.lib_staff from anon, authenticated;
grant select, delete on table public.lib_staff to authenticated;

revoke all on table public.lib_staff_invites from anon, authenticated;
grant select, insert, update, delete on table public.lib_staff_invites to authenticated;

revoke all on function public.is_lib_staff(text[]) from public;
grant execute on function public.is_lib_staff(text[]) to authenticated;

revoke all on function public.has_any_staff() from public;
grant execute on function public.has_any_staff() to authenticated;

revoke all on function public.claim_initial_admin() from public;
grant execute on function public.claim_initial_admin() to authenticated;

revoke all on function public.sync_my_staff_role() from public;
grant execute on function public.sync_my_staff_role() to authenticated;

-- Row Level Security (RLS)
alter table public.lib_menu_items enable row level security;
alter table public.lib_orders enable row level security;
alter table public.lib_app_settings enable row level security;
alter table public.lib_staff enable row level security;
alter table public.lib_staff_invites enable row level security;

-- 1. lib_menu_items: Publik hanya baca; Admin staf dapat ubah
drop policy if exists "Allow public read menu" on public.lib_menu_items;
create policy "Allow public read menu"
  on public.lib_menu_items for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public write menu" on public.lib_menu_items;
drop policy if exists "Allow admin write menu" on public.lib_menu_items;
create policy "Allow admin write menu"
  on public.lib_menu_items for all
  to authenticated
  using (public.is_lib_staff(array['ADMIN']))
  with check (public.is_lib_staff(array['ADMIN']));

-- 2. lib_orders: Publik baca; Admin buat/hapus; KDS & Admin update status
drop policy if exists "Allow public read orders" on public.lib_orders;
create policy "Allow public read orders"
  on public.lib_orders for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public write orders" on public.lib_orders;
drop policy if exists "Allow admin insert orders" on public.lib_orders;
create policy "Allow admin insert orders"
  on public.lib_orders for insert
  to authenticated
  with check (public.is_lib_staff(array['ADMIN']));

drop policy if exists "Allow staff update orders" on public.lib_orders;
create policy "Allow staff update orders"
  on public.lib_orders for update
  to authenticated
  using (public.is_lib_staff(array['ADMIN', 'KDS']))
  with check (public.is_lib_staff(array['ADMIN', 'KDS']));

drop policy if exists "Allow admin delete orders" on public.lib_orders;
create policy "Allow admin delete orders"
  on public.lib_orders for delete
  to authenticated
  using (public.is_lib_staff(array['ADMIN']));

-- 3. lib_app_settings: Hanya staf (melindungi webhookSecret dari publik)
drop policy if exists "Allow public read settings" on public.lib_app_settings;
drop policy if exists "Allow public write settings" on public.lib_app_settings;
drop policy if exists "Allow staff read settings" on public.lib_app_settings;
create policy "Allow staff read settings"
  on public.lib_app_settings for select
  to authenticated
  using (public.is_lib_staff(array['ADMIN', 'KDS']));

drop policy if exists "Allow admin write settings" on public.lib_app_settings;
create policy "Allow admin write settings"
  on public.lib_app_settings for all
  to authenticated
  using (public.is_lib_staff(array['ADMIN']))
  with check (public.is_lib_staff(array['ADMIN']));

-- 4. lib_staff: Staf hanya lihat profil sendiri; Admin lihat & hapus staf lain
drop policy if exists "Allow self or admin read staff" on public.lib_staff;
create policy "Allow self or admin read staff"
  on public.lib_staff for select
  to authenticated
  using (user_id = auth.uid() or public.is_lib_staff(array['ADMIN']));

drop policy if exists "Allow admin delete other staff" on public.lib_staff;
create policy "Allow admin delete other staff"
  on public.lib_staff for delete
  to authenticated
  using (public.is_lib_staff(array['ADMIN']) and user_id <> auth.uid());

-- 5. lib_staff_invites: Khusus Admin
drop policy if exists "Allow admin manage invites" on public.lib_staff_invites;
create policy "Allow admin manage invites"
  on public.lib_staff_invites for all
  to authenticated
  using (public.is_lib_staff(array['ADMIN']))
  with check (public.is_lib_staff(array['ADMIN']));
