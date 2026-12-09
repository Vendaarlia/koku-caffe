# Koku Caffe

Web app pemesanan meja mandiri untuk kafe Jepang kasual. Fondasi proyek mengikuti PRD v1.1.

## Status

**M2 — menu pelanggan.** Yang sudah ada:

- React + Vite + TypeScript dengan Cloudflare Vite plugin
- Hono sebagai API di Worker yang sama
- Tailwind CSS v4 dengan token warna dan tipografi Bagian 5.3
- Skema Drizzle lengkap sesuai PRD Bagian 6.2 (6 tabel)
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

## Prasyarat

- Node.js 22.12 atau lebih baru (disarankan versi LTS terbaru)
- npm
- Akun Cloudflare (baru diperlukan saat deploy)

## Menjalankan lokal

```bash
npm install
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

## Variabel rahasia lokal

Salin `.dev.vars.example` menjadi `.dev.vars`, lalu isi `SESSION_SECRET` dengan string acak minimal 32 karakter. File `.dev.vars` tidak masuk git.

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
