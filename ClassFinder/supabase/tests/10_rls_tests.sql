-- Uji RLS/privilege ClassFinder pada PostgreSQL lokal (dengan shim auth).
-- Jalankan: psql -v ON_ERROR_STOP=1 -f 00_auth_shim.sql -f ../001_schema_and_rls.sql -f ../002_seed.sql -f 10_rls_tests.sql
\set ON_ERROR_STOP 1
drop schema if exists t cascade;
create schema t;
create table t.results (name text, ok boolean, detail text);
grant usage on schema t to public;

-- expect: 'ok' (sukses), 'err' (harus error), 'rows=N' (jumlah baris terdampak/terbaca)
create function t.run(p_name text, p_uid uuid, p_role text, p_sql text, p_expect text)
returns void language plpgsql as $$
declare msg text; n int := -1; ok boolean := false; failed boolean := false;
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  execute format('set local role %I', p_role);
  begin
    execute p_sql;
    get diagnostics n = row_count;
  exception when others then
    failed := true; msg := sqlstate || ' ' || sqlerrm;
  end;
  reset role;
  if p_expect = 'ok'  then ok := not failed;
  elsif p_expect = 'err' then ok := failed;
  elsif p_expect like 'rows=%' then ok := (not failed) and n = substr(p_expect, 6)::int;
  end if;
  insert into t.results values (p_name, ok,
    'expect=' || p_expect || ' got=' || case when failed then 'ERR(' || left(msg, 90) || ')' else 'rows=' || n end);
end $$;

-- ---- data uji ----
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@kampus.test', '{"full_name":"Admin Uji"}'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'siti@kampus.test',  '{"full_name":"Siti","role":"admin"}'),  -- upaya injeksi role
  ('aaaaaaaa-0000-0000-0000-000000000003', 'budi@kampus.test',  '{"full_name":"Budi"}'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'x@kampus.test',     '{}');
update public.profiles set role = 'admin' where email = 'admin@kampus.test';  -- jalur SQL Editor (uid NULL)

select set_config('t.admin', 'aaaaaaaa-0000-0000-0000-000000000001', false);

-- ---- profiles / role ----
select t.run('registrasi: metadata role=admin diabaikan (role=student)', null, 'postgres',
  $$select 1/(select count(*) from public.profiles where email='siti@kampus.test' and role='student')$$, 'ok');
select t.run('registrasi: nama kosong -> fallback dari email', null, 'postgres',
  $$select 1/(select count(*) from public.profiles where email='x@kampus.test' and char_length(full_name)>=2)$$, 'ok');
select t.run('anon tidak bisa membaca profiles', null, 'anon', $$select * from public.profiles$$, 'err');
select t.run('mahasiswa hanya melihat profil sendiri', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated', $$select * from public.profiles$$, 'rows=1');
select t.run('admin melihat semua profil (tanpa rekursi RLS)', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$select * from public.profiles$$, 'rows=4');
select t.run('mahasiswa TIDAK bisa set role=admin pada diri sendiri', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated',
  $$update public.profiles set role='admin' where id='aaaaaaaa-0000-0000-0000-000000000002'$$, 'err');
select t.run('mahasiswa TIDAK bisa ubah email profil', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated',
  $$update public.profiles set email='lain@x.test' where id='aaaaaaaa-0000-0000-0000-000000000002'$$, 'err');
select t.run('mahasiswa bisa ubah nama sendiri', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated',
  $$update public.profiles set full_name='Siti Aminah' where id='aaaaaaaa-0000-0000-0000-000000000002'$$, 'rows=1');
select t.run('mahasiswa TIDAK bisa ubah nama pengguna lain (0 baris)', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated',
  $$update public.profiles set full_name='Diretas' where id='aaaaaaaa-0000-0000-0000-000000000003'$$, 'rows=0');
select t.run('admin via API TIDAK bisa mengubah role (eskalasi lewat API ditutup)', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated',
  $$update public.profiles set role='admin' where id='aaaaaaaa-0000-0000-0000-000000000003'$$, 'err');
select t.run('nama profil terlalu pendek ditolak', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated',
  $$update public.profiles set full_name='A' where id='aaaaaaaa-0000-0000-0000-000000000002'$$, 'err');
select t.run('pengguna tidak bisa insert profil sendiri', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.profiles (id, full_name, role) values (gen_random_uuid(), 'Palsu', 'admin')$$, 'err');
select t.run('pengguna tidak bisa hapus profil', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$delete from public.profiles where id='aaaaaaaa-0000-0000-0000-000000000003'$$, 'err');
select t.run('fungsi trigger handle_new_user tidak bisa dipanggil klien', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$select public.handle_new_user()$$, 'err');
select t.run('anon tidak bisa memanggil is_admin()', null, 'anon', $$select public.is_admin()$$, 'err');

-- ---- schedules ----
select t.run('anon tidak bisa membaca jadwal', null, 'anon', $$select * from public.schedules$$, 'err');
select t.run('mahasiswa membaca 204 jadwal', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated', $$select * from public.schedules$$, 'rows=204');
select t.run('mahasiswa TIDAK bisa insert jadwal', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.schedules (group_name,day,start_time,end_time,room,course) values ('I-PAI-A','Senin','08:00','09:00','E101','X')$$, 'err');
select t.run('mahasiswa TIDAK bisa update jadwal (0 baris)', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$update public.schedules set room='HACK'$$, 'rows=0');
select t.run('mahasiswa TIDAK bisa hapus jadwal (0 baris)', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$delete from public.schedules$$, 'rows=0');
select t.run('jadwal tetap 204 setelah serangan', null, 'postgres', $$select 1/(select (count(*)=204)::int from public.schedules where room<>'HACK')$$, 'ok');
select t.run('admin insert jadwal valid', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated',
  $$insert into public.schedules (group_name,day,start_time,end_time,room,course) values ('I-PAI-A','Senin','08:00','09:40','E101','Uji Coba')$$, 'rows=1');
select t.run('admin: jam selesai <= jam mulai ditolak', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated',
  $$insert into public.schedules (group_name,day,start_time,end_time,room,course) values ('I-PAI-A','Selasa','10:00','09:00','E101','Uji Terbalik')$$, 'err');
select t.run('admin: jadwal duplikat ditolak', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated',
  $$insert into public.schedules (group_name,day,start_time,end_time,room,course) values ('I-PAI-A','Senin','08:00','09:40','E101','uji coba')$$, 'err');
select t.run('admin: hari tidak valid ditolak', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated',
  $$insert into public.schedules (group_name,day,start_time,end_time,room,course) values ('I-PAI-A','Minggu','08:00','09:00','E101','Hari Salah')$$, 'err');
select t.run('admin: kelompok tidak dikenal ditolak (FK)', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated',
  $$insert into public.schedules (group_name,day,start_time,end_time,room,course) values ('ZZZ-NONE','Senin','08:00','09:00','E101','FK')$$, 'err');
select t.run('admin update jadwal', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated',
  $$update public.schedules set room='E102', verified=true where course='Uji Coba'$$, 'rows=1');
select t.run('updated_at ikut berubah saat update', null, 'postgres',
  $$select 1/(select count(*) from public.schedules where course='Uji Coba' and updated_at>created_at)$$, 'ok');
select t.run('admin hapus jadwal', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated',
  $$delete from public.schedules where course='Uji Coba'$$, 'rows=1');

-- ---- class_groups ----
select t.run('mahasiswa TIDAK bisa tambah kelompok', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated', $$insert into public.class_groups (name) values ('HACK-A')$$, 'err');
select t.run('admin bisa tambah kelompok', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$insert into public.class_groups (name) values ('IX-BARU-A')$$, 'rows=1');
select t.run('nama kelompok tidak valid ditolak', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$insert into public.class_groups (name) values ('<script>')$$, 'err');

-- ruang uji agar laporan lolos validasi ruang (dipasang setelah uji jumlah jadwal)
insert into public.schedules (group_name,day,start_time,end_time,room,course) select 'I-PAI-A','Jumat','13:00','14:00',r,'Ruang uji '||r from (select 'E105' r union select 'E103' union select 'E104' union select 'OVER' union select 'E102' union select 'E101' union select 'RM'||g from generate_series(1,19) g) x on conflict do nothing;
-- ---- reports ----
select t.run('anon tidak bisa insert laporan', null, 'anon',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','E101',current_date,'08:00','09:00','Lainnya')$$, 'err');
select t.run('mahasiswa kirim laporan atas nama sendiri', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason,detail) values ('aaaaaaaa-0000-0000-0000-000000000003','E101',current_date,'08:00','09:00','Lainnya','kosong')$$, 'rows=1');
select t.run('mahasiswa TIDAK bisa melapor atas nama orang lain', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000002','E102',current_date,'08:00','09:00','Lainnya')$$, 'err');
select t.run('mahasiswa TIDAK bisa menyisipkan status=verified saat insert', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason,status) values ('aaaaaaaa-0000-0000-0000-000000000003','E103',current_date,'08:00','09:00','Lainnya','verified')$$, 'err');
select t.run('mahasiswa TIDAK bisa menyisipkan reviewed_by saat insert', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason,reviewed_by) values ('aaaaaaaa-0000-0000-0000-000000000003','E103',current_date,'08:00','09:00','Lainnya','aaaaaaaa-0000-0000-0000-000000000001')$$, 'err');
select t.run('laporan ganda oleh pengguna sama ditolak', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','E101',current_date,'08:00','09:00','Lainnya')$$, 'err');
select t.run('jam selesai <= jam mulai pada laporan ditolak', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','E104',current_date,'09:00','08:00','Lainnya')$$, 'err');
select t.run('tanggal laporan di luar jendela 30 hari ditolak', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','E104',current_date+400,'08:00','09:00','Lainnya')$$, 'err');
select t.run('alasan di luar daftar ditolak', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','E104',current_date,'08:00','09:00','<img onerror=x>')$$, 'err');
select t.run('mahasiswa A membaca laporannya sendiri (1)', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated', $$select * from public.reports$$, 'rows=1');
select t.run('mahasiswa B TIDAK melihat laporan mahasiswa A (0)', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated', $$select * from public.reports$$, 'rows=0');
select t.run('anon tidak bisa membaca laporan', null, 'anon', $$select * from public.reports$$, 'err');
select t.run('admin melihat semua laporan', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$select * from public.reports$$, 'rows=1');
select t.run('pemilik TIDAK bisa mengubah status laporannya sendiri (0 baris)', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$update public.reports set status='verified'$$, 'rows=0');
select t.run('mahasiswa lain TIDAK bisa mengubah laporan orang (0 baris)', 'aaaaaaaa-0000-0000-0000-000000000002', 'authenticated',
  $$update public.reports set admin_note='retas'$$, 'rows=0');
select t.run('mahasiswa TIDAK bisa mengubah isi laporan (kolom tanpa hak)', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$update public.reports set room='X'$$, 'err');
select t.run('mahasiswa TIDAK bisa menghapus laporan', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated', $$delete from public.reports$$, 'err');
select t.run('status laporan tetap pending setelah serangan', null, 'postgres',
  $$select 1/(select (count(*)=1)::int from public.reports where status='pending' and reviewed_by is null)$$, 'ok');
select t.run('admin TIDAK bisa mengubah isi laporan', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$update public.reports set room='X'$$, 'err');
select t.run('admin TIDAK bisa menghapus laporan', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$delete from public.reports$$, 'err');
select t.run('admin: need_info tanpa catatan ditolak', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$update public.reports set status='need_info'$$, 'err');
select t.run('admin: need_info dengan catatan', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$update public.reports set status='need_info', admin_note='Mohon sebutkan jam pengamatan'$$, 'rows=1');
select t.run('reviewed_by & reviewed_at terisi otomatis', null, 'postgres',
  $$select 1/(select count(*) from public.reports where reviewed_by='aaaaaaaa-0000-0000-0000-000000000001' and reviewed_at is not null)$$, 'ok');
select t.run('admin: need_info -> pending ditolak', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$update public.reports set status='pending'$$, 'err');
select t.run('admin: need_info -> verified', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$update public.reports set status='verified'$$, 'rows=1');
select t.run('admin: status final (verified) tidak bisa diubah lagi', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$update public.reports set status='rejected', admin_note='salah klik'$$, 'err');
select t.run('admin: catatan pada status final juga tidak bisa diubah', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$update public.reports set admin_note='edit'$$, 'err');
select t.run('setelah ditolak, laporan sama boleh dikirim ulang', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','E105',current_date,'10:00','11:00','Lainnya')$$, 'rows=1');
select t.run('admin menolak dengan catatan', 'aaaaaaaa-0000-0000-0000-000000000001', 'authenticated', $$update public.reports set status='rejected', admin_note='Ruang sedang dipakai kegiatan' where room='E105'$$, 'rows=1');
select t.run('kirim ulang laporan yang sudah ditolak (index parsial)', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','E105',current_date,'10:00','11:00','Lainnya')$$, 'rows=1');
-- batas 20 laporan pending (Budi sudah punya 1 pending E105; isi sampai 20)
select t.run('batas laporan pending: 19 tambahan diterima', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason)
    select 'aaaaaaaa-0000-0000-0000-000000000003','RM'||g,current_date,'08:00','09:00','Lainnya' from generate_series(1,19) g$$, 'rows=19');
select t.run('batas laporan pending: ke-21 ditolak', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','OVER',current_date,'08:00','09:00','Lainnya')$$, 'err');

select t.run('laporan dengan nama ruang fiktif ditolak (validasi di DB)', 'aaaaaaaa-0000-0000-0000-000000000003', 'authenticated',
  $$insert into public.reports (user_id,room,report_date,start_time,end_time,reason) values ('aaaaaaaa-0000-0000-0000-000000000003','RUANG-FIKTIF',current_date,'10:00','11:00','Lainnya')$$, 'err');

-- ---- ringkasan ----
select case when ok then 'PASS' else 'FAIL' end as hasil, name, detail from t.results order by ok, name;
select count(*) filter (where ok) as pass, count(*) filter (where not ok) as fail, count(*) as total from t.results;
do $$ begin if exists (select 1 from t.results where not ok) then raise exception 'Ada uji RLS yang GAGAL'; end if; end $$;
