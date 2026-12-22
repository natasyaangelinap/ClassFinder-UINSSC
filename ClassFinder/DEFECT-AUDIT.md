# ClassFinder — Defect Audit

Basis audit: `ClassFinder-Soft-Pink-QA-Tested.zip` (demo frontend, data di `localStorage`, role lewat dropdown) → versi 2.0.0 ini.
**Aturan status:** "Fixed" hanya bila ada bukti uji yang benar-benar dijalankan. Bukti diberi tanda: **[DB]** = uji PostgreSQL lokal (`supabase/tests/10_rls_tests.sql`, shim `auth`, bukan Supabase asli), **[UI]** = Vitest dengan Supabase palsu (`src/test/*`), **[BUILD]** = lint/build, **[STATIK]** = pemeriksaan kode/`grep`.
Tidak ada klaim "bebas defect". Tidak ada uji terhadap Supabase sungguhan maupun browser nyata.

## A. Defect dari audit sebelumnya

| ID | Defect | Severity | Root cause | Perbaikan | File utama | Status | Bukti |
|---|---|---|---|---|---|---|---|
| CF-BE-01 | Role dipilih di sisi klien; siapa pun bisa jadi "Admin demo" | Critical | Tidak ada autentikasi/otorisasi server | Supabase Auth; role dari `profiles.role`; RLS + column grants + trigger; guard route | `supabase/001_*.sql`, `Guards.jsx`, `AuthContext.jsx` | **Fixed (terverifikasi di DB lokal + UI palsu; belum di Supabase asli)** | [DB] 65/65 (mis. role=admin via API ditolak, metadata role diabaikan, anon ditolak); [UI] mahasiswa→/admin "Akses ditolak" tanpa query data admin |
| CF-BE-02 | Laporan di `localStorage`, tidak lintas pengguna | High | Tidak ada backend | Tabel `reports` di Postgres | `api.js`, `ReportForm.jsx`, `MyReports.jsx` | **Fixed (idem)** | [STATIK] tidak ada `localStorage` di `src/`; [UI] insert memakai `user_id` dari sesi |
| CF-BE-03 | Pelapor = kunci demo tetap | High | Tidak ada identitas | `reports.user_id = auth.uid()` ditegakkan RLS | `001_*.sql` | **Fixed (idem)** | [DB] melapor atas nama orang lain ditolak; mahasiswa B tidak melihat laporan A |
| CF-DATA-01 | Jadwal JSON statis, tanpa CRUD | Medium | Tidak ada backend | CRUD jadwal admin + tabel `schedules` | `ManageSchedules.jsx`, `ScheduleForm.jsx` | **Fixed (idem)** | [UI] tambah/edit/hapus/verifikasi; [DB] hanya admin bisa menulis |
| CF-DATA-02 | Data ekstraksi PDF mungkin salah/terpotong | Medium | OCR; satu slot jam per baris | 204 baris ditandai `verified=false`, label di UI, alur verifikasi admin | `002_seed.sql`, `ScheduleBrowser.jsx` | **Open (dimitigasi)** | Data **belum** dicocokkan dengan PDF. Perlu kerja manual admin |
| CF-UX-01 | Hasil dibatasi 300 baris | Medium | Tanpa paginasi | "Tampilkan lagi" per 100 baris; pengambilan data melewati batas 1000 baris Supabase | `ScheduleBrowser.jsx`, `api.js` | **Fixed** | [UI] filter/empty state; pagination loop [STATIK] |
| CF-UX-02 | Review laporan tanpa jejak/alasan | Medium | Tidak ada status ber-aturan | Alur status ditegakkan trigger; catatan wajib untuk tolak/minta info; `reviewed_by/at` | `001_*.sql`, `ManageReports.jsx` | **Fixed sebagian** | [DB] transisi tak sah ditolak, status final terkunci. **Tidak ada tabel riwayat perubahan penuh** |
| CF-BUILD-01 | Build tidak terverifikasi | Medium | `npm install` timeout | Install & build dijalankan | — | **Fixed** | [BUILD] `npm ci`, lint, 68 test, build lulus pada salinan bersih |

## B. Defect/risiko baru yang ditemukan & ditangani saat pengerjaan

| ID | Defect | Severity | Root cause | Perbaikan | Status | Bukti |
|---|---|---|---|---|---|---|
| CF-NEW-01 | `react-router` 6.x memiliki advisory (open redirect, ReDoS) | High | Dependensi rentan | Upgrade ke `react-router-dom` 7.18.8 | **Fixed** | [BUILD] `npm audit --omit=dev` = 0 vulnerabilities; test/build ulang lulus |
| CF-NEW-02 | Password/role bisa tak sengaja memakai kunci rahasia di frontend | High (pencegahan) | Salah konfigurasi manusia | `isForbiddenKey` menolak `service_role` / `sb_secret_` | **Fixed** | [UI] unit test deteksi kunci; [STATIK] tidak ada secret di `src`/`dist` |
| CF-NEW-03 | Race: layar dashboard sempat tampil/redirect salah sebelum profil termuat | Medium | Session ada, profil belum | `loading` ditahan sampai profil/ galat tersedia; profil dimuat di efek terpisah (bukan di callback auth) | **Fixed** | [UI] guard & login tests |
| CF-NEW-04 | Kirim laporan ganda / notifikasi sukses terhapus bila klik kedua | Low | Tanpa kunci submit; reset notifikasi saat validasi gagal | `useRef` lock + tombol disabled; notifikasi tidak dihapus bila validasi gagal | **Fixed** | [UI] dblClick = 1 insert (dengan latensi simulasi) |
| CF-NEW-05 | Sidebar putih-di-atas-pink-muda berkontras rendah | Medium | Palet lama | Palet disetel ulang | **Fixed (terukur, bukan visual)** | [STATIK] 29 pasangan warna lulus (teks ≥ 4.5:1, ikon ≥ 3:1) (`check-contrast.mjs`) |
| CF-OPEN-04→ | Dependensi dev rentan (`tinypool`, `@vitest/mocker`, `parse5`) | Low | vitest 3 / jsdom 25 | Upgrade ke vitest 4 + jsdom 31 (+ `@testing-library/dom` eksplisit) | **Fixed** | [BUILD] `npm audit` = 0 vulnerabilities (prod & dev); 68 test lulus; `npm ci` tanpa flag berhasil |
| CF-OPEN-05→ | Tidak ada lupa/reset password | Medium | Belum diimplementasi | Halaman `/forgot` + `/reset-password` (hanya aktif dengan sesi recovery); setelah ganti password otomatis keluar | **Fixed (logika UI)** | [UI] 5 uji: validasi, redirectTo, tautan tanpa recovery & sesi biasa ditolak, alur penuh. **Email asli belum diuji** |
| CF-OPEN-06→ | Tidak ada Content-Security-Policy | Low | Tidak bisa diuji | CSP di `vercel.json` (script `'self'`, connect hanya host Supabase Anda, fonts Google) | **Fixed — BELUM diuji di browser** | [STATIK] `dist/index.html` tanpa inline script. Bila ada sumber yang terblokir, lihat Console dan sesuaikan `vercel.json` |
| CF-OPEN-07→ | `reports.room` bisa nama ruang bebas | Low | Hanya validasi klien | Trigger menolak ruang yang tidak ada di `schedules` | **Fixed** | [DB] uji "ruang fiktif ditolak"; 65/65 |

## C. Keterbatasan & risiko yang BELUM selesai (jujur)

| ID | Item | Severity | Catatan |
|---|---|---|---|
| CF-OPEN-01 | Sebagian teruji: database asli sudah berisi skema+seed dan lolos 13 uji keamanan (QA-REPORT §3b). Belum diuji: Auth email/login dari aplikasi (URL project sudah dikonfigurasi, tetapi lingkungan pengerjaan tidak dapat menjangkau `*.supabase.co`, dan Publishable key belum diberikan) (Auth email, PostgREST, kebijakan default project) | **High (risiko verifikasi)** | Perilaku `signUp` pada email yang sudah ada, template email, dan embedding `profiles(...)` mengikuti dokumentasi, tapi belum dijalankan. Lakukan checklist di `QA-REPORT.md` §5 sebelum rilis |
| CF-OPEN-02 | Tidak ada uji browser/E2E & tidak ada pemeriksaan visual responsif | Medium | Chromium/Playwright tidak tersedia di lingkungan pengerjaan. Responsif hanya ditinjau dari CSS + uji logika drawer |
| CF-OPEN-03 | Data jadwal belum diverifikasi manual (lihat CF-DATA-02) | Medium | Jam selesai pada 204 baris adalah 1 slot saja |
| CF-OPEN-08 | Pencegahan duplikat laporan per-pengguna (bukan global) | Low | Keputusan privasi: tidak membocorkan keberadaan laporan pengguna lain. Admin bisa menerima laporan serupa dari banyak orang |
| CF-OPEN-09 | Status "Perlu informasi" tanpa saluran balasan mahasiswa | Low | Keputusan desain (bukan bug): mahasiswa melihat catatan lalu mengirim laporan baru |
| CF-OPEN-10 | Rate limiting login/registrasi hanya bawaan Supabase | Low | Konfigurasi di dashboard Supabase (Auth → Rate Limits / CAPTCHA); tidak bisa diselesaikan dari kode |
