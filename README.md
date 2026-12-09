# Koku Caffe

Web app pemesanan meja mandiri untuk kafe Jepang kasual. Fondasi proyek mengikuti PRD v1.1.

## Status

**M7 — Midtrans Core API sandbox dan webhook pembayaran.** Yang sudah ada:

- React + Vite + TypeScript dengan Cloudflare Vite plugin
- Hono sebagai API di Worker yang sama
- Tailwind CSS v4 dengan token warna dan tipografi Bagian 5.3
- Skema Drizzle: 6 tabel utama dari PRD Bagian 6.2 dan `kitchen_pin_attempts` untuk batas login staf
- Migrasi SQL di `migrations/`
- Seed idempotent: 6 meja, 4 kategori, 16 menu
- `GET /api/health` → `{ "ok": true }`
- `GET /api/config`, `GET /api/menu?t=`, `GET /api/menu/availability?t=`
- Halaman menu pelanggan `/menu?t=...`:
  - header sticky + badge meja
  - tab kategori sticky dengan scroll-spy dan smooth-scroll
  - kartu menu, placeholder inisial, label "Habis"
  - skeleton saat memuat
  - empty state token tidak valid + tombol demo
  - refetch ketersediaan setiap 15 detik (berhenti saat tab tersembunyi)
- Keranjang pelanggan:
  - `src/shared/pricing.ts` untuk unit price, subtotal, PB1 10%, total, dan validasi modifier
  - unit test Vitest untuk kasus wajib PRD 13.1
  - store Zustand per meja dengan key `koku:cart:<qrToken>`
  - Bottom Sheet modifier (radio, grup wajib, stepper kuantitas)
  - Cart Drawer (catatan maks. 100 karakter, nama panggilan 1–30, metode bayar, konfirmasi hapus)
  - bar keranjang mengambang dan rincian Subtotal/PB1/Total
  - nama terakhir disimpan di `koku:customerName`
  - tombol Bayar membuat pesanan dan dikunci selama permintaan diproses
- `POST /api/orders` memvalidasi pesanan, menghitung harga dari database, dan menyimpan pesanan `PENDING` beserta item dan data pembayaran simulasi.
- `GET /api/orders/:id` mengembalikan detail, status pelanggan, dan struk dari data yang disimpan saat memesan. Pesanan yang masih menunggu pembayaran diperiksa kedaluwarsanya saat dibaca.
- `POST /api/orders/:id/simulate-pay` tersedia hanya saat `DEMO_MODE="true"`. Simulasi mengubah pesanan menjadi `PAID` sekali saja, dan tiap percobaan tercatat di `payment_events`.
- Provider Midtrans Core API sandbox/production untuk `QRIS`, `GoPay`, dan `ShopeePay`. QR atau deeplink diambil dari `actions[]` sesuai dokumentasi Midtrans terbaru.
- `POST /api/webhooks/payment` memverifikasi signature SHA-512, mencocokkan `order_id` dan `gross_amount`, menerapkan perubahan status secara idempoten, dan mencatat semua notifikasi ke `payment_events`.
- Halaman pembayaran menampilkan QR simulasi, metode terkunci, dan hitung mundur berdasar jam server. Banner di menu memulihkan pesanan aktif setelah tab ditutup.
- Pelacak pesanan menampilkan tahap dapur dan struk digital, dengan polling yang dijeda saat tab tersembunyi. Keranjang yang belum diubah dikosongkan setelah pembayaran terdeteksi, bukan saat menekan Bayar.
- API staf dapur: login PIN, login demo, cek sesi, dan logout. Cookie staf ditandatangani dan berlaku 12 jam. Setelah lima PIN salah dalam 60 detik, percobaan berikutnya dari IP yang sama ditolak sementara.
- `/kitchen` menyediakan layar PIN, papan Waiting / Preparing / Ready untuk pesanan yang sudah dibayar, timer tiket, sorotan dan suara opsional, serta tab Stok Menu. Perubahan tahap dan stok disimpan lewat API staf; tiket yang sudah diantar keluar dari papan.
- Setiap layar punya state loading, error, dan empty yang eksplisit: skeleton menu, tiket kosong di dapur, keranjang kosong, sesi staf gagal, dan batas error aplikasi dengan tombol **Muat Ulang**.
- Aksesibilitas: tap target minimal 44 px, label pada kontrol, fokus terlihat, drawer/sheet bisa ditutup lewat tombol, gestur, dan tombol Escape, serta fokus keyboard terkurung di dalam sheet.
- Cron Trigger: sweep pesanan `PENDING` yang kedaluwarsa tiap 5 menit dan retensi harian yang menghapus pesanan lebih dari 7 hari beserta item dan event auditnya.
- Anggaran performa: JavaScript awal sekitar 120 KB gzip dan gambar menu memakai `loading="lazy"` dengan dimensi tetap.

## Prasyarat

- Node.js 22.12 atau lebih baru (disarankan versi LTS terbaru)
- npm
- Akun Cloudflare (baru diperlukan saat deploy)

## Menjalankan lokal

```bash
npm ci
npx wrangler d1 migrations apply koku-caffe-db --local
npx wrangler d1 execute koku-caffe-db --local --file=seed.sql
npm run dev
```

Buka URL yang ditampilkan Vite (biasanya `http://localhost:5173`). Halaman React dan API berjalan bersamaan lewat Cloudflare Vite plugin.

Buka halaman menu demo:

```text
http://localhost:5173/menu?t=04-q3w5k8m2
```

Cek API:

```bash
curl http://localhost:5173/api/health
curl http://localhost:5173/api/config
curl "http://localhost:5173/api/menu?t=04-q3w5k8m2"
curl "http://localhost:5173/api/menu/availability?t=04-q3w5k8m2"
```

Hasil `/api/health` yang diharapkan:

```json
{"ok":true}
```

Hasil `/api/config` yang diharapkan:

```json
{"demoMode":true,"paymentProvider":"mock","paymentTtlSeconds":900,"pb1Percent":10}
```

Token kosong atau tidak dikenal akan menghasilkan `404` dengan kode `TABLE_INVALID`.

Data keranjang disimpan di localStorage browser:

- `koku:cart:04-q3w5k8m2` — baris keranjang untuk Meja 04
- `koku:customerName` — nama panggilan terakhir
- `koku:orders` — maksimal lima pesanan terbaru; pesanan yang mencapai status akhir dihapus setelah dicek. Jika ada beberapa pesanan, **Bayar Sekarang** dan **Lihat Status** masing-masing membuka pesanan terbaru dalam kelompoknya.

### Cek alur pelanggan di browser

1. Tambahkan Edamame dari menu demo, buka keranjang, isi nama panggilan, lalu tekan **Bayar**. Halaman pembayaran menampilkan QR simulasi dan timer hampir 15 menit.
2. Tutup tab sebelum membayar. Buka kembali menu demo, lalu tekan banner **Bayar Sekarang**. Nomor pesanan tetap sama, timer melanjutkan sisa waktu, dan isi keranjang belum dihapus.
3. Tekan **Simulasikan Pembayaran Berhasil**. Halaman berpindah ke **Status Pesanan**, tahap **Pesanan Diterima** aktif, dan **Struk Digital** tampil. Tekan **Pesan Lagi** untuk kembali ke menu. Keranjang kosong jika tidak sempat diubah setelah checkout.
4. Untuk melihat polling, buka DevTools → Network dan filter `/api/orders/`. Saat menunggu pembayaran, permintaan berulang sekitar setiap 2,5 detik. Pindah tab dan kembali: permintaan berhenti saat tab tersembunyi dan langsung dilanjutkan saat tab terlihat. Di halaman pelacak, jeda normalnya 4 detik.
5. Untuk menguji stok habis, masukkan dua menu ke keranjang lalu tandai salah satunya **Sold Out** dari tab Stok dapur. Di keranjang, baris terkait ditandai merah dan **Bayar** tidak bisa ditekan sebelum baris itu dihapus. Menu lainnya tetap ada.
6. Saat banner pesanan terlihat, pilih **Offline** di DevTools → Network. Biarkan tab terlihat sampai dua pembaruan gagal: pesan **Koneksi terputus, mencoba lagi…** muncul, tetapi data terakhir tetap terlihat. Kembalikan ke **No throttling**: status diperbarui dan pesan hilang tanpa refresh.

### Cek alur dapur di browser

1. Buka [dashboard dapur lokal](http://localhost:5173/kitchen) dan masuk dengan PIN dari `.dev.vars` atau tombol **Masuk Mode Demo Staff**. Tombol **Suara** mati secara bawaan; aktifkan jika ingin mendengar tiket baru.
2. Buat pesanan dari menu demo. Selama belum dibayar, pesanan tidak muncul di dapur. Setelah disimulasikan bayar, tiket muncul di **Waiting** pada pembaruan berikutnya. Dua pesanan dengan nama berbeda dari Meja 04 tampil sebagai dua tiket terpisah.
3. Tekan **Mulai Masak**, **Tandai Siap**, lalu **Sudah Diantar**. Layar pelanggan mengikuti tahap tanpa refresh. Tiket yang telah diantar hilang dari papan. Gunakan **Kembalikan** di Preparing atau Ready untuk menguji koreksi.
4. Di **Stok Menu**, ubah Edamame menjadi **Sold Out**. Di menu pelanggan, Edamame menjadi **Habis** pada pembaruan ketersediaan berikutnya. Kembalikan stok ke **Available** setelah mencoba.
5. Tekan **Keluar** untuk kembali ke layar PIN. `curl -i http://localhost:5173/api/kitchen/orders` tanpa cookie menghasilkan `401 UNAUTHORIZED`.

### Skrip demo split-screen (PRD 13.4)

Siapkan dua jendela berdampingan:

1. Kiri: HP/emulator dengan `http://localhost:5173/menu?t=04-q3w5k8m2`. Kanan: `http://localhost:5173/kitchen`, lalu **Masuk Mode Demo Staff**.
2. Di kiri, pesan 2 item: satu tanpa modifier (mis. Edamame) dan satu dengan modifier + catatan (mis. Chicken Katsu Don, Togarashi, catatan "Tanpa daun bawang").
3. Isi nama panggilan, tekan **Bayar**, lalu **Simulasikan Pembayaran Berhasil**. Tiket muncul di kolom **Waiting** dalam ±4 detik dengan sorotan **BARU**.
4. Di kanan, tekan **Mulai Masak** → **Tandai Siap** → **Sudah Diantar**. Di kiri, tahap pelacak ikut berpindah tanpa refresh dan tiket hilang dari papan setelah diantar.
5. Di kanan, buka **Stok Menu** dan matikan Edamame. Dalam ±15 detik (atau saat keranjang dibuka), kartu Edamame di kiri berubah menjadi **Habis**.
6. Aktifkan **🔔 Suara** di kanan sebelum membuat tiket berikutnya untuk mendengar nada notifikasi.

### Cron sweep dan retensi lokal

Saat `npm run dev` berjalan, picu handler cron secara manual:

```bash
# Sweep PENDING kedaluwarsa (jadwal tiap 5 menit)
curl "http://localhost:5173/cdn-cgi/local/scheduled?cron=*/5+*+*+*+*&format=json"

# Retensi harian (jadwal 00:00 WIB)
curl "http://localhost:5173/cdn-cgi/local/scheduled?cron=0+17+*+*+*&format=json"
```

Hasil yang diharapkan: `{"outcome":"ok","noRetry":false}`. Untuk menguji retensi tanpa menunggu 7 hari, mundurkan `created_at` satu pesanan lewat D1 lokal, lalu picu cron retensi dan cek jumlah barisnya:

```bash
npx wrangler d1 execute koku-caffe-db --local --command "UPDATE orders SET created_at = created_at - 691200000"
npx wrangler d1 execute koku-caffe-db --local --command "SELECT COUNT(*) AS total FROM orders"
```

## Pengujian

```bash
npm test          # sekali jalan
npm run test:watch
```

Hasil yang diharapkan: **133 tes lulus**, termasuk pengujian state loading/error/empty, Escape pada drawer, banner pesanan terbaru, stok habis saat checkout, pemulihan otomatis setelah koneksi putus, sweep kedaluwarsa dan retensi 7 hari, serta signature dan idempotensi webhook Midtrans. Tes API memakai D1 lokal sementara, tanpa menyentuh database pengembangan atau memerlukan akun Cloudflare.

Pemeriksaan kualitas manual (tidak dijalankan oleh `npm test`):

```bash
# Lighthouse mobile pada halaman menu (target Performance ≥ 85, Accessibility ≥ 90)
npx -y lighthouse "http://localhost:5173/menu?t=04-q3w5k8m2" --only-categories=performance,accessibility --chrome-flags="--headless=new"
```

Hasil terukur pada build produksi: **Performance 90–100** dan **Accessibility 100**. Skor dapat berbeda sedikit antar mesin.

## Variabel rahasia lokal

Salin `.dev.vars.example` menjadi `.dev.vars`, lalu isi `SESSION_SECRET` dengan string acak minimal 32 karakter. File `.dev.vars` tidak masuk git.

## Midtrans Sandbox (fase 2)

Alur mock tetap menjadi default. Untuk mencoba Midtrans Core API sandbox:

1. Buat akun sandbox di [dashboard sandbox Midtrans](https://dashboard.sandbox.midtrans.com/) (akun sandbox dibuat otomatis saat mendaftar; aktivasi lewat email).
2. Di dashboard sandbox, buka **Settings → Access Keys** dan salin **Server Key**. Jangan menempelkan key di chat, issue, atau file yang masuk git.
3. Untuk lokal, tambahkan ke `.dev.vars` (file ini sudah di-`.gitignore`):

   ```dotenv
   MIDTRANS_SERVER_KEY="Server-Key-Sandbox-Anda"
   PAYMENT_PROVIDER="midtrans"
   MIDTRANS_IS_PRODUCTION="false"
   ```

   Nilai `PAYMENT_PROVIDER` di `.dev.vars` menimpa `vars` di `wrangler.jsonc` saat `npm run dev`.

4. Jalankan ulang `npm run dev`, lalu cek konfigurasi:

   ```bash
   curl http://localhost:5173/api/config
   ```

   Hasil yang diharapkan memuat `"paymentProvider":"midtrans"`.

5. Buat pesanan dari menu demo. Respons `POST /api/orders` dan `GET /api/orders/:id` akan berisi `payment.qrUrl` (QRIS/GoPay) dan/atau `payment.deeplinkUrl` (GoPay/ShopeePay). Halaman pembayaran menampilkan QR tersebut atau tombol **Buka aplikasi**.

6. Selesaikan pembayaran lewat **Midtrans Payment Simulator** di dashboard sandbox. Agar webhook bisa masuk, Worker harus dapat diakses dari internet. Deploy Worker atau buat tunnel (misalnya `cloudflared tunnel --url http://localhost:5173`), lalu isi **Settings → Configuration → Payment Notification URL** dengan:

   ```text
   https://<domain-anda>/api/webhooks/payment
   ```

7. Setelah pembayaran, cek status dan audit:

   ```bash
   curl "http://localhost:5173/api/orders/<order-id>"
   npx wrangler d1 execute koku-caffe-db --local --command "SELECT source, external_status, result FROM payment_events ORDER BY created_at DESC LIMIT 5;"
   ```

   Hasil yang diharapkan: `paymentStatus` menjadi `PAID`, dan event `WEBHOOK` memiliki `external_status` `settlement` serta `result` `APPLIED`. Notifikasi duplikat menghasilkan `DUPLICATE` tanpa mengubah `paidAt`.

> Catatan PRD: implementasi ini mengikuti PRD 7.4 dan memakai `MIDTRANS_SERVER_KEY` untuk signature. Sejak 28 Oktober 2026 Midtrans memperkenalkan **Signature Secret Key** terpisah untuk notifikasi. Jika akun sandbox baru Anda menolak signature, PRD 7.4 perlu diputuskan ulang (misalnya menambah `MIDTRANS_SIGNATURE_SECRET_KEY`); jangan mengganti nama key di kode tanpa keputusan itu.

### Deploy dengan Midtrans

1. Simpan Server Key sebagai secret (Wrangler akan meminta nilainya secara interaktif):

   ```bash
   npx wrangler secret put MIDTRANS_SERVER_KEY
   ```

2. Ubah `PAYMENT_PROVIDER` di `wrangler.jsonc` menjadi `"midtrans"`. Untuk sandbox, biarkan `MIDTRANS_IS_PRODUCTION` bernilai `"false"`.
3. Deploy dengan `npm run deploy`.
4. Atur **Payment Notification URL** ke `https://<domain-worker>/api/webhooks/payment`.

> Jangan menaruh Server Key di `wrangler.jsonc`, README, atau commit. Untuk produksi, gunakan Server Key produksi dan ubah `MIDTRANS_IS_PRODUCTION` menjadi `"true"`.

## Build

```bash
npm run build
npm run preview
```

## Deploy (dilakukan terpisah)

1. Login: `npx wrangler login`
2. Buat database: `npx wrangler d1 create koku-caffe-db`
3. Salin `database_id` dari output ke `wrangler.jsonc` (ganti nilai `00000000-...`).
4. Terapkan migrasi dan seed ke database remote:
   - `npx wrangler d1 migrations apply koku-caffe-db --remote`
   - `npm run db:seed:remote`
5. Simpan secret produksi:
   - `npx wrangler secret put KITCHEN_PIN`
   - `npx wrangler secret put SESSION_SECRET`
   - `npx wrangler secret put MIDTRANS_SERVER_KEY` (hanya jika memakai Midtrans)
6. Deploy: `npm run deploy`
7. Buka `https://koku-caffe.<subdomain-anda>.workers.dev/api/health`.

> Untuk produksi sungguhan, ubah `DEMO_MODE` menjadi `"false"` di `wrangler.jsonc` dan gunakan PIN selain `1234`.

## Perintah database

```bash
# Hasilkan migrasi baru setelah mengubah src/db/schema.ts
npm run db:generate

# Terapkan migrasi ke D1 lokal
npx wrangler d1 migrations apply koku-caffe-db --local

# Hasilkan seed.sql lalu isi D1 lokal (aman dijalankan berulang)
npm run db:seed:local

# Cek isi database lokal
npx wrangler d1 execute koku-caffe-db --local --command "SELECT COUNT(*) AS total FROM tables;"
npx wrangler d1 execute koku-caffe-db --local --command "SELECT COUNT(*) AS total FROM categories;"
npx wrangler d1 execute koku-caffe-db --local --command "SELECT COUNT(*) AS total FROM menu_items;"
```
