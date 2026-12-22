-- ClassFinder — menjadikan akun tertentu sebagai ADMIN.
-- Langkah: (1) daftar akun lewat halaman Registrasi di aplikasi,
--          (2) ganti email di bawah, (3) jalankan di Supabase SQL Editor.
-- Ini SATU-SATUNYA cara memberi role admin. Tidak ada jalur lewat aplikasi/API.

update public.profiles
set role = 'admin'
where email = 'GANTI-DENGAN-EMAIL-ADMIN@contoh.ac.id';

-- Periksa hasilnya (harus 1 baris dengan role = admin):
select id, full_name, email, role from public.profiles where role = 'admin';
