# Koku Caffe

Web app pemesanan meja mandiri untuk kafe Jepang kasual. Fondasi proyek mengikuti PRD v1.1.

## Status

**M1 — skema & seed.** Yang sudah ada:

- React + Vite + TypeScript dengan Cloudflare Vite plugin
- Hono sebagai API di Worker yang sama
- Tailwind CSS v4
- Skema Drizzle lengkap sesuai PRD Bagian 6.2 (6 tabel)
- Migrasi SQL di `migrations/`
- Seed idempotent: 6 meja, 4 kategori, 16 menu
- `GET /api/health` → `{ "ok": true }`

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

Cek API:

```bash
curl http://localhost:5173/api/health
```

Hasil yang diharapkan:

```json
{"ok":true}
```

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
