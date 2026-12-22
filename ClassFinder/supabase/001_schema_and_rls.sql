-- =====================================================================
-- ClassFinder — skema database + Row Level Security
-- Jalankan SELURUH file ini di Supabase Dashboard > SQL Editor (sekali).
-- Aman dijalankan ulang (idempotent) selama tidak ada perubahan struktur.
-- Setelah itu jalankan 002_seed.sql, lalu 003_make_admin.sql (edit email).
-- =====================================================================

-- ---------- 1. Tabel -------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (char_length(btrim(full_name)) between 2 and 100),
  email       text,
  role        text not null default 'student' check (role in ('student', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.class_groups (
  name        text primary key check (name ~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{1,39}$'),
  created_at  timestamptz not null default now()
);

create table if not exists public.schedules (
  id                 uuid primary key default gen_random_uuid(),
  group_name         text not null references public.class_groups (name) on update cascade on delete restrict,
  day                text not null check (day in ('Senin','Selasa','Rabu','Kamis','Jumat','Sabtu')),
  start_time         time not null,
  end_time           time not null,
  room               text not null check (char_length(btrim(room)) between 1 and 60),
  course             text not null check (char_length(btrim(course)) between 1 and 200),
  source_page        integer check (source_page > 0),
  verified           boolean not null default false,
  verification_note  text check (char_length(verification_note) <= 500),
  created_by         uuid references auth.users (id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint schedules_time_order check (end_time > start_time)
);

create table if not exists public.reports (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  room         text not null check (char_length(btrim(room)) between 1 and 60),
  report_date  date not null,
  start_time   time not null,
  end_time     time not null,
  reason       text not null check (reason in (
                 'Terlihat tidak ada kegiatan',
                 'Jadwal resmi tidak menunjukkan kelas',
                 'Informasi jadwal kemungkinan berubah',
                 'Lainnya')),
  detail       text check (char_length(detail) <= 1000),
  status       text not null default 'verified' check (status in ('pending','verified','need_info','rejected')),
  admin_note   text check (char_length(admin_note) <= 1000),
  reviewed_by  uuid references auth.users (id) on delete set null,
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint reports_time_order check (end_time > start_time),
  -- penolakan / permintaan info wajib disertai catatan untuk pelapor
  constraint reports_note_required check (
    status in ('pending','verified') or char_length(btrim(coalesce(admin_note, ''))) >= 3
  )
);

-- ---------- 2. Index -------------------------------------------------

create unique index if not exists uq_schedules_entry
  on public.schedules (group_name, day, start_time, room, lower(course));
create index if not exists idx_schedules_day   on public.schedules (day);
create index if not exists idx_schedules_room  on public.schedules (room);
create index if not exists idx_schedules_group on public.schedules (group_name);

create index if not exists idx_reports_user    on public.reports (user_id, created_at desc);
create index if not exists idx_reports_status  on public.reports (status, created_at desc);
-- cegah laporan ganda oleh pengguna yang sama (laporan yang ditolak boleh dikirim ulang)
create unique index if not exists uq_reports_no_dupe
  on public.reports (user_id, room, report_date, start_time, end_time)
  where status <> 'rejected';

-- ---------- 3. Fungsi & trigger -------------------------------------

-- Pengecekan admin. SECURITY DEFINER agar membaca profiles tanpa memicu
-- RLS secara rekursif; search_path dikosongkan untuk mencegah hijacking.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Profil dibuat otomatis saat registrasi. Role SELALU 'student';
-- metadata dari klien (raw_user_meta_data) tidak pernah dipakai untuk role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 100);
  if char_length(v_name) < 2 then
    v_name := left(coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Mahasiswa'), 100);
  end if;
  if char_length(v_name) < 2 then
    v_name := 'Mahasiswa';
  end if;
  insert into public.profiles (id, full_name, email, role)
  values (new.id, v_name, new.email, 'student');
  return new;
end;
$$;

-- Role hanya boleh diubah dari SQL Editor / service role (auth.uid() NULL),
-- tidak pernah oleh pengguna yang sedang login lewat API.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if new.role is distinct from old.role
       or new.id is distinct from old.id
       or new.email is distinct from old.email
       or new.created_at is distinct from old.created_at then
      raise exception 'Perubahan role, email, atau id profil tidak diizinkan.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Validasi saat laporan dibuat: jendela tanggal wajar + ruang terdaftar. Laporan langsung terverifikasi otomatis.
create or replace function public.guard_report_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if new.report_date < v_today - 30 or new.report_date > v_today + 30 then
    raise exception 'Tanggal laporan harus dalam rentang 30 hari dari hari ini.' using errcode = '23514';
  end if;
  -- ruang harus ada di data jadwal (tidak bisa diisi nama ruang bebas)
  if not exists (select 1 from public.schedules where room = new.room) then
    raise exception 'Ruang tidak dikenali.' using errcode = '23514';
  end if;
  if (select count(*) from public.reports
        where user_id = new.user_id and status = 'pending') >= 20 then
    raise exception 'Terlalu banyak laporan yang masih menunggu verifikasi (maks. 20).' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Hanya admin yang boleh mengubah laporan, dan hanya status + catatan.
-- Alur status: pending -> verified | need_info | rejected;
--              need_info -> verified | rejected; verified/rejected = final.
create or replace function public.guard_report_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat memperbarui laporan.' using errcode = '42501';
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.room is distinct from old.room
     or new.report_date is distinct from old.report_date
     or new.start_time is distinct from old.start_time
     or new.end_time is distinct from old.end_time
     or new.reason is distinct from old.reason
     or new.detail is distinct from old.detail
     or new.created_at is distinct from old.created_at then
    raise exception 'Isi laporan tidak dapat diubah.' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if not (
         (old.status = 'pending'   and new.status in ('verified','need_info','rejected'))
      or (old.status = 'need_info' and new.status in ('verified','rejected'))
    ) then
      raise exception 'Perubahan status % -> % tidak diizinkan.', old.status, new.status using errcode = '23514';
    end if;
  elsif old.status in ('verified','rejected') then
    raise exception 'Laporan berstatus final tidak dapat diubah.' using errcode = '23514';
  end if;

  new.reviewed_by := (select auth.uid());
  new.reviewed_at := now();
  new.updated_at  := now();
  return new;
end;
$$;

drop trigger if exists trg_on_auth_user_created on auth.users;
create trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

drop trigger if exists trg_schedules_updated on public.schedules;
create trigger trg_schedules_updated before update on public.schedules
  for each row execute function public.set_updated_at();

drop trigger if exists trg_reports_insert_guard on public.reports;
create trigger trg_reports_insert_guard before insert on public.reports
  for each row execute function public.guard_report_insert();
drop trigger if exists trg_reports_update_guard on public.reports;
create trigger trg_reports_update_guard before update on public.reports
  for each row execute function public.guard_report_update();

-- Fungsi trigger tidak boleh dipanggil lewat /rpc.
revoke all on function public.handle_new_user()      from public, anon, authenticated;
revoke all on function public.guard_profile_update() from public, anon, authenticated;
revoke all on function public.guard_report_insert()  from public, anon, authenticated;
revoke all on function public.guard_report_update()  from public, anon, authenticated;
revoke all on function public.set_updated_at()       from public, anon, authenticated;
revoke all on function public.is_admin()             from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- 4. Hak akses tabel (privilege) --------------------------
-- Supabase memberi hak luas ke anon/authenticated secara default.
-- Dicabut dulu, lalu diberikan seminimal mungkin (RLS tetap lapisan utama).

revoke all on public.profiles, public.class_groups, public.schedules, public.reports
  from anon, authenticated;

grant select                         on public.profiles     to authenticated;
grant update (full_name)             on public.profiles     to authenticated;

grant select                         on public.class_groups to authenticated;
grant insert                         on public.class_groups to authenticated;

grant select, insert, update, delete on public.schedules    to authenticated;

grant select                         on public.reports      to authenticated;
-- status/admin_note/reviewed_* tidak bisa diisi klien; trigger menetapkan status verified otomatis
grant insert (user_id, room, report_date, start_time, end_time, reason, detail)
                                     on public.reports      to authenticated;
grant update (status, admin_note)    on public.reports      to authenticated;

-- ---------- 5. Row Level Security -----------------------------------

alter table public.profiles     enable row level security;
alter table public.class_groups enable row level security;
alter table public.schedules    enable row level security;
alter table public.reports      enable row level security;

-- profiles
drop policy if exists profiles_select_own   on public.profiles;
drop policy if exists profiles_select_admin on public.profiles;
drop policy if exists profiles_update_own   on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy profiles_select_admin on public.profiles
  for select to authenticated using (public.is_admin());
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- class_groups
drop policy if exists groups_select on public.class_groups;
drop policy if exists groups_insert_admin on public.class_groups;
create policy groups_select on public.class_groups
  for select to authenticated using (true);
create policy groups_insert_admin on public.class_groups
  for insert to authenticated with check (public.is_admin());

-- schedules
drop policy if exists schedules_select       on public.schedules;
drop policy if exists schedules_insert_admin on public.schedules;
drop policy if exists schedules_update_admin on public.schedules;
drop policy if exists schedules_delete_admin on public.schedules;
create policy schedules_select on public.schedules
  for select to authenticated using (true);
create policy schedules_insert_admin on public.schedules
  for insert to authenticated with check (public.is_admin());
create policy schedules_update_admin on public.schedules
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy schedules_delete_admin on public.schedules
  for delete to authenticated using (public.is_admin());

-- reports
drop policy if exists reports_select_own    on public.reports;
drop policy if exists reports_select_admin  on public.reports;
drop policy if exists reports_insert_own    on public.reports;
drop policy if exists reports_update_admin  on public.reports;
create policy reports_select_own on public.reports
  for select to authenticated using (user_id = (select auth.uid()));
create policy reports_select_admin on public.reports
  for select to authenticated using (public.is_admin());
create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and admin_note is null
    and reviewed_by is null
    and reviewed_at is null
  );
create policy reports_update_admin on public.reports
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- Tidak ada policy DELETE untuk reports: laporan menjadi catatan audit.
