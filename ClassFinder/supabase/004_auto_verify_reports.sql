-- ClassFinder: verifikasi otomatis laporan baru (tanpa review admin).
-- Jalankan di Supabase SQL Editor setelah schema 001 sudah diterapkan.
alter table public.reports alter column status set default 'verified';

-- Migrasikan laporan lama yang masih menunggu agar mengikuti alur otomatis.
update public.reports
set status = 'verified', admin_note = null, reviewed_by = null, reviewed_at = null
where status = 'pending';

create or replace function public.guard_report_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  -- Semua laporan baru otomatis verified, meskipun client mengirim status lain.
  new.status := 'verified';
  new.admin_note := null;
  new.reviewed_by := null;
  new.reviewed_at := null;

  if new.report_date < v_today - 30 or new.report_date > v_today + 30 then
    raise exception 'Tanggal laporan harus dalam rentang 30 hari dari hari ini.' using errcode = '23514';
  end if;
  -- ruang harus ada di data jadwal (tidak bisa diisi nama ruang bebas)
  if not exists (select 1 from public.schedules where room = new.room) then
    raise exception 'Ruang tidak dikenali.' using errcode = '23514';
  end if;
  return new;
end;
$$;


drop policy if exists reports_insert_own on public.reports;
create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'verified'
    and admin_note is null
    and reviewed_by is null
    and reviewed_at is null
  );
