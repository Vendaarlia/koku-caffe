Berikut PRD v1.1 lengkap. Saya taruh dalam satu blok kode supaya mudah disalin utuh ke file `PRD.md`.

````markdown
# Product Requirements Document (PRD): Koku Caffe

**Project Slug:** `koku-caffe`
**Project Type:** Web-Based Table Self-Order & Kitchen Display System (MVP / Portfolio)
**Domain:** F&B — Modern Japanese Casual Cafe
**Version:** 1.1 (MVP)
**Status:** Ready for Implementation
**Target Deploy:** Cloudflare Workers (Static Assets) + D1

---

## 0. Informasi Dokumen

### 0.1 Cara Membaca Dokumen Ini
- **Pemilik produk / desainer:** baca Bagian 1, 2, 5, 11, dan 13.
- **Developer / AI coding agent:** seluruh dokumen mengikat. Jika ada konflik, urutan prioritas: Bagian 4 (Aturan Bisnis) → Bagian 7 (API) → Bagian 6 (Data) → Bagian 5 (UI).
- Kata **WAJIB** = harus ada di MVP. **SEBAIKNYA** = dikerjakan jika waktu cukup. **OPSIONAL** = fase lanjutan.

### 0.2 Changelog v1.0 → v1.1

| Area | Perubahan |
|---|---|
| Stack | Dikunci: Cloudflare Workers + React/Vite + Hono + D1 + Drizzle. Polling saja, SSE dihapus dari MVP. |
| Pembayaran | Abstraksi `PaymentProvider`: Fase 1 `mock`, Fase 2 Midtrans Core API (sandbox). Metode bayar dikunci setelah order dibuat. |
| State machine | Mapping status DB ↔ dapur ↔ pelanggan didefinisikan. Tombol "Sudah Diantar" (`SERVED`) ditambahkan. Transisi dilindungi pengecekan `from → to`. |
| Expiry | Kolom `expiresAt` + lazy-expiry di server. Timer klien memakai waktu server. |
| Harga | Aturan modifier, snapshot harga dan modifier, serta validasi server didefinisikan. Modifier memakai `id` stabil. |
| Keamanan | PIN dapur diverifikasi server dengan cookie bertanda tangan. `simulate-pay` hanya aktif saat `DEMO_MODE`. Webhook memakai verifikasi signature dan idempotensi. |
| Data | Ditambah `expiresAt`, `updatedAt`, `preparingAt`, `readyAt`, `servedAt`, tabel `payment_events`, index. `orderNumber` berupa kode acak pendek. |
| API | Kontrak lengkap semua endpoint, format error standar, daftar kode error. |
| Dokumen | Seed data, NFR, acceptance criteria terukur, edge case matrix, roadmap milestone, known limitations. |

### 0.3 Keputusan Terkunci

1. Hosting: Cloudflare Workers dengan Static Assets. Satu deploy untuk tampilan dan API.
2. Real-time: **short polling** dengan jeda sadar-visibilitas dan backoff. Tanpa SSE/Durable Objects.
3. Pembayaran: mock dulu, lalu Midtrans Core API sandbox. Xendit tidak dipakai.
4. PB1 10% **eksklusif** (ditambahkan di atas harga menu).
5. Setiap HP yang memindai QR membuat order **independen** (pembayaran dan tiket sendiri).
6. Metode bayar **dikunci** setelah order dibuat. Tidak ada tombol ganti metode.
7. Status `SERVED` ditandai staf lewat tombol **"Sudah Diantar"** di kolom Ready.
8. Gambar menu memakai placeholder dulu. `imageUrl` boleh kosong.

---

## 1. Ringkasan Produk & Visi

### 1.1 Latar Belakang
Pelanggan kafe modern didominasi anak muda yang menginginkan transaksi cepat, harga transparan, dan status pesanan yang jelas tanpa mengantre di kasir. **Koku Caffe** adalah aplikasi pemesanan meja berbasis web tanpa instalasi (*zero-install*) untuk kedai makanan Jepang kasual, dengan target alur pemesanan di bawah 60 detik.

### 1.2 Target Pengguna
- **Demografi:** Gen Z & Milenial muda (18–30 tahun), ekonomi menengah.
- **Perilaku:** terbiasa dengan QRIS/e-wallet dan *self-service*, peka estetika, menghargai efisiensi waktu.
- **Pengguna sekunder:** staf dapur (tablet landscape) yang butuh antrean jelas dan cepat dibaca.

### 1.3 Model Operasional & Batasan MVP
- **Pay First:** pelanggan membayar secara digital sebelum tiket muncul di dapur.
- **Menu terkurasi:** Donburi, Ramen, Sides, Drinks, dengan kustomisasi ringan (pilihan tunggal per grup).
- **Order independen per HP:** tidak ada konsep "sesi meja" atau penggabungan tagihan. Satu meja bisa punya banyak order aktif. Efek sampingnya, *split bill* otomatis terpenuhi.
- **Portfolio / Sandbox Ready:** seluruh alur *end-to-end* bisa dites tanpa uang riil (mock provider, lalu Midtrans Sandbox).

---

## 2. Ruang Lingkup

### 2.1 In-Scope (MVP)

**A. Customer Mobile Web App**
1. Deteksi meja dari parameter URL `?t=<qrToken>`.
2. Katalog menu visual-first dengan tab kategori *sticky* (scroll-spy).
3. *Quick-add* untuk item tanpa modifier, *Bottom Sheet* untuk item dengan modifier.
4. Keranjang (slide-up drawer) dengan catatan per baris, input Nama Panggilan, pemilih metode bayar, dan rincian Subtotal + PB1 10%.
5. Payment Screen dengan countdown 15 menit, QR/instruksi bayar, dan panel Demo Mode.
6. Live Order Tracker (3 tahap) dengan struk digital.
7. Repeat order ("Pesan Lagi") dengan banner pesanan aktif.
8. Pemulihan sesi (keranjang dan order tetap ada setelah refresh atau tab tertutup).

**B. Kitchen Display System (`/kitchen`)**
1. Login PIN (diverifikasi server) dan tombol Masuk Mode Demo Staff (hanya saat `DEMO_MODE`).
2. Papan 3 kolom (Waiting, Preparing, Ready), hanya menampilkan order `PAID`.
3. Elapsed timer, sorotan catatan, nomor meja besar, nama panggilan.
4. Notifikasi order baru (bunyi dan visual).
5. Tab Stok Menu dengan toggle Available / Sold Out.

### 2.2 Out-of-Scope
- Akun pelanggan, login OTP, loyalty.
- Kustomisasi kompleks (multi-select, tingkat kematangan, racikan kaldu, AYCE).
- Pembatalan, refund, atau penggantian metode bayar dari aplikasi.
- Printer termal, laporan keuangan, modul akuntansi.
- Multi-cabang, multi-bahasa, panel admin CRUD menu (menu diubah lewat seed).

### 2.3 Known Limitations (diterima secara sadar)
| # | Keterbatasan | Mitigasi MVP |
|---|---|---|
| L1 | **Stok habis setelah pelanggan membayar** (Pay First). Tidak ada alur cancel/refund di aplikasi. | Staf mendatangi meja dan menawarkan pengganti. Refund dilakukan manual di dashboard gateway. |
| L2 | QR meja statis. Siapa pun yang punya URL bisa memesan atas nama meja tersebut. | Wajar untuk demo. Dibatasi `MAX_PENDING_PER_TABLE`. |
| L3 | Webhook "paid" yang datang setelah order `EXPIRED` tidak mengubah status. | Dicatat di `payment_events`. Expiry Midtrans disamakan dengan expiry lokal supaya jarang terjadi. |
| L4 | Dua baris dengan item dan modifier sama tidak bisa punya catatan berbeda (satu baris = satu catatan). | Pelanggan menggabungkan catatan atau membuat order terpisah. |
| L5 | Order PENDING lama tetap bisa dibayar sampai expired meski pelanggan sudah membuat order baru. | Banner menampilkan order menunggu bayar. Fitur batal masuk backlog. |
| L6 | Polling menghasilkan latensi hingga 4 detik. | Cukup untuk demo split-screen. |

---

## 3. Arsitektur Teknis

### 3.1 Stack

| Lapisan | Pilihan |
|---|---|
| Hosting | Cloudflare Workers + Static Assets |
| Frontend | React + Vite + TypeScript, React Router, Tailwind CSS |
| Data fetching & polling | TanStack Query (`refetchInterval`, backoff, pause saat tab tersembunyi) |
| State keranjang | Zustand dengan middleware `persist` (localStorage) |
| API | Hono (TypeScript) di Worker yang sama |
| Validasi | Zod, skema dipakai bersama klien dan server di `src/shared` |
| Database | Cloudflare D1 (SQLite) |
| ORM & migrasi | Drizzle ORM + drizzle-kit (output SQL ke `migrations/`, diterapkan dengan `wrangler d1 migrations apply`) |
| ID | `nanoid` |
| QR | `qrcode.react` (render QR di klien) |
| Test | Vitest (unit dan integrasi), checklist manual untuk E2E |

**Catatan:**
- Mulai dari template resmi `npm create cloudflare@latest` (React + Vite), lalu tambahkan Hono. Plugin `@cloudflare/vite-plugin` boleh dipakai agar `npm run dev` menjalankan tampilan dan API sekaligus.
- Jangan memakai library Node-only (mis. `midtrans-client`). Panggil Midtrans dengan `fetch`.
- D1 **tidak mendukung transaksi interaktif**. Operasi multi-statement yang harus atomik (buat order + order_items) memakai `db.batch([...])`.

### 3.2 Struktur Folder

```text
koku-caffe/
├─ wrangler.jsonc
├─ drizzle.config.ts
├─ migrations/                 # SQL hasil drizzle-kit generate
├─ public/images/menu/         # WebP 400x400 (placeholder jika kosong)
├─ scripts/
│  ├─ seed.ts                  # menghasilkan seed.sql
│  └─ generate-qr.ts           # OPSIONAL: PNG QR per meja
└─ src/
   ├─ shared/                  # dipakai klien & server
   │  ├─ constants.ts          # PB1_PERCENT, PAYMENT_TTL_MS, limit input
   │  ├─ schemas.ts            # Zod request/response
   │  ├─ pricing.ts            # fungsi hitung harga (murni, teruji)
   │  └─ status.ts             # mapping status & transisi
   ├─ db/
   │  └─ schema.ts
   ├─ worker/
   │  ├─ index.ts              # Hono app, mount routes
   │  ├─ routes/               # config, menu, orders, webhooks, kitchen
   │  ├─ services/             # orderService, expiry, orderNumber
   │  ├─ payments/             # PaymentProvider, mock.ts, midtrans.ts
   │  └─ middleware/           # requireStaff, errorHandler
   └─ client/
      ├─ main.tsx
      ├─ pages/                # MenuPage, PayPage, TrackerPage, KitchenPage
      ├─ components/
      ├─ stores/               # cartStore, activeOrdersStore
      └─ lib/                  # api.ts, serverClock.ts, format.ts
```

### 3.3 Konfigurasi Environment

`wrangler.jsonc` (sesuaikan `compatibility_date` dengan tanggal hari ini):

```jsonc
{
  "name": "koku-caffe",
  "main": "src/worker/index.ts",
  "compatibility_date": "2025-09-01",
  "assets": {
    "directory": "./dist/client",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    { "binding": "DB", "database_name": "koku-caffe-db", "database_id": "<ISI_SETELAH_CREATE>" }
  ],
  "vars": {
    "DEMO_MODE": "true",
    "PAYMENT_PROVIDER": "mock"
  }
}
```

| Nama | Jenis | Keterangan |
|---|---|---|
| `DB` | D1 binding | Database |
| `DEMO_MODE` | var | `"true"` mengaktifkan `simulate-pay`, tombol Demo Staff, dan tombol Meja 04 Demo. **Wajib `"false"` untuk produksi sungguhan.** |
| `PAYMENT_PROVIDER` | var | `mock` atau `midtrans` |
| `KITCHEN_PIN` | **secret** | PIN dapur. Demo default `1234`. Jika `DEMO_MODE=false` dan PIN masih `1234`, server menolak login (500 `CONFIG_INSECURE`). |
| `SESSION_SECRET` | **secret** | Kunci HMAC cookie staf (minimal 32 karakter acak) |
| `MIDTRANS_SERVER_KEY` | **secret** (Fase 2) | Server key sandbox |
| `MIDTRANS_IS_PRODUCTION` | var (Fase 2) | `"false"` |

Untuk pengembangan lokal, taruh secret di `.dev.vars` (**jangan di-commit**; masukkan ke `.gitignore`).

### 3.4 Anggaran Kuota (Free Tier)
Polling dapur 4 detik ≈ 21.600 request/hari per tablet bila aktif 24 jam. Itu masih jauh di bawah batas request harian Workers gratis (100.000) untuk skala demo. Karena itu polling wajib **berhenti saat tab tersembunyi** (Bagian 8).

---

## 4. Aturan Bisnis Inti

### 4.1 Perhitungan Harga (server adalah sumber kebenaran)

```text
unitPrice  = menuItem.price + Σ extraPrice dari opsi modifier terpilih
lineTotal  = unitPrice × quantity
subtotal   = Σ lineTotal
taxAmount  = Math.round(subtotal × PB1_PERCENT / 100)    // PB1_PERCENT = 10 (aritmetika integer)
grandTotal = subtotal + taxAmount
```

- Semua nilai berupa **integer Rupiah**. Tidak ada desimal.
- Klien boleh menghitung untuk tampilan, tetapi server **selalu menghitung ulang** dari database dan mengabaikan angka dari klien.
- Contoh: Chicken Katsu Don 38.000 + Togarashi +2.000, qty 1 → subtotal 40.000, PB1 4.000, total 44.000.
- `unitPriceSnapshot` menyimpan **harga final per unit termasuk modifier** (40.000 pada contoh). `basePriceSnapshot` menyimpan harga dasar menu (38.000).

### 4.2 Aturan Modifier
- Setiap grup modifier adalah **pilihan tunggal** (radio). Multi-select di luar scope.
- Grup `required: true` wajib dipilih tepat satu. Grup `required: false` boleh tidak dipilih (maksimal satu).
- Request mengirim `{ groupId, optionId }`. Server memvalidasi bahwa:
  1. `groupId` ada pada item tersebut, tanpa duplikat grup;
  2. `optionId` ada pada grup itu;
  3. semua grup wajib terpenuhi.
- Pelanggaran → `422 MODIFIER_INVALID`.
- Server menyimpan snapshot lengkap `{groupId, groupName, optionId, optionLabel, extraPrice}` di `order_items.selectedModifiers`, sehingga struk lama tetap benar meski menu berubah.

### 4.3 Batas Input

| Field | Aturan |
|---|---|
| `customerName` | trim, 1–30 karakter, tanpa karakter kontrol |
| `notes` | opsional, maksimal 100 karakter |
| `quantity` per baris | integer 1–20 |
| Jumlah baris per order | 1–15 |
| `MAX_PENDING_PER_TABLE` | 5 order `PENDING` yang belum expired per meja. Selebihnya `429 TOO_MANY_PENDING_ORDERS`. |

### 4.4 State Machine Order

**Dua dimensi status yang independen:**

```text
paymentStatus : PENDING ──► PAID
                   ├──────► EXPIRED   (waktu habis)
                   └──────► FAILED    (ditolak gateway)
kitchenStatus : NULL (belum dibayar) ──[saat PAID]──► WAITING ──► PREPARING ──► READY ──► SERVED
```

- `kitchenStatus` bernilai **NULL** selama `paymentStatus ≠ PAID`. Saat order menjadi PAID, server mengisinya `WAITING` dan `paidAt`, dalam **satu UPDATE atomik**.
- `PAID`, `EXPIRED`, `FAILED` adalah status akhir pembayaran. Tidak ada transisi keluar.
- Transisi dapur yang valid:

| Dari | Ke | Keterangan |
|---|---|---|
| WAITING | PREPARING | tombol "Mulai Masak" |
| PREPARING | READY | tombol "Tandai Siap" |
| READY | SERVED | tombol "Sudah Diantar" |
| PREPARING | WAITING | "Kembalikan" (koreksi salah tekan) |
| READY | PREPARING | "Kembalikan" |

`SERVED` adalah status akhir. Transisi lain → `422 INVALID_TRANSITION`.

- Setiap PATCH wajib menyertakan `from` (status yang dilihat klien). Server mengeksekusi `UPDATE ... WHERE id=? AND kitchen_status=:from` dan memeriksa jumlah baris yang berubah. Jika 0, kembalikan `409 STATUS_CONFLICT` beserta status terkini. Ini mencegah double-click dan konflik antar tablet.
- Timestamp transisi: `PREPARING→preparingAt`, `READY→readyAt`, `SERVED→servedAt`. Saat "Kembalikan", timestamp status yang ditinggalkan di-null-kan.

### 4.5 Mapping Status (satu sumber kebenaran)

Server menurunkan `displayStatus` untuk klien pelanggan sehingga klien tidak perlu menebak.

| paymentStatus | kitchenStatus | `displayStatus` | Label pelanggan | Tahap stepper | Kolom dapur |
|---|---|---|---|---|---|
| PENDING | NULL | `AWAITING_PAYMENT` | Menunggu Pembayaran | — | tidak tampil |
| EXPIRED | NULL | `EXPIRED` | Pembayaran Kedaluwarsa | — | tidak tampil |
| FAILED | NULL | `FAILED` | Pembayaran Gagal | — | tidak tampil |
| PAID | WAITING | `RECEIVED` | Pesanan Diterima | 1 | Waiting |
| PAID | PREPARING | `COOKING` | Sedang Dimasak | 2 | Preparing |
| PAID | READY | `READY` | Siap Diantar | 3 | Ready |
| PAID | SERVED | `COMPLETED` | Selesai, selamat menikmati 🍜 | 3 (selesai) | hilang dari papan |

Di UI maupun kode, hanya kata dari kolom *Label pelanggan* dan *Kolom dapur* yang boleh muncul. Istilah "Confirmed" dari v1.0 dihapus.

### 4.6 Kedaluwarsa Pembayaran (Expiry)
- Saat order dibuat: `expiresAt = createdAt + 15 menit` (`PAYMENT_TTL_MS = 900000`).
- **Lazy expiry (WAJIB):** setiap kali order dibaca (`GET /api/orders/:id`) atau dibayar (`simulate-pay`, webhook), server memeriksa. Jika `paymentStatus='PENDING'` dan `now >= expiresAt`, jalankan `UPDATE ... SET payment_status='EXPIRED' WHERE id=? AND payment_status='PENDING'`.
- **Cron sweep (SEBAIKNYA):** Cloudflare Cron Trigger tiap 5 menit menandai semua PENDING yang lewat `expiresAt` sebagai EXPIRED.
- `simulate-pay` pada order expired → `409 ORDER_EXPIRED`.
- Webhook settlement pada order EXPIRED → status tidak berubah, event dicatat (lihat L3).
- Klien menghitung countdown dari `expiresAt` dengan koreksi jam server (Bagian 8.3). Tampilan akhir selalu mengikuti `paymentStatus` dari server.

### 4.7 Idempotensi Pembayaran
Transisi PENDING → PAID hanya dilakukan lewat satu fungsi `markOrderPaid(orderId, source)`:

```text
UPDATE orders
SET payment_status='PAID', kitchen_status='WAITING', paid_at=:now, updated_at=:now
WHERE id=:id AND payment_status='PENDING' AND expires_at > :now
RETURNING id
```

- Jika `RETURNING` kosong, baca status saat ini. Jika sudah PAID, perlakukan sebagai sukses (idempotent, tanpa efek ganda). Jika EXPIRED atau FAILED, kembalikan konflik.
- Simulate-pay dan webhook yang menembak order yang sama aman karena keduanya memakai fungsi ini.
- Setiap percobaan dicatat di `payment_events`.

### 4.8 Identitas Order
- `orders.id` = `"ord_" + nanoid(16)`. Tidak bisa ditebak. Ini adalah "kunci akses" ke halaman order pelanggan (`/order/:id`), karena tidak ada login.
- `orderNumber` = `"KC-" + 4 karakter` dari alfabet `23456789ABCDEFGHJKLMNPQRSTUVWXYZ` (tanpa 0/O/1/I). Contoh: `KC-4F7A`. Kolom bersifat `UNIQUE`. Jika terjadi tabrakan, ulangi pembuatan kode (maksimal 5 kali). Tidak ada counter global, sehingga tidak ada race condition.
- `orderNumber` dipakai untuk komunikasi manusia (layar dapur, struk). `id` dipakai untuk URL dan API.

### 4.9 Ketersediaan Stok
- `POST /api/orders` memvalidasi `isAvailable` semua item. Jika ada yang tidak tersedia → `409 ITEM_UNAVAILABLE` dengan `unavailableItemIds`, dan order **tidak dibuat**.
- Jeda antara validasi dan insert dianggap dapat diterima (jendela milidetik, lihat L1).

---

## 5. Spesifikasi UI/UX

### 5.1 Peta Halaman & Routing

| Route | Halaman | Aturan |
|---|---|---|
| `/` | Landing minimal | Teks "Pindai QR di meja Anda". Jika `demoMode`, tampilkan tombol demo Meja 04. |
| `/menu?t=<qrToken>` | Customer Menu | Token tidak valid → empty state (5.4). |
| `/order/:id/pay` | Payment Screen | Jika sudah PAID → redirect ke `/order/:id`. Jika EXPIRED/FAILED → tampilan terminal. |
| `/order/:id` | Live Order Tracker | Jika masih PENDING → redirect ke `/order/:id/pay`. |
| `/kitchen` | Kitchen Dashboard | Belum login → layar PIN. |

### 5.2 Alur Pengguna

```text
[Scan QR: /menu?t=04-q3w5k8m2]
        │  GET /api/menu
        ▼
[1. Customer Menu] ─(ada modifier)─► [Bottom Sheet] ─┐
        │                                            │
        └─(tanpa modifier, klik '+')─────────────────┤
                                                     ▼
                                          [Floating Cart Bar]
                                                     │
                                                     ▼
                                          [2. Cart Drawer]
                                  (nama, catatan, metode bayar, Bayar)
                                                     │  POST /api/orders
                                                     ▼
 [3. Payment Screen /order/:id/pay]  ── polling 2,5 dtk ──► PAID
        │  (QR / e-wallet, countdown, Demo panel)           │
        │                                                    ▼
        └──────────────────────────────────► [4. Order Tracker /order/:id]
                                                     ▲   (polling 4 dtk)
                                                     │
                                        [5. Kitchen /kitchen]
                                        (polling 4 dtk, ubah status)
```

### 5.3 Design System

**Estetika:** Modern Japanese Craft Cafe. Bersih, hangat, kontras tinggi, dioptimalkan untuk satu tangan (thumb-zone).

| Token | Warna | Pemakaian |
|---|---|---|
| Canvas | Warm Washi `#FAF8F5` | Latar halaman |
| Surface | White `#FFFFFF`, border `#EAE5DC` | Kartu |
| Ink | Sumi Charcoal `#1C1B1A` | Teks utama |
| Primary CTA | Torii Vermilion `#D9381E` | Tombol utama, badge penting |
| Success | Deep Matcha `#3B5E47` | PAID, Ready, tersedia |
| Warning | Amber `#B7791F` | Tiket menunggu lama, Waiting |
| Danger | Crimson `#B42318` | Error, expired, sold-out error |
| Muted | `#6B655C` | Teks sekunder |

- **Tipografi:** Plus Jakarta Sans (fallback Inter, `system-ui`). Semua angka harga dan timer memakai `font-variant-numeric: tabular-nums`.
- **Format Rupiah:** `Intl.NumberFormat('id-ID', {style:'currency', currency:'IDR', maximumFractionDigits:0})` → `Rp 44.000`.
- **Tap target:** minimal 44×44 px. **Kontras** teks: lulus WCAG AA (verifikasi pasangan warna sebelum rilis).
- **Motion:** transisi drawer atau sheet 200–250 ms. Hormati `prefers-reduced-motion`.
- **Placeholder gambar:** jika `imageUrl` kosong atau gagal dimuat, tampilkan kotak 1:1 berwarna hangat (turunan Washi/matcha/vermilion lembut per kategori) berisi inisial nama menu. Tata letak tidak boleh bergeser (`width`/`height` eksplisit).

### 5.4 Spesifikasi Layar

#### A. Customer Menu (`/menu`)
- **Header sticky:** branding "Koku Caffe" dan badge `Meja 04`.
- **Banner pesanan aktif** (di bawah header, jika ada; lihat 5.5):
  - `1 Pesanan Sedang Diproses • Lihat Status →`
  - `1 Pesanan Menunggu Pembayaran • Bayar Sekarang →`
- **Tab kategori sticky** dengan scroll-spy. Klik tab melakukan smooth-scroll.
- **Kartu menu (horizontal):** foto 1:1 88×88 px, tag, nama, deskripsi maksimal 2 baris, harga, tombol `+` (tanpa modifier) atau `Pilih` (dengan modifier).
- **Item `isAvailable=false`:** kartu pudar, label "Habis", tombol dinonaktifkan.
- **Floating Cart Bar** (muncul jika keranjang tidak kosong): `{n} item • Rp {subtotal}` dan tombol "Lihat Keranjang".
- **Loading:** skeleton kartu. **Error muat:** pesan "Menu gagal dimuat" dengan tombol Coba Lagi.
- **Refetch ketersediaan:** lihat Bagian 8.

**Empty state token tidak valid** (token kosong, tidak ditemukan, atau meja nonaktif; satu pesan yang sama untuk semua kasus):
> "Kode meja tidak valid atau tidak aktif. Silakan pindai ulang kode di meja Anda."

Jika `demoMode`: tombol sekunder **[Masuk sebagai Meja 04 (Demo)]**.

#### B. Bottom Sheet Modifier
- Foto kecil, nama, harga dasar.
- Tiap grup ditampilkan sebagai daftar radio dengan harga tambahan (`+Rp 2.000`). Grup wajib diberi label "Wajib".
- Tombol utama **"Tambah • Rp {unitPrice × qty}"** dinonaktifkan sampai semua grup wajib terisi. Stepper kuantitas ada di sheet.
- Menutup sheet (swipe atau tap luar) tidak menambah apa pun.

#### C. Cart Drawer
- Daftar baris: nama, ringkasan modifier, harga baris, stepper kuantitas (kuantitas 0 → konfirmasi hapus), tombol "+ Catatan" (input maksimal 100 karakter).
- **Identitas baris:** satu baris = kombinasi unik `menuItemId` + set opsi modifier. Menambah item dan modifier yang sama menaikkan kuantitas baris yang ada. Modifier berbeda → baris baru.
- Input tunggal **Nama Panggilan** (wajib, 1–30 karakter, disimpan di localStorage untuk pesanan berikutnya).
- **Pemilih metode bayar:** QRIS (default), GoPay, ShopeePay (radio).
- Rincian: Subtotal, **PB1 (10%)**, **Total**. Teks kecil: "Harga belum termasuk PB1 10%, sudah ditambahkan di atas."
- Tombol **"Bayar • Rp {grandTotal}"** (Vermilion). Saat diklik: tombol loading dan nonaktif (cegah double submit).
- **Penanganan 409 ITEM_UNAVAILABLE:** banner merah "Beberapa menu baru saja habis", baris terkait ditandai merah dengan tombol Hapus, dan tombol Bayar dinonaktifkan sampai baris itu dihapus.
- Setelah sukses: simpan order ke `activeOrders` **saat itu juga** (status masih PENDING), lalu navigasi ke `/order/:id/pay`.
- Keranjang dikosongkan **saat order terdeteksi PAID**, bukan saat dibuat. Jika order expired, "Buat Ulang Pesanan" mengembalikan pelanggan ke menu dengan keranjang masih utuh.

#### D. Payment Screen (`/order/:id/pay`)
- Header: nomor order (`KC-4F7A`), nominal **besar**, metode bayar (terkunci, tanpa tombol ganti).
- **Countdown** `MM:SS` dari `expiresAt` (koreksi jam server). Warna berubah Danger pada < 2 menit.
- **Kotak pembayaran:**
  - Provider `mock`: render QR dari `payment.qrString` dengan label metode. Untuk GoPay/ShopeePay tampilkan teks "Simulasi e-wallet".
  - Provider `midtrans` (Fase 2): QRIS menampilkan QR dari gateway. GoPay/ShopeePay menampilkan tombol "Buka aplikasi" (deeplink) dan/atau QR.
- **Panel `SANDBOX / PORTFOLIO DEMO MODE`:** hanya tampil jika `config.demoMode`. Berisi tombol **[Simulasikan Pembayaran Berhasil]**.
- **Status polling** (2,5 dtk): PAID → redirect ke `/order/:id`. EXPIRED → tampilan Kedaluwarsa. FAILED → tampilan Gagal.
- **Kedaluwarsa:** ikon, teks "Waktu pembayaran habis", tombol **[Buat Ulang Pesanan]** → `/menu?t=<qrToken>`.
- **Gagal:** teks "Pembayaran gagal", tombol **[Coba Pesan Lagi]** → menu.
- Tidak ada tombol Batal di MVP (lihat L5).

#### E. Live Order Tracker (`/order/:id`)
- Stepper 3 tahap: **Pesanan Diterima → Sedang Dimasak → Siap Diantar**. Tahap aktif mengikuti `displayStatus` (tabel 4.5).
- Setelah `COMPLETED`: pesan "Selesai, selamat menikmati 🍜", polling berhenti.
- Header: `KC-4F7A • Meja 04 • {nama}`.
- **Struk digital:** daftar item (nama, modifier, catatan, kuantitas, harga baris), Subtotal, PB1 10%, Total, metode bayar, waktu bayar (WIB).
- Tombol **"Pesan Lagi"** → `/menu?t=<qrToken>` dengan keranjang kosong dan banner pesanan aktif.
- Saat jaringan putus: banner kecil "Koneksi terputus, mencoba lagi…".

#### F. Kitchen Dashboard (`/kitchen`)
Target: tablet/desktop landscape ≥ 1024 px.

- **Layar PIN:** keypad numerik besar, input titik-titik, tombol **[Masuk Mode Demo Staff]** (hanya jika `demoMode`). Pesan error untuk PIN salah dan terkunci sementara.
- **Header:** judul, dua tab (**Antrean Pesanan** | **Stok Menu**), toggle **🔔 Suara** (default mati, harus diaktifkan oleh pengguna karena kebijakan autoplay browser), tombol Keluar.
- **Antrean Pesanan:** 3 kolom Kanban, **Waiting | Preparing | Ready**, dengan jumlah tiket di tiap judul kolom. Urutan tiket **FIFO** berdasarkan `paidAt` (terlama di atas).
- **Kartu tiket:**
  - **MEJA 04** dalam huruf besar, di bawahnya nama panggilan, lalu `KC-4F7A`.
  - Elapsed timer dari `paidAt` (`MM:SS`). Warna: < 5 menit normal, 5–10 menit Amber, > 10 menit Danger (konstanta di `constants.ts`).
  - Daftar item: `2× Spicy Miso Ramen`, modifier di baris bawah (teks kecil).
  - **Catatan pelanggan:** blok bergaris menonjol (latar kuning lembut dan ikon 📝). Tidak boleh dipotong.
  - Tombol aksi utama per kolom: **Mulai Masak** / **Tandai Siap** / **Sudah Diantar**. Tombol sekunder kecil "↩ Kembalikan" di kolom Preparing dan Ready.
  - Opsional: badge "Meja 04 • 2 pesanan aktif" (dihitung di klien dari data yang ada).
- **Order baru:** tiket yang baru muncul diberi sorotan "BARU" selama ±10 detik. Jika suara aktif, bunyikan nada singkat sekali per batch tiket baru. Judul tab browser menampilkan `(n) Koku Kitchen` untuk jumlah tiket Waiting.
- **Tab Stok Menu:** daftar per kategori, setiap baris punya nama, harga, dan toggle **Available / Sold Out**. Perubahan bersifat optimistic dan di-rollback jika server gagal (toast error).
- **Empty state:** "Belum ada pesanan. Pesanan yang sudah dibayar akan muncul di sini."
- **Sesi berakhir** (401 saat polling): kembali ke layar PIN.

### 5.5 Repeat Order & Pemulihan Sesi

**localStorage:**

| Key | Isi |
|---|---|
| `koku:cart:<qrToken>` | `{ lines: [...], updatedAt }`, keranjang per meja |
| `koku:customerName` | nama terakhir |
| `koku:orders` | array `{ orderId, qrToken, createdAt }`, maksimal 5 terbaru |

**Aturan:**
1. Order disimpan ke `koku:orders` **saat dibuat** (PENDING), bukan saat PAID. Jika tab tertutup saat membayar, pelanggan bisa kembali lewat banner.
2. Saat halaman menu dibuka, klien memeriksa status tiap order tersimpan (`GET /api/orders/:id`, sekali saat load, lalu ikut polling banner 10 dtk selama ada order aktif). Order berstatus akhir (`COMPLETED`, `EXPIRED`, `FAILED`) dibuang dari daftar.
3. Banner menampilkan: jumlah order `RECEIVED/COOKING/READY` → "n Pesanan Sedang Diproses • Lihat Status". Jika ada `AWAITING_PAYMENT` → "Menunggu Pembayaran • Bayar Sekarang". Satu order → langsung ke halamannya. Beberapa → ke order terbaru.
4. "Pesan Lagi" membuka `/menu?t=` dengan keranjang kosong (karena sudah dikosongkan saat PAID).

---

## 6. Arsitektur Data

### 6.1 Entity Relationship

```text
tables (1) ──< (N) orders
categories (1) ──< (N) menu_items
orders (1) ──< (N) order_items >── (N) menu_items (1)
orders (1) ──< (N) payment_events
```

### 6.2 Skema (`src/db/schema.ts`)

Menggunakan Drizzle ORM dialek SQLite (D1). Sintaks index memakai bentuk array (drizzle-orm terbaru). Sesuaikan jika versi berbeda.

```ts
import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

// ───────── Tipe domain ─────────
export interface ModifierOption {
  id: string;
  label: string;
  extraPrice: number; // integer Rupiah
}
export interface ModifierGroup {
  id: string;
  name: string;
  required: boolean;      // pilihan tunggal (radio)
  options: ModifierOption[];
}
export interface ModifierSnapshot {
  groupId: string;
  groupName: string;
  optionId: string;
  optionLabel: string;
  extraPrice: number;
}

export type PaymentMethod = 'QRIS' | 'GOPAY' | 'SHOPEEPAY';
export type PaymentStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED';
export type KitchenStatus = 'WAITING' | 'PREPARING' | 'READY' | 'SERVED';
export type PaymentProviderName = 'MOCK' | 'MIDTRANS';

// ───────── Tabel ─────────
export const tables = sqliteTable('tables', {
  id: text('id').primaryKey(),                       // 'tbl-04'
  tableNumber: text('table_number').notNull().unique(), // '04'
  qrToken: text('qr_token').notNull().unique(),      // '04-q3w5k8m2'
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
});

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const menuItems = sqliteTable('menu_items', {
  id: text('id').primaryKey(),
  categoryId: text('category_id').notNull()
    .references(() => categories.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),                 // Rupiah penuh, mis. 38000
  imageUrl: text('image_url'),                       // NULLABLE: kosong → placeholder
  tags: text('tags', { mode: 'json' }).$type<string[]>().notNull().default([]),
  modifiers: text('modifiers', { mode: 'json' }).$type<ModifierGroup[] | null>(),
  sortOrder: integer('sort_order').notNull().default(0),
  isAvailable: integer('is_available', { mode: 'boolean' }).notNull().default(true),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (t) => [
  index('idx_menu_category').on(t.categoryId, t.sortOrder),
]);

export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),                       // 'ord_' + nanoid(16)
  orderNumber: text('order_number').notNull().unique(), // 'KC-4F7A'
  tableId: text('table_id').notNull().references(() => tables.id),
  customerName: text('customer_name').notNull(),

  subtotal: integer('subtotal').notNull(),
  taxAmount: integer('tax_amount').notNull(),
  grandTotal: integer('grand_total').notNull(),

  paymentMethod: text('payment_method').$type<PaymentMethod>().notNull(),
  paymentProvider: text('payment_provider').$type<PaymentProviderName>().notNull(),
  paymentStatus: text('payment_status').$type<PaymentStatus>().notNull().default('PENDING'),
  paymentRefId: text('payment_ref_id'),              // id transaksi di gateway
  paymentPayload: text('payment_payload', { mode: 'json' })
    .$type<{ qrString?: string; qrUrl?: string; deeplinkUrl?: string } | null>(),

  kitchenStatus: text('kitchen_status').$type<KitchenStatus | null>(), // NULL sampai PAID

  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  paidAt: integer('paid_at', { mode: 'timestamp_ms' }),
  preparingAt: integer('preparing_at', { mode: 'timestamp_ms' }),
  readyAt: integer('ready_at', { mode: 'timestamp_ms' }),
  servedAt: integer('served_at', { mode: 'timestamp_ms' }),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
}, (t) => [
  index('idx_orders_kitchen').on(t.paymentStatus, t.kitchenStatus, t.paidAt),
  index('idx_orders_expiry').on(t.paymentStatus, t.expiresAt),
  index('idx_orders_table').on(t.tableId, t.paymentStatus),
]);

export const orderItems = sqliteTable('order_items', {
  id: text('id').primaryKey(),
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  menuItemId: text('menu_item_id').notNull().references(() => menuItems.id),
  menuNameSnapshot: text('menu_name_snapshot').notNull(),
  basePriceSnapshot: integer('base_price_snapshot').notNull(),  // harga dasar menu
  unitPriceSnapshot: integer('unit_price_snapshot').notNull(),  // dasar + modifier
  quantity: integer('quantity').notNull(),
  selectedModifiers: text('selected_modifiers', { mode: 'json' })
    .$type<ModifierSnapshot[]>().notNull().default([]),
  notes: text('notes'),
}, (t) => [
  index('idx_order_items_order').on(t.orderId),
]);

// Log audit pembayaran: simulate-pay dan webhook
export const paymentEvents = sqliteTable('payment_events', {
  id: text('id').primaryKey(),
  orderId: text('order_id').references(() => orders.id, { onDelete: 'cascade' }),
  source: text('source').$type<'SIMULATE' | 'WEBHOOK'>().notNull(),
  externalStatus: text('external_status'),           // mis. 'settlement'
  result: text('result').notNull(),                  // 'APPLIED' | 'DUPLICATE' | 'IGNORED_EXPIRED' | 'REJECTED_SIGNATURE' | ...
  rawPayload: text('raw_payload', { mode: 'json' }),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
}, (t) => [
  index('idx_payment_events_order').on(t.orderId),
]);
```

**Catatan implementasi:**
- Semua timestamp diisi dari kode aplikasi (`Date.now()`), bukan default SQL.
- Pembuatan order: `db.batch([insert orders, insert order_items...])` agar atomik.
- Retensi (SEBAIKNYA): Cron harian menghapus order lebih dari 7 hari (cascade ke `order_items` dan `payment_events`) agar data nama pelanggan tidak tersimpan lama.

### 6.3 Seed Data

Dihasilkan oleh `scripts/seed.ts` menjadi `seed.sql` (`npm run db:seed:local` dan `db:seed:remote`). Seed harus **idempotent** (aman dijalankan ulang).

**Meja:** `tbl-01` … `tbl-06`, nomor `01`–`06`, semua aktif. Token berbentuk `<nomor>-<8 karakter acak a-z0-9>`. Meja 04 memakai token tetap `04-q3w5k8m2` agar demo dan dokumentasi stabil. Server mencari meja dengan `tableNumber='04'` untuk tombol demo.

**Kategori:** Donburi (1), Ramen (2), Sides (3), Drinks (4).

**Menu (16 item).** Tanda `*` = grup modifier wajib. Format opsi: `id (+harga)`.

| ID | Kategori | Nama | Harga | Tag | Modifier | Tersedia |
|---|---|---|---|---|---|---|
| `menu-chicken-katsu-don` | Donburi | Chicken Katsu Don | 38.000 | Best Seller, No Pork | `spice*` Level Pedas: `original` Original (0), `togarashi` Togarashi Spicy (+2.000) | ✅ |
| `menu-beef-yakiniku-don` | Donburi | Beef Yakiniku Don | 45.000 | — | `addon` Tambahan: `onsen` Telur Onsen (+5.000) | ✅ |
| `menu-teriyaki-chicken-don` | Donburi | Teriyaki Chicken Don | 36.000 | No Pork | `spice*` Level Pedas: `original` (0), `togarashi` (+2.000) | ✅ |
| `menu-salmon-mentai-don` | Donburi | Salmon Mentai Don | 52.000 | New | — | ❌ (demo sold-out) |
| `menu-shoyu-ramen` | Ramen | Shoyu Ramen | 42.000 | No Pork | `addon` Topping: `ajitama` Ajitama (+6.000) | ✅ |
| `menu-spicy-miso-ramen` | Ramen | Spicy Miso Ramen | 46.000 | Spicy | `spice*` Level Pedas: `mild` Mild (0), `medium` Medium (0), `hot` Hot (+2.000) | ✅ |
| `menu-tonkotsu-ramen` | Ramen | Tonkotsu Ramen | 48.000 | Best Seller | `addon` Topping: `ajitama` Ajitama (+6.000) | ✅ |
| `menu-veggie-ramen` | Ramen | Veggie Ramen | 38.000 | Vegetarian | — | ✅ |
| `menu-gyoza` | Sides | Gyoza (5 pcs) | 22.000 | — | — | ✅ |
| `menu-takoyaki` | Sides | Takoyaki (6 pcs) | 24.000 | — | `sauce*` Saus: `original` Original (0), `spicy-mayo` Spicy Mayo (+2.000) | ✅ |
| `menu-edamame` | Sides | Edamame | 15.000 | Vegetarian | — | ✅ |
| `menu-karaage` | Sides | Karaage | 26.000 | No Pork | — | ✅ |
| `menu-iced-matcha-latte` | Drinks | Iced Matcha Latte | 28.000 | Best Seller | `sugar*` Level Manis: `normal` Normal (0), `less` Less Sugar (0) | ✅ |
| `menu-hojicha-latte` | Drinks | Hojicha Latte | 26.000 | — | `temp*` Suhu: `hot` Panas (0), `iced` Dingin (0) | ✅ |
| `menu-ocha` | Drinks | Ocha | 12.000 | Vegetarian | `temp*` Suhu: `hot` Panas (0), `iced` Dingin (0) | ✅ |
| `menu-ramune` | Drinks | Ramune | 18.000 | — | `flavor*` Rasa: `original` Original (0), `strawberry` Strawberry (0), `melon` Melon (0) | ❌ (demo sold-out) |

- Deskripsi: 1–2 kalimat Bahasa Indonesia per item (maksimal ±90 karakter), ditulis saat seed. Tag "No Pork" tidak boleh diganti klaim "Halal" karena sertifikasi tidak dimiliki.
- `imageUrl` seed = `/images/menu/<slug>.webp` bila file ada. Jika belum ada, diisi `NULL`.

### 6.4 Panduan Gambar (dikerjakan belakangan, tidak menghambat coding)
- **Spesifikasi:** persegi 1:1, 400×400 px, WebP, di bawah 60 KB, penamaan `<slug>.webp` (mis. `chicken-katsu-don.webp`).
- **Prompt AI seragam:** *"top-down food photo of [menu name], on a dark wooden table, ceramic Japanese bowl, soft natural window light, minimal styling, Japanese cafe, shallow depth of field, no text, no hands"*.
- Sumber alternatif: Unsplash/Pexels (gaya sulit seragam).
- Ganti placeholder dengan cukup menaruh file dan mengisi `imageUrl`.

---

## 7. Spesifikasi API

### 7.1 Konvensi
- Base path `/api`. Format JSON (`Content-Type: application/json`). Same-origin, tanpa CORS.
- Waktu dalam ISO 8601 UTC pada JSON (`"2026-12-09T08:15:00.000Z"`). Tampilan di klien dikonversi ke `Asia/Jakarta`.
- Semua respons GET order, kitchen, dan menu menyertakan `serverTime`.
- Header `Cache-Control: no-store` untuk semua endpoint dinamis.
- Semua body request divalidasi dengan Zod di server.
- **Format error standar:**

```json
{ "error": { "code": "ITEM_UNAVAILABLE", "message": "Beberapa menu sedang habis.", "details": { "unavailableItemIds": ["menu-ramune"] } } }
```

### 7.2 Kode Error

| HTTP | `code` | Arti |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body atau query gagal validasi (`details` berisi daftar field) |
| 401 | `UNAUTHORIZED` | Sesi staf tidak ada atau kedaluwarsa |
| 401 | `INVALID_PIN` | PIN salah |
| 401 | `INVALID_SIGNATURE` | Signature webhook salah |
| 404 | `TABLE_INVALID` | Token kosong, tidak dikenal, atau meja nonaktif (satu kode untuk semua kasus) |
| 404 | `ORDER_NOT_FOUND` | Order tidak ada |
| 404 | `NOT_FOUND` | Route tidak ada (termasuk `simulate-pay` saat bukan demo) |
| 409 | `ITEM_UNAVAILABLE` | `details.unavailableItemIds` |
| 409 | `ORDER_EXPIRED` | Order sudah kedaluwarsa |
| 409 | `ORDER_NOT_PENDING` | Order sudah tidak PENDING (FAILED) |
| 409 | `STATUS_CONFLICT` | `from` tidak cocok dengan status saat ini (`details.currentStatus`) |
| 413 | `PAYLOAD_TOO_LARGE` | Body webhook melebihi 10 KiB |
| 422 | `ITEM_NOT_FOUND` | `menuItemId` tidak ada |
| 422 | `MODIFIER_INVALID` | Modifier tidak valid atau grup wajib kosong (`details.itemIndex`, `details.reason`) |
| 422 | `INVALID_TRANSITION` | Transisi status dapur tidak diizinkan |
| 429 | `TOO_MANY_PENDING_ORDERS` | Batas order PENDING per meja |
| 429 | `TOO_MANY_ATTEMPTS` | Terlalu banyak percobaan PIN (`Retry-After` header) |
| 500 | `CONFIG_INSECURE` | Konfigurasi tidak aman untuk mode produksi |

### 7.3 Ringkasan Endpoint

| Method | Endpoint | Auth | Keterangan |
|---|---|---|---|
| GET | `/api/config` | publik | Konfigurasi publik klien |
| GET | `/api/menu?t=` | publik | Validasi meja, kategori, dan menu |
| GET | `/api/menu/availability?t=` | publik | Ringan: hanya `id` dan `isAvailable` |
| POST | `/api/orders` | publik | Buat order PENDING |
| GET | `/api/orders/:id` | publik (id tak tertebak) | Detail dan status order |
| POST | `/api/orders/:id/simulate-pay` | publik, **hanya `DEMO_MODE`** | PENDING → PAID |
| POST | `/api/webhooks/payment` | signature gateway | Callback Midtrans (Fase 2) |
| POST | `/api/kitchen/auth/login` | publik | Tukar PIN dengan cookie sesi |
| POST | `/api/kitchen/auth/demo` | publik, **hanya `DEMO_MODE`** | Sesi staf tanpa PIN |
| POST | `/api/kitchen/auth/logout` | staf | Hapus cookie |
| GET | `/api/kitchen/session` | staf | Cek sesi (200/401) |
| GET | `/api/kitchen/orders` | staf | Antrean aktif |
| PATCH | `/api/kitchen/orders/:id/status` | staf | Ubah status dapur |
| GET | `/api/kitchen/menu` | staf | Semua menu dengan status stok |
| PATCH | `/api/kitchen/menu/:id/stock` | staf | Ubah `isAvailable` |
| GET | `/api/health` | publik | `{ "ok": true }` |

Semua `/api/kitchen/*` selain `auth/login` dan `auth/demo` dilindungi middleware `requireStaff`.

### 7.4 Kontrak Detail

#### `GET /api/config` → 200
```json
{
  "demoMode": true,
  "paymentProvider": "mock",
  "paymentTtlSeconds": 900,
  "pb1Percent": 10
}
```

#### `GET /api/menu?t=04-q3w5k8m2` → 200
```json
{
  "table": { "id": "tbl-04", "tableNumber": "04", "qrToken": "04-q3w5k8m2" },
  "categories": [
    { "id": "cat-donburi", "name": "Donburi", "slug": "donburi", "sortOrder": 1 }
  ],
  "items": [
    {
      "id": "menu-chicken-katsu-don",
      "categoryId": "cat-donburi",
      "name": "Chicken Katsu Don",
      "description": "Nasi hangat Jepang dengan ayam katsu renyah dan saus katsu.",
      "price": 38000,
      "imageUrl": "/images/menu/chicken-katsu-don.webp",
      "tags": ["Best Seller", "No Pork"],
      "modifiers": [
        {
          "id": "spice", "name": "Level Pedas", "required": true,
          "options": [
            { "id": "original", "label": "Original (Tidak Pedas)", "extraPrice": 0 },
            { "id": "togarashi", "label": "Togarashi Spicy", "extraPrice": 2000 }
          ]
        }
      ],
      "isAvailable": true
    }
  ],
  "serverTime": "2026-12-09T08:14:50.000Z"
}
```
Error: `404 TABLE_INVALID`. Item yang tidak tersedia **tetap dikirim** (`isAvailable:false`).

#### `GET /api/menu/availability?t=…` → 200
```json
{ "items": [ { "id": "menu-ramune", "isAvailable": false } ], "serverTime": "…" }
```

#### `POST /api/orders`

Request:
```json
{
  "qrToken": "04-q3w5k8m2",
  "customerName": "Raka",
  "paymentMethod": "QRIS",
  "items": [
    {
      "menuItemId": "menu-chicken-katsu-don",
      "quantity": 1,
      "selectedModifiers": [ { "groupId": "spice", "optionId": "togarashi" } ],
      "notes": "Tanpa daun bawang"
    }
  ]
}
```

Alur server (urutan wajib):
1. Validasi body (Zod). Cari meja lewat `qrToken` (aktif). Klien **tidak pernah** mengirim `tableId`.
2. Hitung order PENDING yang belum expired untuk meja ini. Jika ≥ `MAX_PENDING_PER_TABLE` → 429.
3. Ambil semua menu terkait. Item hilang → 422 `ITEM_NOT_FOUND`.
4. Periksa ketersediaan → 409 `ITEM_UNAVAILABLE` (kumpulkan semua id).
5. Validasi modifier → 422 `MODIFIER_INVALID`.
6. Hitung harga (4.1), bangun snapshot, buat `id`, `orderNumber`, dan `expiresAt`.
7. Panggil `provider.createPayment(order)` (mock atau Midtrans).
8. `db.batch` insert order dan order_items.
9. Respons 201.

Response 201:
```json
{
  "order": {
    "id": "ord_Vx3k9QmZpL2aT7uB",
    "orderNumber": "KC-4F7A",
    "tableNumber": "04",
    "customerName": "Raka",
    "subtotal": 40000,
    "taxAmount": 4000,
    "grandTotal": 44000,
    "paymentMethod": "QRIS",
    "paymentStatus": "PENDING",
    "displayStatus": "AWAITING_PAYMENT",
    "createdAt": "2026-12-09T08:15:00.000Z",
    "expiresAt": "2026-12-09T08:30:00.000Z"
  },
  "payment": {
    "provider": "MOCK",
    "qrString": "KOKU-MOCK|ord_Vx3k9QmZpL2aT7uB|44000",
    "qrUrl": null,
    "deeplinkUrl": null
  },
  "serverTime": "2026-12-09T08:15:00.000Z"
}
```

#### `GET /api/orders/:id` → 200
```json
{
  "order": {
    "id": "ord_Vx3k9QmZpL2aT7uB",
    "orderNumber": "KC-4F7A",
    "customerName": "Raka",
    "subtotal": 40000, "taxAmount": 4000, "grandTotal": 44000,
    "paymentMethod": "QRIS",
    "paymentStatus": "PAID",
    "kitchenStatus": "PREPARING",
    "displayStatus": "COOKING",
    "createdAt": "…", "expiresAt": "…",
    "paidAt": "…", "preparingAt": "…", "readyAt": null, "servedAt": null
  },
  "table": { "tableNumber": "04", "qrToken": "04-q3w5k8m2" },
  "items": [
    {
      "name": "Chicken Katsu Don",
      "quantity": 1,
      "basePrice": 38000,
      "unitPrice": 40000,
      "lineTotal": 40000,
      "modifiers": [ { "groupName": "Level Pedas", "optionLabel": "Togarashi Spicy", "extraPrice": 2000 } ],
      "notes": "Tanpa daun bawang"
    }
  ],
  "payment": null,
  "serverTime": "…"
}
```
- `payment` hanya terisi saat `paymentStatus='PENDING'` (agar Payment Screen bisa dipulihkan setelah refresh), sama bentuknya dengan respons POST.
- Menjalankan lazy expiry (4.6) sebelum membaca.
- Error: `404 ORDER_NOT_FOUND`.

#### `POST /api/orders/:id/simulate-pay`
- Rute **tidak didaftarkan** jika `DEMO_MODE !== "true"` (hasilnya `404 NOT_FOUND`).
- Tanpa body. Memanggil `markOrderPaid(id, 'SIMULATE')`.
- 200: objek `order` (sama seperti di atas). Idempotent: jika sudah PAID tetap 200.
- Error: `404 ORDER_NOT_FOUND`, `409 ORDER_EXPIRED`, `409 ORDER_NOT_PENDING`.

#### `POST /api/webhooks/payment` (Fase 2, Midtrans)
- Hanya didaftarkan jika `PAYMENT_PROVIDER="midtrans"`; selain itu → `404 NOT_FOUND`.
- Body maksimal 10 KiB. Body yang lebih besar ditolak sebelum diproses → `413 PAYLOAD_TOO_LARGE`.
- Verifikasi signature: `SHA512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)` harus sama dengan `signature_key`. Jika tidak → `401 INVALID_SIGNATURE` dan dicatat sebagai `REJECTED_SIGNATURE` dengan `order_id` dan `status_code` yang dibatasi panjangnya serta waktu penerimaan server, tanpa payload penuh atau relasi ke order.
- Cocokkan `order_id` (= `orders.id`) dan pastikan `gross_amount` sama dengan `grandTotal`. Jika beda, tolak dan catat.
- Mapping `transaction_status`:

| Midtrans | Aksi |
|---|---|
| `settlement`, atau `capture` dengan `fraud_status=accept` | `markOrderPaid(id, 'WEBHOOK')` |
| `expire` | PENDING → EXPIRED |
| `deny`, `cancel`, `failure` | PENDING → FAILED |
| `pending` | abaikan |

- Selalu balas `200 { "ok": true }` untuk notifikasi dengan signature valid (termasuk duplikat atau diabaikan), agar gateway tidak mengirim ulang tanpa henti.
- Notifikasi yang diproses dicatat di `payment_events`. Event tanpa relasi ke order ikut dibersihkan oleh cron retensi setelah 7 hari.

#### Kitchen Auth
- `POST /api/kitchen/auth/login` body `{ "pin": "1234" }`.
  - Sukses: `204` dan `Set-Cookie: kc_staff=<payload>.<hmac>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200` (12 jam).
  - Perbandingan PIN dengan **constant-time compare**.
  - Pembatasan: maksimal 5 percobaan gagal per IP per menit, lalu `429 TOO_MANY_ATTEMPTS`. Implementasi sederhana: tabel kecil atau Cloudflare Rate Limiting rule.
- `POST /api/kitchen/auth/demo`: hanya `DEMO_MODE="true"`. Menerbitkan cookie bertanda `demo: true` tanpa PIN.
- Cookie: `payload = base64url({ role:'staff', exp, demo })`, `hmac = HMAC-SHA256(payload, SESSION_SECRET)` (Web Crypto API). `demo` bernilai `true` untuk sesi yang dibuat saat mode demo aktif. `requireStaff` memverifikasi tanda tangan dan `exp`, menolak cookie lama tanpa penanda, dan menolak cookie bertanda demo jika `DEMO_MODE !== "true"`.
- `POST /api/kitchen/auth/logout`: `204` dan cookie dihapus.
- `GET /api/kitchen/session`: `200 { "authenticated": true }` atau `401`.
- Karena cookie `SameSite=Strict` dan same-origin, tidak diperlukan CSRF token tambahan untuk MVP.

#### `GET /api/kitchen/orders` → 200
Hanya `paymentStatus='PAID'` dan `kitchenStatus != 'SERVED'`, urut `paidAt` ascending.
```json
{
  "orders": [
    {
      "id": "ord_Vx3k9QmZpL2aT7uB",
      "orderNumber": "KC-4F7A",
      "tableNumber": "04",
      "customerName": "Raka",
      "kitchenStatus": "WAITING",
      "paidAt": "2026-12-09T08:16:10.000Z",
      "preparingAt": null,
      "readyAt": null,
      "itemCount": 2,
      "items": [
        {
          "name": "Chicken Katsu Don",
          "quantity": 1,
          "modifiers": ["Togarashi Spicy"],
          "notes": "Tanpa daun bawang"
        }
      ]
    }
  ],
  "serverTime": "…"
}
```

#### `PATCH /api/kitchen/orders/:id/status`
Request: `{ "from": "WAITING", "to": "PREPARING" }`
- 200: `{ "id": "…", "kitchenStatus": "PREPARING", "preparingAt": "…" }`
- Transisi tidak valid (4.4) → `422 INVALID_TRANSITION`. `from` tidak cocok → `409 STATUS_CONFLICT` dengan `details.currentStatus`. Order tidak PAID → `409 ORDER_NOT_PENDING`.
- Klien yang menerima 409 harus langsung me-refetch antrean.

#### `GET /api/kitchen/menu` → 200
`{ "categories": [...], "items": [ { "id", "categoryId", "name", "price", "isAvailable" } ] }`

#### `PATCH /api/kitchen/menu/:id/stock`
Request: `{ "isAvailable": false }`. 200: `{ "id": "menu-ramune", "isAvailable": false }`. Memperbarui `updatedAt`.

---

## 8. Sinkronisasi Real-Time (Polling)

### 8.1 Tabel Polling

| Konteks | Endpoint | Interval | Berhenti saat |
|---|---|---|---|
| Payment Screen | `GET /api/orders/:id` | 2,5 dtk | PAID (lalu redirect), EXPIRED, FAILED |
| Order Tracker | `GET /api/orders/:id` | 4 dtk | `COMPLETED`, EXPIRED, FAILED |
| Kitchen Dashboard (antrean) | `GET /api/kitchen/orders` | 4 dtk | logout atau 401 |
| Kitchen (tab Stok) | `GET /api/kitchen/menu` | 15 dtk dan saat tab dibuka | tab ditutup |
| Customer Menu | `GET /api/menu/availability` | 15 dtk | saat tab tersembunyi |
| Banner pesanan aktif | `GET /api/orders/:id` per order aktif | 10 dtk | tidak ada order aktif |

### 8.2 Aturan Polling (semua konteks)
1. **Pause saat `document.hidden`** dan **refetch segera** saat tab kembali terlihat.
2. **Backoff saat error:** interval dikali 2 (maksimum 15 dtk) setiap kegagalan beruntun. Kembali normal saat sukses. Tampilkan banner "Koneksi terputus, mencoba lagi…" setelah 2 kegagalan beruntun.
3. Hentikan pada status akhir (tabel di atas). Lewati permintaan baru jika permintaan sebelumnya belum selesai (TanStack Query otomatis).
4. Menu ketersediaan juga di-refetch saat Cart Drawer dibuka dan sebelum submit. Jika ada item di keranjang yang `isAvailable:false`, tandai barisnya (seperti penanganan 409). Respons 409 saat checkout tetap menjadi penentu akhir.
5. Aksi mutasi di dapur memakai update optimistic dan selalu diikuti refetch.

### 8.3 Jam Server
- Setiap respons menyertakan `serverTime`. Klien menghitung `offset = serverTime - Date.now()` (disimpan di `serverClock.ts`, diperbarui tiap respons).
- Countdown pembayaran = `expiresAt - (Date.now() + offset)`.
- Elapsed timer dapur = `(Date.now() + offset) - paidAt`.
- Dengan begitu timer tidak melenceng meskipun jam HP salah.

---

## 9. Keamanan & Anti-Penyalahgunaan

| Risiko | Kontrol |
|---|---|
| Manipulasi harga dari klien | Server menghitung ulang semua angka (4.1). Klien tidak mengirim harga atau `tableId`. |
| Akses dapur tanpa izin | PIN diverifikasi server, cookie HMAC HttpOnly, semua `/api/kitchen/*` lewat `requireStaff`. |
| Brute-force PIN | Batas 5 percobaan gagal/menit/IP, constant-time compare. |
| Demo endpoint bocor ke produksi | `simulate-pay` dan `auth/demo` tidak terdaftar jika `DEMO_MODE≠true`. PIN `1234` ditolak jika `DEMO_MODE=false`. |
| Webhook palsu | Verifikasi signature SHA-512 dan pencocokan `gross_amount`. |
| Double-pay atau race | `markOrderPaid` memakai UPDATE bersyarat (4.7). |
| Spam order | `MAX_PENDING_PER_TABLE`, batas jumlah baris dan kuantitas, validasi Zod. |
| Enumerasi order | `id` acak `nanoid(16)`. Tidak ada endpoint daftar order publik. |
| Enumerasi meja | `TABLE_INVALID` seragam untuk semua kasus gagal. |
| XSS | React meng-escape secara default. Nama dan catatan tidak pernah dirender sebagai HTML. |
| Data pribadi | Hanya nama panggilan. Retensi 7 hari (SEBAIKNYA). Tidak ada nomor telepon atau email. |
| Secret bocor | Secret hanya lewat `wrangler secret`/`.dev.vars`, tidak di repo. |

**Header keamanan dasar** (SEBAIKNYA): `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: DENY`.

---

## 10. Pembayaran

### 10.1 Abstraksi Provider

```ts
interface PaymentProvider {
  name: 'MOCK' | 'MIDTRANS';
  createPayment(order: {
    id: string; grandTotal: number; method: PaymentMethod; expiresAt: Date;
  }): Promise<{
    refId: string | null;
    payload: { qrString?: string; qrUrl?: string; deeplinkUrl?: string };
  }>;
}
```

Dipilih lewat `env.PAYMENT_PROVIDER`. Seluruh logika status (4.4–4.7) berada **di luar provider**, sehingga mengganti mock ke Midtrans tidak mengubah alur aplikasi.

### 10.2 Fase 1: Mock Provider (WAJIB, selesaikan dulu)
- `createPayment` mengembalikan `qrString = "KOKU-MOCK|<orderId>|<grandTotal>"`, `refId = null`.
- Pembayaran hanya terjadi lewat tombol demo (`simulate-pay`).
- Seluruh acceptance criteria di Bagian 13 harus lulus dengan mock sebelum Fase 2 dimulai.

### 10.3 Fase 2: Midtrans Core API Sandbox (SEBAIKNYA)
- Akun Sandbox Midtrans, ambil Server Key sandbox → `wrangler secret put MIDTRANS_SERVER_KEY`.
- Gunakan **Core API** (bukan Snap) agar Payment Screen buatan sendiri tetap dipakai.
- Panggil `POST https://api.sandbox.midtrans.com/v2/charge` dengan `fetch`, header `Authorization: Basic base64(ServerKey + ":")`.
- Isi `transaction_details.order_id = orders.id`, `gross_amount = grandTotal`. Set kedaluwarsa transaksi gateway **15 menit** agar sama dengan `expiresAt`.
- Mapping metode: `QRIS` → `payment_type: "qris"`, `GOPAY` → `"gopay"`, `SHOPEEPAY` → `"shopeepay"`. Ambil QR atau deeplink dari `actions[]` pada respons dan simpan di `paymentPayload`.
- **Detail field Midtrans (terutama GoPay/ShopeePay) dapat berubah. Rujuk dokumentasi resmi Midtrans saat mengimplementasikan**, jangan menebak dari PRD ini.
- Pengujian: pakai **Midtrans Payment Simulator** (sandbox) untuk menyelesaikan pembayaran. Atur *Payment Notification URL* di dashboard Midtrans ke `https://<domain-worker>/api/webhooks/payment` (butuh Worker yang sudah ter-deploy, atau tunnel saat dev lokal).
- Tombol demo tetap berfungsi pada mode `midtrans` selama `DEMO_MODE=true` (berguna jika simulator sandbox lambat).

---

## 11. Edge Cases (Matriks)

| # | Situasi | Perilaku yang diharapkan |
|---|---|---|
| E1 | `t` kosong, tidak dikenal, atau meja nonaktif | Empty state ramah (5.4A) + tombol demo jika `demoMode`. API `404 TABLE_INVALID`. |
| E2 | Dapur mematikan stok saat item ada di keranjang | Refetch ketersediaan menandai baris. Jika tetap checkout → 409 `ITEM_UNAVAILABLE`, baris ditandai, Bayar dinonaktifkan sampai dihapus. |
| E3 | Timer pembayaran habis | Tampilan Kedaluwarsa + [Buat Ulang Pesanan]. Server memastikan status EXPIRED (lazy expiry). Keranjang tetap utuh. |
| E4 | Pelanggan menutup tab saat PENDING | Order sudah ada di `koku:orders`. Banner "Menunggu Pembayaran • Bayar Sekarang" memulihkan Payment Screen (`payment` dikembalikan oleh GET order). |
| E5 | Refresh di Payment Screen atau Tracker | State dipulihkan dari `GET /api/orders/:id`. |
| E6 | `simulate-pay` ditekan dua kali, atau webhook dan simulate bersamaan | Hanya satu transisi. Panggilan kedua sukses idempotent. |
| E7 | `simulate-pay` pada order expired | 409 `ORDER_EXPIRED`. UI menampilkan tampilan Kedaluwarsa. |
| E8 | Webhook settlement untuk order EXPIRED | Status tidak berubah, dicatat `IGNORED_EXPIRED` (L3). |
| E9 | Dua tablet dapur menekan transisi yang sama | Yang kedua mendapat 409 `STATUS_CONFLICT`. UI refetch dan menampilkan toast "Tiket sudah diperbarui". |
| E10 | Staf salah tekan "Tandai Siap" | Tombol "↩ Kembalikan" (READY → PREPARING). |
| E11 | Pelanggan membuka `/order/:id` yang tidak ada | Halaman "Pesanan tidak ditemukan" + tautan ke `/`. |
| E12 | Pelanggan membuka `/order/:id/pay` untuk order sudah PAID | Redirect ke `/order/:id`. |
| E13 | Dua order dari meja yang sama | Dua tiket terpisah di dapur (nama panggilan membedakan). Opsional badge "n pesanan aktif". |
| E14 | Jaringan putus saat polling | Backoff, banner "Koneksi terputus", pulih otomatis. Data terakhir tetap ditampilkan. |
| E15 | Jam HP pelanggan salah | Tidak berpengaruh (koreksi `serverTime`). |
| E16 | Sesi dapur berakhir | Polling mendapat 401 → layar PIN. |
| E17 | `imageUrl` kosong atau 404 | Placeholder inisial, tanpa layout shift. |
| E18 | Stok habis setelah bayar | Known limitation L1, ditangani manual oleh staf. |
| E19 | Tabrakan `orderNumber` | Dibuat ulang otomatis hingga 5 kali. Jika tetap gagal → 500 dengan pesan umum. |
| E20 | Meja mencapai batas order PENDING | 429 `TOO_MANY_PENDING_ORDERS`. UI: "Terlalu banyak pesanan menunggu pembayaran di meja ini. Selesaikan atau tunggu hingga kedaluwarsa." |

---

## 12. Persyaratan Non-Fungsional (NFR)

| Kategori | Target |
|---|---|
| Performa | LCP < 2,5 dtk di 4G pada Android kelas menengah (Lighthouse mobile). JS awal ≤ 200 KB gzip. Gambar `loading="lazy"` dengan dimensi tetap. |
| Respons API | p95 < 500 ms untuk endpoint utama pada skala demo. |
| Aksesibilitas | Kontras WCAG AA. Tap target ≥ 44 px. Elemen interaktif punya label. Fokus terlihat. Bottom sheet dan drawer dapat ditutup dengan tombol dan gestur. |
| Browser | Pelanggan: Chrome/Safari iOS 15+/Samsung Internet (2 versi terakhir). Dapur: Chrome tablet/desktop. |
| Layout | Pelanggan: mobile-first, lebar 360–430 px (di desktop konten dipusatkan, maks 480 px). Dapur: ≥ 1024 px landscape. |
| Lokalisasi | Bahasa Indonesia (`id-ID`). Zona waktu tampilan `Asia/Jakarta`. Mata uang IDR integer. |
| Keandalan | Tidak ada state kritikal di memori Worker. Semua di D1. |
| Observabilitas | Log error terstruktur (`console.error` dengan konteks `orderId`). Aktifkan Workers Logs. `GET /api/health`. |
| Ketahanan UI | Setiap layar memiliki state loading, error, dan empty yang eksplisit. |

---

## 13. Pengujian & Kriteria Penerimaan

### 13.1 Unit Test Wajib (`pricing.ts`, `status.ts`)
| Kasus | Harapan |
|---|---|
| Katsu Don + Togarashi, qty 1 | unit 40.000, subtotal 40.000, PB1 4.000, total 44.000 |
| Edamame 15.000 × 3 | subtotal 45.000, PB1 4.500, total 49.500 |
| Subtotal 12.345 (uji pembulatan) | PB1 = 1.235 |
| Dua baris item sama dengan modifier berbeda | dihitung terpisah |
| Modifier wajib kosong | `MODIFIER_INVALID` |
| `optionId` tidak ada di grup | `MODIFIER_INVALID` |
| Grup duplikat dalam satu item | `MODIFIER_INVALID` |
| Transisi dapur valid dan tidak valid (semua kombinasi) | sesuai tabel 4.4 |
| Mapping `displayStatus` (semua baris tabel 4.5) | sesuai |

### 13.2 Tes Integrasi API (Vitest + D1 lokal)
- Buat order → PENDING, `kitchenStatus=NULL`, tidak muncul di `GET /api/kitchen/orders`.
- `simulate-pay` → PAID, `kitchenStatus=WAITING`, muncul di antrean.
- `simulate-pay` dua kali → keduanya 200, `paidAt` tidak berubah.
- Order lewat `expiresAt` → GET mengembalikan EXPIRED. `simulate-pay` → 409.
- Item `isAvailable=false` → 409 dengan `unavailableItemIds` lengkap.
- `/api/kitchen/*` tanpa cookie → 401. PIN salah → 401. Cookie dengan tanda tangan salah → 401.
- `DEMO_MODE=false` → `simulate-pay` dan `auth/demo` mengembalikan 404.
- `PATCH status` dengan `from` salah → 409. Transisi tidak valid → 422.
- Webhook dengan signature salah → 401. Duplikat settlement → 200 dan satu efek (Fase 2).
- Klien mengirim harga atau `tableId` palsu → diabaikan (tidak ada efek).

### 13.3 Acceptance Criteria (MVP)

**Pelanggan: menu & keranjang**
- [ ] **AC-01** Membuka `/menu?t=04-q3w5k8m2` menampilkan branding Koku Caffe dan badge **Meja 04**.
- [ ] **AC-02** Token tidak valid/kosong/meja nonaktif menampilkan empty state yang benar dan tombol demo hanya saat `demoMode`.
- [ ] **AC-03** Tab kategori sticky bekerja dengan scroll-spy dan smooth-scroll.
- [ ] **AC-04** Item tanpa modifier masuk keranjang saat `+` ditekan. Item dengan modifier membuka Bottom Sheet dan tombol Tambah baru aktif setelah semua grup wajib terisi.
- [ ] **AC-05** Item `isAvailable:false` tampil pudar, berlabel "Habis", dan tidak bisa ditambahkan.
- [ ] **AC-06** Item sama dengan modifier berbeda menjadi baris terpisah. Modifier sama menaikkan kuantitas.
- [ ] **AC-07** Catatan per baris bisa diisi (maks 100 karakter) dan terlihat di tiket dapur.
- [ ] **AC-08** Rincian keranjang menampilkan Subtotal, PB1 10%, dan Total yang **sama persis** dengan hasil server.
- [ ] **AC-09** Keranjang dan nama panggilan bertahan setelah refresh halaman.

**Pembayaran**
- [ ] **AC-10** Tombol Bayar menonaktifkan diri saat proses (tidak ada order ganda dari double-tap).
- [ ] **AC-11** Payment Screen menampilkan nominal, metode (terkunci), QR, dan countdown 15 menit yang akurat walau jam HP digeser.
- [ ] **AC-12** Panel Demo dan tombol simulasi hanya muncul saat `demoMode=true`.
- [ ] **AC-13** Menekan [Simulasikan Pembayaran Berhasil] mengubah order menjadi PAID dan otomatis berpindah ke Order Tracker.
- [ ] **AC-14** Timer habis → tampilan Kedaluwarsa + [Buat Ulang Pesanan] yang kembali ke menu dengan keranjang utuh. Status server = EXPIRED.
- [ ] **AC-15** Refresh atau menutup tab saat PENDING lalu kembali lewat banner memulihkan Payment Screen dengan sisa waktu yang benar.
- [ ] **AC-16** Dapur mematikan stok saat item ada di keranjang → checkout menampilkan peringatan 409, baris ditandai, dan Bayar nonaktif hingga dihapus.

**Dapur**
- [ ] **AC-17** Order PENDING **tidak pernah** muncul di `/kitchen`.
- [ ] **AC-18** Order yang baru PAID muncul di kolom **Waiting** dalam ≤ 4 detik, dengan sorotan "BARU". Jika suara aktif, terdengar nada.
- [ ] **AC-19** Tiket menampilkan Meja (besar), nama panggilan, nomor order, elapsed timer (warna berubah di 5 dan 10 menit), item beserta modifier, dan catatan yang menonjol.
- [ ] **AC-20** Tombol Mulai Masak → Tandai Siap → Sudah Diantar memindahkan tiket antar kolom. "Sudah Diantar" menghilangkan tiket dari papan.
- [ ] **AC-21** Perubahan status di dapur tercermin di Order Tracker pelanggan dalam ≤ 4 detik **tanpa refresh manual**.
- [ ] **AC-22** Toggle Sold Out di tab Stok tampil di menu pelanggan dalam ≤ 15 detik (atau saat keranjang dibuka).
- [ ] **AC-23** Tiket dari dua HP di meja yang sama tampil sebagai dua tiket terpisah.

**Keamanan & ketahanan**
- [ ] **AC-24** `/kitchen` meminta PIN. Memanggil `/api/kitchen/*` dengan `curl` tanpa cookie mengembalikan 401.
- [ ] **AC-25** Dengan `DEMO_MODE=false`: `simulate-pay` dan `auth/demo` → 404, dan PIN `1234` ditolak.
- [ ] **AC-26** Memanggil `simulate-pay` berulang tidak membuat efek ganda.
- [ ] **AC-27** Mengubah harga atau `tableId` pada request `POST /api/orders` tidak berpengaruh pada hasil.
- [ ] **AC-28** Polling berhenti pada status akhir dan jeda saat tab tersembunyi (diverifikasi di tab Network).
- [ ] **AC-29** Koneksi diputus lalu disambung kembali: banner muncul lalu hilang dan data pulih tanpa reload.

**Pengalaman & kualitas**
- [ ] **AC-30** Pengujian waktu: 5 orang yang belum pernah memakai aplikasi, dengan skenario "pesan 1 item tanpa modifier dan 1 item dengan modifier lalu sampai Payment Screen tampil", dimulai dari saat `/menu` selesai dimuat. **Median ≤ 60 detik** dan tidak ada yang lebih dari 90 detik.
- [ ] **AC-31** Lighthouse mobile: Performance ≥ 85, Accessibility ≥ 90 pada `/menu`.
- [ ] **AC-32** Semua unit test dan tes integrasi (13.1 dan 13.2) lulus.

### 13.4 Skrip Demo Split-Screen (untuk portofolio)
1. Layar kiri: HP/emulator `/menu?t=04-q3w5k8m2`. Layar kanan: `/kitchen` (login Demo Staff).
2. Pesan 2 item (satu dengan modifier dan catatan) → bayar via tombol demo.
3. Tiket muncul di dapur → Mulai Masak → Tandai Siap → Sudah Diantar.
4. Tracker pelanggan ikut berpindah tahap tanpa refresh.
5. Matikan stok satu menu di dapur → menu pelanggan menjadi "Habis".

---

## 14. Roadmap Implementasi (Milestone)

Kerjakan **berurutan**. Setiap milestone punya Definition of Done (DoD) yang bisa dicek.

| M | Isi | DoD |
|---|---|---|
| **M0** | Setup proyek: template Cloudflare React + Vite, Hono, Tailwind, Drizzle, D1 lokal, struktur folder, `wrangler.jsonc`, `.dev.vars`, deploy "hello" ke Cloudflare | `GET /api/health` hidup di URL `workers.dev` dan halaman React tampil |
| **M1** | Skema Drizzle + migrasi + seed (idempotent) | `wrangler d1 execute` menampilkan 6 meja, 4 kategori, 16 menu |
| **M2** | `GET /api/config`, `/api/menu`, `/api/menu/availability` + Customer Menu UI (kartu, tab sticky, placeholder gambar, empty state token, skeleton) | AC-01 sampai AC-03, AC-05 |
| **M3** | Zustand keranjang + Bottom Sheet + Cart Drawer + `pricing.ts` (dengan unit test) | AC-04, AC-06 sampai AC-09, unit test 13.1 pricing lulus |
| **M4** | `POST /api/orders` lengkap (validasi, batas, batch insert), `GET /api/orders/:id`, lazy expiry, mock provider, Payment Screen, `simulate-pay`, Order Tracker, polling hooks (aturan 8.2) dan `serverClock` | AC-10 sampai AC-15, AC-26 sampai AC-28 |
| **M5** | Auth dapur (PIN, cookie HMAC, demo), `requireStaff`, Kitchen Dashboard (Kanban, tiket, transisi dengan `from`, suara, tab Stok), repeat order dan banner (5.5) | AC-16 sampai AC-24, AC-29 |
| **M6** | Polesan: state loading, error, empty, aksesibilitas, performa, tes integrasi, Cron sweep dan retensi (SEBAIKNYA), README, dokumentasi demo | AC-30 sampai AC-32 |
| **M7** | (OPSIONAL) Midtrans Core API sandbox, webhook, tes signature dan idempotensi | Pembayaran sandbox end-to-end lewat Midtrans Simulator |

**Urutan prioritas jika waktu terbatas:** M0–M5 membentuk MVP yang bisa didemokan. M6 untuk kualitas. M7 untuk nilai tambah portofolio.

---

## 15. Backlog (Di Luar MVP)

- Tombol Batalkan order PENDING oleh pelanggan, dan Void/Refund oleh staf (mengatasi L1 dan L5).
- Ganti metode bayar tanpa membuat order baru (endpoint memperbarui payload, timer tidak di-reset).
- Panel admin CRUD menu, meja, dan pembuatan QR.
- Skrip `generate-qr.ts` untuk cetak QR per meja.
- Multi-select modifier.
- Server-Sent Events atau Durable Objects untuk update instan (menggantikan polling).
- Token QR dinamis atau rotasi token per hari.
- Laporan penjualan harian.
- Pengelompokan tiket per meja di dapur.
- PWA untuk dapur (tetap terbuka, wake-lock layar).
- Review keamanan — ditunda sampai Midtrans diaktifkan: **A** (konfirmasi via Get Transaction Status Midtrans sebelum mengubah status ke `PAID` atau `FAILED`; `PAID` mensyaratkan `status_code=200`), **C** (lazy expiry di jalur `deny`/`cancel`/`failure`), **D** (samakan tenggat Midtrans dengan `expiresAt` lokal), serta dukungan **Signature Secret Key** yang terpisah dari Server Key.
- **Risiko rendah yang diterima:** PATCH dapur lama bisa diterapkan setelah “Kembalikan” jika status kembali cocok dengan `from` pada request lama.

---

## 16. Panduan Menggunakan PRD Ini dengan AI Coding Agent

1. Berikan seluruh PRD sebagai konteks, lalu minta **satu milestone per sesi** ("Kerjakan M0 saja, lalu berhenti").
2. Setelah tiap milestone, jalankan DoD-nya dan minta agent memperbaiki yang gagal sebelum lanjut.
3. Jika agent ragu pada hal yang tidak tertulis, minta agent **bertanya**, bukan menebak. Catat keputusannya kembali ke PRD ini.
4. Jangan izinkan agent mengubah aturan di Bagian 4, kontrak di Bagian 7, atau skema di Bagian 6 tanpa persetujuan. Itu inti sistemnya.
````