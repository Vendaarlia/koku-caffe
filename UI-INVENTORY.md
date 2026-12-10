# UI Inventory — Koku Caffe

Dokumen ini adalah inventaris tampilan (UI) aplikasi Koku Caffe **sesuai kode yang ada sekarang**. Tujuannya sebagai bahan desainer untuk mendesain ulang di Figma.

- Sumber: folder `src/client/` (aplikasi React), `index.html`, `public/`, `scripts/seed.ts` (data contoh), dan pesan error dari `src/worker/` (server) yang tampil ke pengguna.
- Semua path file ditulis relatif dari root repo.
- Tanda **(perlu dicek)** berarti hal itu tidak bisa dipastikan hanya dari membaca kode, dan sebaiknya dicek di browser atau ditanyakan ke developer.

**Istilah singkat**
- **Route / URL**: alamat halaman, misalnya `/menu`.
- **Komponen**: potongan UI yang bisa dipakai ulang, misalnya kartu menu.
- **State**: kondisi tampilan, misalnya sedang memuat, kosong, atau error.
- **Polling**: aplikasi bertanya ulang ke server secara otomatis setiap beberapa detik.
- **Sticky**: elemen yang tetap menempel di atas layar saat halaman di-scroll.
- **Bottom sheet**: panel yang muncul dari bawah layar, menutupi sebagian halaman.
- **Tailwind**: library CSS. Gaya ditulis sebagai nama class, misalnya `rounded-full` (sudut bulat penuh) atau `min-h-11` (tinggi minimal 44 px).
- **Breakpoint**: lebar layar tempat tampilan berubah. Di kode ini: `md` = mulai 768 px, `lg` = mulai 1024 px.

---

## 1. Peta Halaman (screen)

Ada **6 route** (`src/client/App.tsx`). Karena satu route bisa menampilkan beberapa layar berbeda sesuai kondisi, totalnya ada **19 layar**.

| # | Nama layar | URL / route | Pengguna | Tujuan | File sumber |
|---|---|---|---|---|---|
| L1 | Landing | `/` | Pelanggan | Halaman awal: ajakan memindai QR dan tombol demo Meja 04 | `src/client/pages/LandingPage.tsx` |
| L2 | Menu (utama) | `/menu?t=<qrToken>` | Pelanggan | Melihat menu, memilih item, membuka keranjang | `src/client/pages/MenuPage.tsx`, `src/client/components/MenuReady.tsx` |
| L3 | Menu — memuat (skeleton) | `/menu?t=…` saat data belum datang | Pelanggan | Kerangka abu-abu selama menu dimuat | `src/client/components/MenuLoading.tsx` |
| L4 | Menu — kode meja tidak valid | `/menu` tanpa `t`, token salah, atau meja nonaktif (server membalas 404) | Pelanggan | Memberi tahu bahwa QR tidak dikenali | `src/client/pages/MenuPage.tsx` (`InvalidTokenState`) |
| L5 | Menu — gagal dimuat | `/menu?t=…` saat error selain 404 (mis. jaringan) | Pelanggan | Pesan error + tombol Coba Lagi | `src/client/pages/MenuPage.tsx` |
| L6 | Payment Screen (layar bayar) | `/order/:id/pay` | Pelanggan | Menampilkan nominal, QR, hitung mundur, dan panel demo | `src/client/pages/OrderPage.tsx`, `src/client/components/PaymentScreen.tsx` |
| L7 | Order Tracker (status pesanan) | `/order/:id` | Pelanggan | Tahapan pesanan dan struk digital | `src/client/pages/OrderPage.tsx`, `src/client/components/OrderTracker.tsx` |
| L8 | Pembayaran Kedaluwarsa | `/order/:id` atau `/order/:id/pay` saat status `EXPIRED` | Pelanggan | Waktu bayar habis + tombol Buat Ulang Pesanan | `src/client/pages/OrderPage.tsx` |
| L9 | Pembayaran Gagal | `/order/...` saat status `FAILED` | Pelanggan | Pembayaran ditolak + tombol Coba Pesan Lagi | `src/client/pages/OrderPage.tsx` |
| L10 | Pesanan — memuat | `/order/...` sebelum data datang | Pelanggan | Teks "Memuat pesanan…" | `src/client/pages/OrderPage.tsx` |
| L11 | Pesanan — gagal dimuat | `/order/...` saat error selain 404 | Pelanggan | Pesan error + Coba Lagi | `src/client/pages/OrderPage.tsx` |
| L12 | Pesanan tidak ditemukan | `/order/...` saat server membalas 404 | Pelanggan | Pesan + tautan kembali ke `/` | `src/client/pages/OrderPage.tsx` |
| L13 | Dapur — memeriksa sesi | `/kitchen` saat cek login berjalan | Dapur | Teks "Memeriksa sesi staf…" | `src/client/pages/KitchenPage.tsx` |
| L14 | Dapur — sesi gagal diperiksa | `/kitchen` saat cek login error | Dapur | Pesan + Coba Lagi | `src/client/pages/KitchenPage.tsx` |
| L15 | Dapur — Login PIN | `/kitchen` saat belum login | Dapur | Keypad PIN dan tombol mode demo | `src/client/components/kitchen/KitchenPin.tsx` |
| L16 | Dapur — Antrean Pesanan | `/kitchen` sudah login, tab "Antrean Pesanan" (default) | Dapur | Papan Kanban 3 kolom: Waiting, Preparing, Ready | `src/client/components/kitchen/KitchenDashboard.tsx`, `KitchenBoard.tsx` |
| L17 | Dapur — Stok Menu | `/kitchen` sudah login, tab "Stok Menu" | Dapur | Tombol Available / Sold Out per menu | `src/client/components/kitchen/KitchenDashboard.tsx`, `KitchenStock.tsx` |
| L18 | 404 Halaman tidak ditemukan | semua URL lain (`*`) | Semua | Alamat tidak dikenal | `src/client/App.tsx` (`NotFoundPage`) |
| L19 | Error aplikasi | Muncul di URL mana pun jika terjadi crash saat render | Semua | Pesan error umum + Muat Ulang | `src/client/components/AppErrorBoundary.tsx` |

**Perpindahan otomatis (redirect)**, dari `src/client/pages/OrderPage.tsx`:
- Membuka `/order/:id/pay` padahal pesanan sudah `PAID` (dibayar): otomatis pindah ke `/order/:id`.
- Membuka `/order/:id` padahal pesanan masih `PENDING` (menunggu bayar): otomatis pindah ke `/order/:id/pay`.

---

## 2. Alur Pengguna (flow)

### (a) Pelanggan: dari scan QR sampai melihat status pesanan

1. **Scan QR di meja.** Browser membuka `/menu?t=<qrToken>`. Pelanggan yang membuka `/` (L1) bisa menekan **"Lihat Menu Meja 04 (Demo)"**.
2. **L3 Menu — memuat** tampil sebentar (skeleton). Jika token salah, yang tampil **L4**. Jika jaringan error, yang tampil **L5**.
3. **L2 Menu** tampil. Pelanggan menggeser atau menekan **tab kategori** untuk lompat ke kategori.
4. Pada **kartu menu**:
   - Item **tanpa modifier** (modifier = pilihan tambahan seperti level pedas): tekan tombol **"+"**. Item langsung masuk keranjang dan muncul toast "… ditambahkan ke keranjang."
   - Item **dengan modifier**: tekan **"Pilih"**. **Bottom sheet "Pilih Modifier"** terbuka. Pilih opsi di grup berlabel **Wajib**, atur jumlah, lalu tekan **"Tambah • Rp …"**.
5. Setelah keranjang berisi, **bar keranjang mengambang** muncul di bawah layar. Tekan **"Lihat Keranjang"**.
6. **Bottom sheet "Keranjang • n item"** terbuka. Pelanggan bisa:
   - mengubah jumlah dengan tombol − dan +,
   - menekan **"+ Catatan"** untuk menulis catatan,
   - mengisi **Nama Panggilan**,
   - memilih **metode bayar** (QRIS / GoPay / ShopeePay).
7. Tekan **"Bayar • Rp …"**. Tombol berubah menjadi "Membuat pesanan…" dan tidak bisa ditekan lagi.
   - Jika ada menu yang baru habis: muncul peringatan merah, baris ditandai, dan tombol Bayar nonaktif sampai baris itu dihapus.
8. Aplikasi pindah ke **L6 Payment Screen** (`/order/:id/pay`). Layar ini menampilkan nomor pesanan, nominal, metode (terkunci), QR, dan hitung mundur 15 menit.
9. Membayar:
   - Mode demo: tekan **"Simulasikan Pembayaran Berhasil"**.
   - Pembayaran sungguhan (Midtrans): tunggu konfirmasi gateway. Layar mengecek ulang setiap 2,5 detik.
10. Begitu status `PAID`, aplikasi otomatis pindah ke **L7 Order Tracker** (`/order/:id`). Stepper menampilkan "Pesanan Diterima", lalu "Sedang Dimasak", lalu "Siap Diantar". Data diperbarui setiap 4 detik.
11. Saat dapur menekan "Sudah Diantar", tracker menampilkan **"Selesai, selamat menikmati 🍜"** dan pengecekan otomatis berhenti.
12. Tombol **"Pesan Lagi"** kembali ke `/menu?t=…`. Di menu muncul **banner pesanan aktif** selama masih ada pesanan yang diproses.

**Cabang alur:**
- **Waktu bayar habis:** muncul **L8 Kedaluwarsa**. Tombol **"Buat Ulang Pesanan"** kembali ke menu, dan isi keranjang masih utuh.
- **Pembayaran ditolak:** muncul **L9 Gagal**. Tombol **"Coba Pesan Lagi"** kembali ke menu.
- **Tab ditutup saat belum bayar:** saat membuka menu lagi, muncul banner **"1 Pesanan Menunggu Pembayaran • Bayar Sekarang →"** yang membuka L6 lagi.

### (b) Dapur: dari login sampai pesanan selesai

1. Buka `/kitchen`. **L13 "Memeriksa sesi staf…"** tampil sebentar.
2. Jika belum login, muncul **L15 Login PIN**. Masukkan PIN lewat keypad atau keyboard, lalu tekan **"Masuk"**. Dalam mode demo juga ada tombol **"Masuk Mode Demo Staff"**.
   - PIN salah: muncul "PIN salah."
   - Terlalu banyak percobaan: muncul "Coba lagi dalam N detik." dan keypad dikunci.
3. **L16 Antrean Pesanan** tampil. Pesanan yang sudah dibayar muncul di kolom **Waiting**, dengan sorotan **"BARU"** selama ±10 detik. Jika tombol **"🔔 Suara"** aktif, terdengar satu nada. Papan dicek ulang setiap 4 detik.
4. Pada kartu tiket, tekan **"Mulai Masak"**. Tiket pindah ke kolom **Preparing**.
5. Tekan **"Tandai Siap"**. Tiket pindah ke kolom **Ready**.
6. Tekan **"Sudah Diantar"**. Tiket hilang dari papan, dan tracker pelanggan menampilkan "Selesai".
   - Salah tekan? Di kolom Preparing dan Ready ada tombol **"↩ Kembalikan"** untuk memundurkan status satu langkah.
7. (Opsional) Tab **"Stok Menu"** (L17): tekan **"Available"** pada sebuah menu untuk mengubahnya menjadi **"Sold Out"**, atau sebaliknya.
8. Tekan **"Keluar"** untuk kembali ke L15. Jika sesi kedaluwarsa (server membalas 401), aplikasi juga otomatis kembali ke L15.

---

## 3. Detail per Halaman

> Catatan umum layout pelanggan: **tidak ada breakpoint**. Semua halaman pelanggan memakai satu kolom dengan lebar maksimal **480 px** (`max-w-[480px]`) yang diletakkan di tengah. Di desktop, kolom itu tetap 480 px dengan latar Washi di kiri dan kanannya.

### L1 — Landing (`/`)
File: `src/client/pages/LandingPage.tsx`

- **Susunan (atas → bawah):** teks kecil "Modern Japanese Cafe", judul besar "Koku Caffe" (text-4xl), paragraf pengantar, kartu putih (logo teks "KC" dalam kotak, teks "Mencoba aplikasi?", tombol vermilion lebar penuh "Lihat Menu Meja 04 (Demo)"), dan footer teks kecil "Koku Caffe · Meja mandiri" yang terdorong ke bagian paling bawah.
- **Komponen:** tidak memakai komponen bersama. Semua ditulis langsung di file ini.
- **Data:** statis. Token demo diambil dari `DEMO_TABLE_TOKEN` (`src/shared/constants.ts`).
- **Aksi:** tombol (berupa link) ke `/menu?t=04-q3w5k8m2`.
- **State:** hanya satu. Catatan: tombol demo **selalu tampil**, tidak bergantung pada `demoMode`. PRD 5.1 menyebut tombol ini hanya tampil saat `demoMode`.
- **Responsif:** tidak ada breakpoint.

### L2 — Menu utama (`/menu?t=…`)
File: `src/client/pages/MenuPage.tsx`, `src/client/components/MenuReady.tsx`

- **Susunan:**
  1. **Header sticky** (`MenuHeader`): kiri teks kecil "Modern Japanese Cafe" dan judul "Koku Caffe"; kanan badge "Meja 04". Di bawahnya, masih di dalam area sticky, ada **tab kategori** (`CategoryTabs`) yang bisa digeser ke samping.
  2. **Banner** (`ActiveOrderBanner`), hanya jika ada: pemberitahuan koneksi, banner "Menunggu Pembayaran", dan banner "Sedang Diproses".
  3. Per kategori: **judul kategori** (h2) lalu daftar **kartu menu** (`MenuCard`).
  4. **Bar keranjang mengambang** (`FloatingCartBar`), menempel di bawah layar (fixed), hanya jika keranjang berisi.
  5. **Toast** (`CartToast`), muncul di atas bar keranjang selama 3 detik.
  6. Overlay: **ModifierSheet** dan **CartDrawer** (lihat Bagian 5).
- **Komponen (urutan tampil):** MenuHeader, CategoryTabs, ActiveOrderBanner, ConnectionNotice, MenuCard, MenuImage, FloatingCartBar, CartDrawer, BottomSheet, ModifierSheet, CartToast.
- **Data:**
  - Menu: `GET /api/menu?t=` (`fetchMenu` di `src/client/lib/api.ts`), berisi info meja, kategori, dan item (nama, deskripsi, harga, gambar, tag, modifier, ketersediaan).
  - Ketersediaan stok: `GET /api/menu/availability` setiap **15 detik** dan saat keranjang dibuka (`MENU_AVAILABILITY_POLL_MS` di `src/shared/constants.ts`).
  - Keranjang: localStorage `koku:cart:<qrToken>` (`src/client/stores/cartStore.ts`).
  - Nama panggilan: localStorage `koku:customerName` (`src/client/lib/customerName.ts`).
  - Pesanan aktif: localStorage `koku:orders`, dicek ulang setiap **10 detik** (`src/client/stores/activeOrdersStore.ts`, `src/client/lib/orderQueries.ts`).
- **Aksi:**
  - Tap tab kategori: scroll halus ke kategori itu. Saat halaman di-scroll, tab aktif ikut berganti (scroll-spy, `src/client/lib/useScrollSpy.ts`).
  - Tap "+" atau "Pilih" pada kartu.
  - Tap bar keranjang.
  - Tap banner pesanan aktif.
  - Polling otomatis ketersediaan stok dan status pesanan aktif. Keduanya berhenti saat tab browser disembunyikan (`src/client/lib/polling.ts`).
- **State:**
  - **Memuat:** layar L3.
  - **Token salah:** layar L4.
  - **Gagal dimuat:** layar L5. Jika menu sudah pernah tampil lalu refresh berikutnya gagal, menu **tetap tampil** dan tidak berganti ke L5 (komentar di `MenuPage.tsx`).
  - **Kosong:** kartu "🍽️ Menu belum tersedia" + tombol "Coba Lagi" (`MenuReady.tsx`).
  - **Normal / sukses:** daftar kartu.
  - **Habis stok:** kartu bergaris putus-putus, gambar pudar, label "Habis", tombol "Habis" nonaktif (lihat MenuCard).
  - **Offline:** "Koneksi terputus, mencoba lagi…" muncul setelah 2 kegagalan berturut-turut. Menu dan keranjang tetap tampil.
  - **Keranjang kosong:** bar keranjang tidak tampil.
  - **Toast sukses** (latar gelap) atau **toast peringatan** (latar amber).
- **Responsif:** tidak ada breakpoint. Bagian bawah konten diberi ruang ekstra (`pb-32`) supaya tidak tertutup bar keranjang.

### L3 — Menu memuat (skeleton)
File: `src/client/components/MenuLoading.tsx`

- **Susunan:** header sticky (judul asli + kotak abu berdenyut sebagai pengganti badge meja), 4 kotak tab abu dengan lebar 64/80/56/64 px, satu garis judul kategori, dan **4 kartu skeleton** (`MenuCardSkeleton`: kotak gambar 88×88, 2 chip tag, garis nama, 2 garis deskripsi, garis harga, lingkaran tombol 44 px).
- **Animasi:** `animate-pulse` (berdenyut), dimatikan jika pengguna memilih reduced-motion (`motion-reduce:animate-none`).
- **Aksesibilitas:** `aria-busy="true"`, `aria-label="Memuat menu"`.

### L4 — Kode meja tidak valid
File: `src/client/pages/MenuPage.tsx` (`InvalidTokenState`, `StateShell`, `QrOffIcon`)

- **Susunan:** `MenuHeader` tanpa badge meja, lalu di tengah: ikon QR dicoret (kotak 64 px, latar `#F4E3D7`), judul "Meja tidak dikenali", teks "Kode meja tidak valid atau tidak aktif. Silakan pindai ulang kode di meja Anda.", dan tombol sekunder **"Masuk sebagai Meja 04 (Demo)"** yang **hanya tampil jika `demoMode`** (dari `GET /api/config`).
- **Pemicu:** parameter `t` kosong (langsung tampil tanpa memuat), atau server membalas 404.

### L5 — Menu gagal dimuat
File: `src/client/pages/MenuPage.tsx`

- **Susunan:** `MenuHeader` tanpa badge, ikon "!" (kotak 64 px, latar `#FBE9E4`, teks crimson), judul "Menu gagal dimuat", teks "Periksa koneksi internet Anda, lalu coba muat ulang menu.", dan tombol vermilion **"Coba Lagi"**.
- **Pemicu:** error selain 404. Sebelum layar ini tampil, aplikasi mencoba ulang otomatis maksimal 2 kali.

### L6 — Payment Screen (`/order/:id/pay`)
File: `src/client/pages/OrderPage.tsx`, `src/client/components/PaymentScreen.tsx`, `src/client/components/OrderShell.tsx`

- **Susunan:**
  1. **Header sticky** (`MenuHeader` lewat `OrderShell`): "Koku Caffe" + badge "Meja 04".
  2. (Jika offline) `ConnectionNotice`.
  3. **Kartu ringkasan:** nomor pesanan (mis. `KC-4F7A`, warna vermilion), judul "Menunggu Pembayaran", **nominal besar** (text-3xl extrabold), "GoPay · Metode terkunci", lalu kotak **hitung mundur** `MM:SS` dengan label "Sisa waktu pembayaran".
  4. **Kartu pembayaran:** judul nama metode, **QR 192×192 px** (dari `qrString`) atau gambar QR dari gateway (`qrUrl`), tombol "Buka aplikasi …" jika ada deeplink, dan teks keterangan kecil.
  5. **Panel demo** (latar amber): "SANDBOX / PORTFOLIO DEMO MODE" + tombol **"Simulasikan Pembayaran Berhasil"**.
- **Komponen:** OrderShell, MenuHeader, ConnectionNotice, PaymentScreen, Countdown, QRCodeSVG (dari library `qrcode.react`).
- **Data:** `GET /api/orders/:id`, dicek ulang setiap **2,5 detik** (`src/client/lib/orderQueries.ts`); `GET /api/config` untuk `demoMode`; jam server untuk hitung mundur (`src/client/lib/serverClock.ts`).
- **Aksi:** tombol simulasi (`POST …/simulate-pay`) dan tombol deeplink. Polling berhenti saat status `PAID`, `EXPIRED`, atau `FAILED`.
- **State:**
  - **Normal:** hitung mundur berwarna ink.
  - **Kurang dari 2 menit:** angka berubah merah crimson.
  - **Waktu 00:00:** label berubah menjadi "Memeriksa status pembayaran…" sambil menunggu server menyatakan EXPIRED.
  - **Memeriksa mode demo:** teks "Memeriksa mode demo…".
  - **Config gagal:** kartu "Mode demo gagal diperiksa" + Coba Lagi.
  - **Simulasi sedang diproses:** tombol menjadi "Memproses simulasi…" dan nonaktif.
  - **Simulasi error:** teks merah di panel demo.
  - **Kode pembayaran tidak ada:** "Kode pembayaran tidak tersedia."
  - **Teks di bawah QR:**
    - Mock + QRIS: "QR simulasi · tidak untuk pembayaran sungguhan"
    - Mock + e-wallet: "Simulasi e-wallet"
    - Midtrans: "Pindai atau buka aplikasi untuk menyelesaikan pembayaran."
  - **Sudah dibayar:** pindah otomatis ke L7.
  - **Kedaluwarsa / Gagal:** layar L8 / L9.
- **Responsif:** tidak ada breakpoint.

### L7 — Order Tracker (`/order/:id`)
File: `src/client/components/OrderTracker.tsx`

- **Susunan:**
  1. Header sticky + badge meja.
  2. (Jika offline) `ConnectionNotice`.
  3. **Kartu status:** "KC-4F7A • Meja 04", judul "Status Pesanan", nama pelanggan, **stepper 3 tahap** (Pesanan Diterima, Sedang Dimasak, Siap Diantar), dan pesan "Selesai, selamat menikmati 🍜" jika sudah selesai.
  4. **Kartu "Struk Digital":** per item: "2× Nama", modifier ("Level Pedas: Togarashi Spicy (+Rp 2.000)"), "Catatan: …", dan harga baris. Di bawahnya Subtotal, PB1 (10%), Total, Metode Bayar, dan Waktu Bayar (format WIB).
  5. Tombol vermilion **"Pesan Lagi"**.
- **Data:** `GET /api/orders/:id` setiap **4 detik**. Polling berhenti saat `COMPLETED`, `EXPIRED`, atau `FAILED`.
- **State tahap stepper** (urutan mengikuti `displayStatus`):
  - Tahap yang **sudah lewat**: lingkaran hijau matcha dengan ✓.
  - Tahap yang **aktif**: lingkaran hijau dengan angka, dan `aria-current="step"`.
  - Tahap yang **belum**: latar washi, lingkaran abu, angka.
  - **Selesai:** ketiga tahap ✓ dan pesan selesai muncul.
  - **Offline:** ConnectionNotice.

### L8 / L9 — Pembayaran Kedaluwarsa / Gagal
File: `src/client/pages/OrderPage.tsx`

- **Susunan:** header + badge meja, lalu satu kartu: nomor pesanan, ikon bulat (◷ untuk kedaluwarsa, ! untuk gagal; latar `#FDF2F1`), judul ("Pembayaran Kedaluwarsa" / "Pembayaran Gagal"), teks ("Waktu pembayaran habis" / "Pembayaran gagal. Anda dapat kembali ke menu untuk mencoba lagi."), dan tombol vermilion ("Buat Ulang Pesanan" / "Coba Pesan Lagi") ke `/menu?t=…`.
- **Aturan:** keranjang **tidak** dikosongkan saat kedaluwarsa (`src/client/stores/activeOrdersStore.ts`, keranjang hanya dikosongkan saat PAID).

### L10 / L11 / L12 — Pesanan memuat / gagal / tidak ditemukan
File: `src/client/pages/OrderPage.tsx`

- **L10:** header **tanpa** badge meja, lalu kartu berisi "Memuat pesanan…" (`aria-busy`).
- **L11:** kartu "Pesanan gagal dimuat" + tombol "Coba Lagi" (nonaktif saat sedang memuat). Ada ConnectionNotice jika offline.
- **L12:** kartu "Pesanan tidak ditemukan", teks "Periksa kembali tautan pesanan Anda.", dan tombol "Kembali ke Awal" ke `/`. Pesanan ini juga dihapus dari daftar pesanan aktif.

### L13 / L14 — Dapur memeriksa sesi / sesi gagal
File: `src/client/pages/KitchenPage.tsx`

- Kartu kecil di tengah layar (lebar maksimal 384 px): judul "Koku Kitchen", teks "Memeriksa sesi staf…" atau "Sesi staf gagal diperiksa.", dan tombol outline "Coba Lagi" (hanya saat gagal).

### L15 — Login PIN Dapur
File: `src/client/components/kitchen/KitchenPin.tsx`

- **Susunan:** kartu di tengah layar (lebar maksimal 384 px):
  1. Teks kecil "Koku Caffe · Staf" (`#B32E19`) dan judul "Koku Kitchen".
  2. Label "PIN Dapur" dan input PIN (tipe password, jadi digit tampil sebagai titik; keyboard angka; teks besar dan rata tengah).
  3. **Keypad 3×4:** 1–9, "Bersihkan", 0, "⌫". Tiap tombol tinggi minimal 56 px.
  4. Area pesan error dan hitung mundur.
  5. Tombol **"Masuk"** (latar `#BB311C`).
  6. Tombol outline **"Masuk Mode Demo Staff"**, hanya jika `demoMode`.
- **State:**
  - **Normal.**
  - **Belum ada PIN:** tombol Masuk nonaktif (abu).
  - **Memproses:** tombol menampilkan "Memproses…" dan semua tombol nonaktif.
  - **PIN salah:** teks merah dari server, "PIN salah.", dan input dikosongkan.
  - **Terkunci (429):** teks error + "Coba lagi dalam N detik.". Keypad, input, dan tombol Masuk nonaktif sampai hitungan selesai.
  - **Koneksi error:** "Koneksi bermasalah. Silakan coba lagi."
- **Responsif:** tidak ada breakpoint. Kartu sempit di tengah layar.

### L16 — Dapur: Antrean Pesanan
File: `src/client/components/kitchen/KitchenDashboard.tsx`, `KitchenBoard.tsx`, `useKitchenAlerts.ts`

- **Susunan:**
  1. **Header sticky** (z-10, lebar maksimal 1440 px):
     - kiri: "Koku Caffe · Staf" + "Koku Kitchen",
     - tengah: dua tombol tab **"Antrean Pesanan"** | **"Stok Menu"**,
     - kanan: tombol toggle **"🔔 Suara"** dan **"Keluar"**.
     - Isi header ikut turun ke baris baru jika layar sempit (`flex-wrap`).
  2. (Jika offline) ConnectionNotice.
  3. (Jika ada) toast error merah.
  4. Empty state (jika tidak ada tiket), muncul **di atas** kolom.
  5. **3 kolom Kanban:** **Waiting | Preparing | Ready**. Tiap judul kolom punya angka jumlah tiket, dan tiap kolom berisi **kartu tiket**.
- **Data:** `GET /api/kitchen/orders` setiap **4 detik** (`KITCHEN_ORDERS_POLL_MS`). Urutan tiket: paling lama dibayar di atas (dari server). Timer tiket diperbarui setiap 1 detik memakai jam server.
- **Aksi:**
  - Tombol aksi per tiket ("Mulai Masak" / "Tandai Siap" / "Sudah Diantar") dan "↩ Kembalikan".
  - Toggle suara dan tombol Keluar.
  - Perubahan status langsung terlihat sebelum server menjawab (optimistic update), lalu data diambil ulang.
  - Judul tab browser menjadi `(n) Koku Kitchen`, dengan n = jumlah tiket Waiting.
- **State:**
  - **Memuat:** kartu "Memuat antrean…".
  - **Gagal:** "Antrean gagal dimuat." + "Coba Lagi".
  - **Kosong:** "Belum ada pesanan. Pesanan yang sudah dibayar akan muncul di sini." Ketiga kolom tetap tampil dengan angka 0.
  - **Tiket baru:** bingkai vermilion + badge "BARU" selama 10 detik (`KITCHEN_NEW_TICKET_MS`). Jika suara aktif, terdengar nada singkat satu kali per gelombang tiket baru.
  - **Tiket sedang disimpan:** tombol tiket nonaktif dan memudar 50%.
  - **Konflik** (tablet lain sudah mengubah tiket): toast "Tiket sudah diperbarui." dan antrean dimuat ulang.
  - **Sesi berakhir (401):** kembali ke L15.
  - **Offline:** ConnectionNotice.
  - **Suara:** mati (default, outline) atau aktif (latar `#EEF3ED`, teks matcha). Jika browser menolak: toast "Suara tidak dapat diaktifkan di browser ini."
  - **Logout sedang berjalan:** tombol Keluar nonaktif. Jika gagal: toast "Belum berhasil keluar. Coba lagi."
- **Responsif:**
  - **Di bawah 768 px:** kolom Kanban **ditumpuk vertikal**.
  - **Mulai 768 px (`md:grid-cols-3`):** 3 kolom berdampingan.
  - **Mulai 1024 px (`lg:px-6`):** padding kiri-kanan bertambah dari 16 px menjadi 24 px.
  - PRD menargetkan ≥ 1024 px landscape. Tampilan di 768–1023 px **(perlu dicek)** di perangkat sungguhan.

### L17 — Dapur: Stok Menu
File: `src/client/components/kitchen/KitchenStock.tsx`

- **Susunan:** header yang sama dengan L16, lalu **kartu per kategori** (judul kategori dan daftar menu). Tiap baris berisi nama, harga, dan tombol toggle **"Available"** (hijau) / **"Sold Out"** (merah).
- **Data:** `GET /api/kitchen/menu` saat tab dibuka, lalu setiap **15 detik** selama tab ini aktif (`KITCHEN_STOCK_POLL_MS`).
- **Aksi:** tap toggle mengubah tampilan langsung, lalu disimpan ke server. Jika server gagal, toggle kembali ke nilai awal dan muncul toast error.
- **State:**
  - **Memuat:** "Memuat stok menu…".
  - **Gagal:** "Stok menu gagal dimuat." + Coba Lagi.
  - **Kosong:** "Belum ada menu. Tambahkan menu lewat seed untuk melihat daftar stok."
  - **Toggle sedang menyimpan:** toggle nonaktif dan memudar ke opacity 60%.
  - **Gagal menyimpan:** toast "Stok belum berhasil diubah." atau pesan dari server.
- **Responsif:** satu kolom; mulai 1024 px (`lg:grid-cols-2`) menjadi 2 kolom kartu kategori.

### L18 — 404
File: `src/client/App.tsx` (`NotFoundPage`)

- Kartu di tengah: teks kecil "Koku Caffe" (crimson), judul "Halaman tidak ditemukan", teks "Alamat ini tidak tersedia. Silakan kembali ke halaman awal.", dan tombol vermilion "Kembali ke Awal".

### L19 — Error aplikasi
File: `src/client/components/AppErrorBoundary.tsx`

- Kartu di tengah: ikon "!" (latar `#FDF2F1`), judul "Aplikasi belum bisa ditampilkan", teks "Terjadi kesalahan tak terduga. Muat ulang halaman untuk melanjutkan.", dan tombol vermilion "Muat Ulang" (memuat ulang halaman).

---

## 4. Katalog Komponen

Total **28 komponen unik** dan **3 ikon SVG** buatan sendiri.

| # | Komponen | File | Dipakai di | Fungsi |
|---|---|---|---|---|
| 1 | MenuHeader | `src/client/components/MenuHeader.tsx` | L2, L4, L5, L6–L12 (lewat OrderShell) | Header sticky: branding + badge meja + slot tab |
| 2 | CategoryTabs | `src/client/components/CategoryTabs.tsx` | L2 | Tab kategori yang bisa digeser |
| 3 | MenuCard | `src/client/components/MenuCard.tsx` | L2 | Kartu menu horizontal |
| 4 | MenuImage | `src/client/components/MenuImage.tsx` | L2 (MenuCard), ModifierSheet | Gambar 88×88 atau placeholder inisial |
| 5 | MenuCardSkeleton | `src/client/components/MenuLoading.tsx` | L3 | Kerangka kartu saat memuat |
| 6 | MenuLoading | `src/client/components/MenuLoading.tsx` | L3 | Layar skeleton lengkap |
| 7 | MenuReady (+ MenuContent) | `src/client/components/MenuReady.tsx` | L2 | Penyusun halaman menu |
| 8 | CartToast | `src/client/components/MenuReady.tsx` | L2 | Notifikasi singkat setelah menambah item |
| 9 | FloatingCartBar | `src/client/components/FloatingCartBar.tsx` | L2 | Bar keranjang mengambang |
| 10 | BottomSheet | `src/client/components/BottomSheet.tsx` | L2 (dasar ModifierSheet & CartDrawer) | Panel dari bawah |
| 11 | ModifierSheet | `src/client/components/ModifierSheet.tsx` | L2 | Memilih modifier dan jumlah |
| 12 | CartDrawer | `src/client/components/CartDrawer.tsx` | L2 | Isi keranjang, nama, metode bayar, Bayar |
| 13 | ActiveOrderBanner | `src/client/components/ActiveOrderBanner.tsx` | L2 | Banner pesanan aktif |
| 14 | OrderShell | `src/client/components/OrderShell.tsx` | L6–L12 | Kerangka halaman pesanan |
| 15 | ConnectionNotice | `src/client/components/OrderShell.tsx` | L2, L6–L11, L16, L17 | "Koneksi terputus, mencoba lagi…" |
| 16 | PaymentScreen | `src/client/components/PaymentScreen.tsx` | L6 | Isi layar bayar |
| 17 | Countdown | `src/client/components/PaymentScreen.tsx` | L6 | Hitung mundur pembayaran |
| 18 | OrderTracker | `src/client/components/OrderTracker.tsx` | L7 | Stepper + struk digital |
| 19 | KitchenPin | `src/client/components/kitchen/KitchenPin.tsx` | L15 | Layar login PIN |
| 20 | KitchenDashboard | `src/client/components/kitchen/KitchenDashboard.tsx` | L16, L17 | Header dapur, tab, toast, isi tab |
| 21 | FetchState | `src/client/components/kitchen/KitchenDashboard.tsx` | L16, L17 | Kartu memuat / gagal di dapur |
| 22 | KitchenBoard | `src/client/components/kitchen/KitchenBoard.tsx` | L16 | 3 kolom Kanban + empty state |
| 23 | Ticket | `src/client/components/kitchen/KitchenBoard.tsx` | L16 | Kartu tiket pesanan |
| 24 | Elapsed | `src/client/components/kitchen/KitchenBoard.tsx` | L16 | Timer sejak dibayar (berwarna) |
| 25 | KitchenStock | `src/client/components/kitchen/KitchenStock.tsx` | L17 | Daftar toggle stok |
| 26 | AppErrorBoundary | `src/client/components/AppErrorBoundary.tsx` | L19 | Penangkap crash |
| 27 | StateShell | `src/client/pages/MenuPage.tsx` | L4, L5 | Kerangka layar kondisi khusus di menu |
| 28 | InvalidTokenState | `src/client/pages/MenuPage.tsx` | L4 | Isi layar kode meja tidak valid |
| — | Ikon: QrOffIcon | `src/client/pages/MenuPage.tsx` | L4 | QR dicoret |
| — | Ikon: CloseIcon | `src/client/components/BottomSheet.tsx` | Semua bottom sheet | Tanda X |
| — | Ikon: TrashIcon | `src/client/components/CartDrawer.tsx` | Keranjang | Tong sampah |

Ada juga hook non-visual (logika tanpa tampilan) yang memengaruhi UI: `useKitchenAlerts` (sorotan BARU dan nada), `useScrollSpy` (tab aktif), `usePageVisible` (jeda saat tab disembunyikan), dan `scheduledQuery` (aturan polling).

### 4.1 Tombol

Tidak ada komponen `Button` bersama. Gaya tombol ditulis ulang di tiap file. Pola yang berulang:

| Varian | Tampilan (class Tailwind) | Dipakai di | State |
|---|---|---|---|
| **Primer vermilion** | `rounded-full bg-vermilion text-white font-semibold/bold`, tinggi `min-h-12` (48 px) atau `min-h-11` (44 px) | Landing CTA, Coba Lagi (L2/L5), Bayar, Tambah (sheet), tombol di L6–L12 (`orderButtonClass` di `OrderShell.tsx`), 404, Muat Ulang | hover: `#BF2F18`; disabled: `bg-warm-border text-muted cursor-not-allowed`; fokus keyboard: ring ink 2 px + offset 2 px |
| **Sekunder outline** | `rounded-full border border-ink/20 bg-surface text-ink` | "Masuk sebagai Meja 04 (Demo)", "Kembali ke Menu" (keranjang kosong) | hover: border lebih gelap (`ink/40`) |
| **Bahaya (crimson)** | `rounded-full bg-crimson text-white text-xs` | "Hapus" (baris habis, dengan TrashIcon), "Ya, Hapus" | hover: `#971D14`; fokus: ring crimson |
| **Teks vermilion** | Teks vermilion tanpa latar, `min-h-11` | "+ Catatan" / "Ubah catatan", "Selesai" | hover: latar `#FBE9E4` |
| **Ikon bulat 44 px** | `size-11 rounded-full` | Tutup (X) sheet, stepper − / + | hover: latar washi; disabled: opacity 40% |
| **Bar keranjang (gelap)** | `rounded-2xl bg-ink text-white shadow-xl` | FloatingCartBar | ditekan: `active:scale-[0.99]` (sedikit mengecil); fokus: ring vermilion |
| **Pill kategori** | lihat 4.3 | CategoryTabs | aktif / tidak aktif |
| **Header dapur** | `min-h-11 rounded-full border px-4 text-sm font-bold` | "Antrean Pesanan", "Stok Menu", "🔔 Suara", "Keluar" | tab terpilih: `bg-ink text-white`; Suara aktif: `border-matcha bg-[#EEF3ED] text-matcha`; disabled: opacity 50% |
| **Aksi tiket (hijau)** | `rounded-full bg-matcha text-white min-h-11`, melebar (`grow`) | "Mulai Masak", "Tandai Siap", "Sudah Diantar" | disabled: opacity 50% |
| **Kembalikan (outline)** | `rounded-full border border-warm-border text-ink` | "↩ Kembalikan" | disabled: opacity 50% |
| **Tombol keypad PIN** | `min-h-14 rounded-2xl border bg-washi text-xl font-bold` | KitchenPin | hover: border lebih gelap; disabled: opacity 50% |
| **Masuk (PIN)** | `min-h-12 rounded-full bg-[#BB311C] text-white` | KitchenPin | disabled: `bg-warm-border text-muted` |
| **Demo staff** | `min-h-12 rounded-full border text-matcha` | KitchenPin | hover: latar washi |
| **Toggle stok** | lihat 4.13 | KitchenStock | Available / Sold Out / menyimpan |
| **Tombol kartu menu** | lihat 4.2 | MenuCard | "+", "Pilih", "Habis" |

### 4.2 Kartu menu — `MenuCard` (`src/client/components/MenuCard.tsx`)

- **Elemen penyusun (kiri → kanan):**
  - `MenuImage` 88×88.
  - Kolom teks: chip **tag** (boleh lebih dari satu), **nama** (15 px semibold), **deskripsi** (13 px, maksimal 2 baris lalu terpotong), dan baris bawah berisi **harga** (15 px bold, angka rata lebar) + **tombol aksi**.
- **Tombol aksi:** pill vermilion `min-h-11 min-w-11`.
  - Teks "**+**" jika item tidak punya modifier.
  - Teks "**Pilih**" jika item punya modifier.
- **State:**
  - **Default:** border solid `warm-border`, `shadow-sm`.
  - **Sold-out (`isAvailable:false`):** border **putus-putus**; tombol berteks "**Habis**", latar `warm-border`, teks muted, nonaktif, dengan tooltip "Menu sedang habis dan tidak bisa ditambahkan". Gambar pudar dan ada pita "HABIS" (lihat 4.2b).
- **Props:** `item`, `categorySlug` (menentukan warna placeholder), `onSelect`.
- **Varian warna chip tag:**

| Tag | Latar | Teks |
|---|---|---|
| Best Seller | `#FBE9E4` | `#8F2412` |
| Spicy | `#FBE9E4` | `#8F2412` |
| No Pork | `#E7F0E8` | `#2F4A39` |
| Vegetarian | `#E7F0E8` | `#2F4A39` |
| New | `#F6EEDC` | `#7A5518` |
| Tag lain | washi | muted |

Chip tag berbentuk pill dengan teks 10 px semibold.

#### 4.2b Gambar menu — `MenuImage` (`src/client/components/MenuImage.tsx`)

- Kotak **1:1, 88×88 px**, sudut `rounded-2xl` (16 px).
- **Ada gambar:** `<img>` 88×88, `object-cover`, dimuat malas (`loading="lazy"`).
- **Gambar kosong atau gagal dimuat:** kotak berwarna dengan **inisial** nama menu (2 huruf, text-xl bold). Warna menurut kategori:

| Kategori (slug) | Latar | Teks |
|---|---|---|
| donburi | `#F4E3D7` | `#8A4B2F` |
| ramen | `#E6EFE4` | `#3B5E47` |
| sides | `#F3EAD7` | `#8A6A2F` |
| drinks | `#E3EDE6` | `#2F5A45` |
| lainnya | `#F1EDE6` | `#6B655C` |

- **Sold-out:**
  - gambar: `grayscale opacity-60` (hitam-putih dan pudar),
  - placeholder: opacity 85%,
  - pita **"HABIS"** di bagian bawah (latar crimson 95%, teks putih 10 px bold uppercase).
- Rumus inisial: dua huruf pertama dari satu kata, atau huruf awal dua kata pertama. Jika tidak ada huruf, dipakai "KC" (`src/client/lib/format.ts`, `getInitials`).

### 4.3 Tab kategori — `CategoryTabs` (`src/client/components/CategoryTabs.tsx`)

- Baris pill yang bisa digeser horizontal. Scrollbar disembunyikan. Jarak antar pill 8 px.
- **Pill:** `min-h-11 rounded-full border px-4 text-sm font-semibold`.
  - **Aktif:** `border-ink bg-ink text-washi` (latar gelap, teks terang) + `aria-current`.
  - **Tidak aktif:** `border-warm-border bg-surface text-muted`; saat hover teks menjadi ink dan border sedikit lebih gelap.
- Tap pill: scroll halus ke section kategori, atau lompat langsung jika pengguna memilih reduced-motion.
- Tab aktif mengikuti scroll (`useScrollSpy`, jarak `STICKY_OFFSET = 136` px di `MenuReady.tsx`). Kesesuaian angka 136 px dengan tinggi header sebenarnya **(perlu dicek)** di browser.

### 4.4 Bottom sheet / modal — `BottomSheet` (`src/client/components/BottomSheet.tsx`)

- **Elemen penyusun:**
  - **Latar gelap:** `bg-ink/45` + blur 1 px. Tap latar = tutup.
  - **Panel:** menempel di bawah, lebar maksimal 480 px, tinggi maksimal 90% layar, sudut atas `rounded-t-3xl` (24 px), `shadow-2xl`.
  - **Bagian atas panel:** pegangan geser (garis 40×6 px), **judul** (h2 18 px bold), dan **tombol Tutup X** 44 px.
  - **Isi:** bisa di-scroll sendiri.
  - **Footer** (opsional): menempel di bawah panel, ada garis atas, dan jarak aman untuk HP berponi (safe-area).
- **Cara menutup:** tombol X, tap latar, tombol **Escape**, atau **geser ke bawah lebih dari 90 px**.
- **Perilaku:** halaman di belakang tidak bisa di-scroll. Fokus keyboard dikunci di dalam panel (focus trap), lalu kembali ke tombol pemicu setelah ditutup.
- **Props:** `open`, `title`, `onClose`, `children`, `footer`.
- **Animasi:** hanya `transition-transform duration-200` saat panel dilepas setelah digeser. **Tidak ada animasi masuk atau keluar** di kode, jadi panel langsung muncul dan hilang. PRD 5.3 meminta 200–250 ms.

### 4.5 Sheet modifier — `ModifierSheet` (`src/client/components/ModifierSheet.tsx`)

- **Judul sheet:** "Pilih Modifier".
- **Blok info item:** latar washi; berisi MenuImage, nama, "Harga dasar Rp …", dan deskripsi (maksimal 2 baris).
- **Per grup modifier (fieldset):**
  - **Judul grup** + badge **"Wajib"** (pill `#FBE9E4`, teks crimson 10 px bold) atau teks **"Opsional"** (10 px muted).
  - Grup opsional punya pilihan pertama **"Tanpa tambahan"**.
  - **Kartu opsi radio:**
    - kiri: bulatan radio 16 px berwarna vermilion + label,
    - kanan: harga tambahan "+Rp 2.000" atau "Termasuk".
    - Tidak terpilih: `border-warm-border bg-surface`.
    - Terpilih: `border-vermilion bg-[#FBE9E4]`.
- **Stepper jumlah:** lihat 4.7.
- **Footer:**
  - Pesan merah jika item baru habis ("Menu ini baru saja habis. Silakan pilih menu lain.") atau jika validasi gagal ("Lengkapi semua pilihan wajib terlebih dahulu.").
  - Tombol lebar penuh **"Tambah • Rp {harga satuan × jumlah}"**.
  - Tombol **nonaktif** sampai semua grup Wajib terisi, dan juga saat item habis.

### 4.6 Keranjang — `CartDrawer` (`src/client/components/CartDrawer.tsx`) dan `FloatingCartBar`

**FloatingCartBar** (`src/client/components/FloatingCartBar.tsx`)
- Menempel di bawah layar (fixed), lebar maksimal 480 px, dengan safe-area bawah.
- Isi:
  - **lingkaran vermilion 24 px** berisi jumlah item,
  - teks **"Lihat Keranjang"**,
  - di kanan, **total** termasuk PB1 (`grandTotal`). PRD 5.4A menyebut format `{n} item • Rp {subtotal}`.
- Hanya tampil jika keranjang berisi.

**CartDrawer** (memakai BottomSheet)
- **Judul:** "Keranjang" atau "Keranjang • n item".
- **Isi (atas → bawah):**
  1. **Daftar baris item.** Tiap baris berupa kartu `rounded-2xl`:
     - nama (14 px semibold),
     - ringkasan modifier digabung " · " (12 px muted),
     - "Catatan: …" (12 px miring),
     - di kanan, harga baris (bold).
     - Baris bawah: **stepper** (lihat 4.7) dan tombol teks **"+ Catatan"** / **"Ubah catatan"**.
  2. **Editor catatan** (setelah tombol catatan ditekan): label "Catatan untuk {nama}", textarea 2 baris (maksimal 100 karakter, placeholder "Contoh: tanpa daun bawang"), penghitung "n/100", dan tombol "Selesai".
  3. **Konfirmasi hapus** (muncul saat − ditekan pada jumlah 1): "Hapus {nama} dari keranjang?" dengan tombol "Ya, Hapus" (crimson) dan "Batal" (outline).
  4. **Input Nama Panggilan** (lihat 4.8).
  5. **Pemilih metode bayar** (lihat 4.8).
- **Footer:**
  - Rincian **Subtotal**, **PB1 (10%)**, **Total** (angka rata lebar),
  - teks kecil "Harga belum termasuk PB1 10%, sudah ditambahkan di atas.",
  - peringatan merah atau amber (jika ada),
  - tombol **"Bayar • Rp {total}"**.
- **State baris:**
  - **Normal.**
  - **Habis:** kartu ber-border crimson 40% dengan latar `#FDF2F1`; stepper dan tombol catatan **diganti** blok berisi badge "HABIS" (crimson), teks "Menu ini baru saja habis.", dan tombol **"Hapus"** crimson dengan ikon tong sampah.
- **State keranjang:**
  - **Kosong:** ikon 🛒 di kotak 56 px, "Keranjang masih kosong", "Pilih menu favorit Anda, lalu atur jumlah dan catatannya di sini.", dan tombol "Kembali ke Menu".
  - **Ada item habis:** banner merah "Beberapa menu baru saja habis. Hapus baris bertanda merah untuk melanjutkan." dan tombol Bayar nonaktif.
  - **Error lain:** kotak amber berisi pesan server (mis. batas pesanan per meja) atau "Koneksi bermasalah. Silakan coba lagi."
  - **Sedang membuat pesanan:** tombol berteks "Membuat pesanan…", semua isi nonaktif (`fieldset disabled`), dan sheet **tidak bisa ditutup**.
- **Tombol Bayar nonaktif jika:** sedang mengirim, keranjang kosong, nama tidak valid, atau ada baris yang habis.

### 4.7 Stepper jumlah

Ada dua tempat, tampilannya mirip tetapi kodenya terpisah:
- **ModifierSheet:** kartu "Jumlah" + "Maks. 20 per baris". Tombol − dan + berupa lingkaran 44 px berborder; angka 18 px bold di tengah. − nonaktif saat 1, + nonaktif saat 20.
- **CartDrawer:** pill berborder berisi tombol − (44 px), angka 14 px bold, dan tombol + (44 px). + nonaktif saat 20. − pada jumlah 1 membuka konfirmasi hapus, bukan nonaktif.
- Angka diumumkan ke pembaca layar (`aria-live="polite"`).

### 4.8 Input / form

| Input | File | Tampilan | State |
|---|---|---|---|
| Nama Panggilan | `CartDrawer.tsx` | Kartu putih berisi label 14 px semibold, input `rounded-xl bg-washi`, dan teks bantuan "Wajib, 1–30 karakter. Disimpan untuk pesanan berikutnya." | **Error** (setelah input ditinggalkan dalam keadaan tidak valid): border dan teks bantuan crimson, `aria-invalid`. **Fokus:** border vermilion + ring vermilion 20%. Batas 30 karakter. |
| Catatan | `CartDrawer.tsx` | textarea `rounded-xl bg-washi`, tanpa resize | Batas 100 karakter, penghitung n/100 |
| Metode bayar | `CartDrawer.tsx` | 3 kartu radio dalam grid 3 kolom: **QRIS** "Scan QR", **GoPay** "E-wallet", **ShopeePay** "E-wallet". Bulatan radio disembunyikan (`sr-only`), jadi seluruh kartu menjadi area tap. | **Terpilih:** `border-vermilion bg-[#FBE9E4]`; **tidak terpilih:** `border-warm-border bg-surface` (hover washi); **fokus keyboard:** ring ink. Default: QRIS. |
| Radio modifier | `ModifierSheet.tsx` | lihat 4.5 | — |
| PIN Dapur | `KitchenPin.tsx` | Input password, `min-h-12 rounded-2xl bg-washi`, teks 24 px rata tengah dengan jarak antarhuruf lebar. Hanya menerima angka. | nonaktif saat memproses atau terkunci |

### 4.9 Badge status

| Badge | File | Tampilan |
|---|---|---|
| Badge meja "Meja 04" | `MenuHeader.tsx` | pill `border-warm-border bg-surface`, 12 px semibold |
| Badge jumlah keranjang | `FloatingCartBar.tsx` | lingkaran vermilion 24 px, angka putih 12 px bold |
| Pita "HABIS" pada gambar | `MenuImage.tsx` | pita crimson di bawah gambar, 10 px uppercase |
| Badge "HABIS" di keranjang | `CartDrawer.tsx` | pill crimson, teks putih 10 px uppercase |
| Badge "Wajib" | `ModifierSheet.tsx` | pill `#FBE9E4`, teks crimson 10 px bold |
| Chip tag menu | `MenuCard.tsx` | lihat 4.2 |
| Badge "BARU" | `KitchenBoard.tsx` | pill `#FBE9E4`, teks `#B32E19` 12 px extrabold |
| Angka jumlah di judul kolom | `KitchenBoard.tsx` | pill putih, teks muted 14 px |
| Nomor pesanan "KC-4F7A" | `PaymentScreen.tsx`, `OrderTracker.tsx`, `OrderPage.tsx` | teks vermilion 12 px semibold, jarak huruf sangat lebar (`tracking-widest`) |

### 4.10 Timer

| Timer | File | Format | Warna |
|---|---|---|---|
| **Countdown** pembayaran | `PaymentScreen.tsx` | `MM:SS`, 18 px bold, angka rata lebar, diperbarui tiap 250 ms, dihitung dengan jam server | ink; **crimson jika sisa < 120 detik**. Di sebelah kiri ada label "Sisa waktu pembayaran" / "Memeriksa status pembayaran…" |
| **Elapsed** tiket dapur | `KitchenBoard.tsx` | `MM:SS` sejak dibayar, pill 14 px bold, diperbarui tiap 1 detik | **< 5 menit:** latar washi, teks ink. **5–10 menit:** latar `#FBF3E3`, teks `#704C15` (amber). **> 10 menit:** latar `#FDF2F1`, teks crimson. Batas waktu ada di `src/shared/constants.ts` (`KITCHEN_TICKET_WARNING_MS`, `KITCHEN_TICKET_DANGER_MS`). |
| Hitung mundur kunci PIN | `KitchenPin.tsx` | teks "Coba lagi dalam N detik." | muted |

### 4.11 Toast / notifikasi

| Notifikasi | File | Tampilan | Durasi |
|---|---|---|---|
| CartToast sukses | `MenuReady.tsx` | Kotak gelap (`bg-ink`, teks putih), 14 px semibold, `shadow-lg`, rata tengah, di atas bar keranjang | 3 detik |
| CartToast peringatan | `MenuReady.tsx` | latar `#FBF3E3`, teks `#7A5518`, border amber | 3 detik |
| Toast dapur | `KitchenDashboard.tsx` | Kotak `#FDF2F1`, border crimson 30%, teks crimson 14 px semibold, di atas konten (bukan melayang) | 5 detik |
| ConnectionNotice | `OrderShell.tsx` | Kotak `#FBF3E3`, teks `#704C15` 12 px, rata tengah | Selama koneksi masih bermasalah |

### 4.12 Kartu pesanan dapur — `Ticket` (`src/client/components/kitchen/KitchenBoard.tsx`)

- Kartu `rounded-2xl border bg-surface p-4`, dengan aria-label "Pesanan KC-xxxx".
- **Header:**
  - kiri: **"MEJA 04"** (24 px extrabold), nama pelanggan (semibold), "KC-xxxx · n porsi" (12 px muted);
  - kanan: badge **BARU** (jika baru) + **timer Elapsed**.
- **Daftar item** (dibatasi garis atas dan bawah):
  - "2× Nama Menu" (14 px semibold),
  - modifier digabung " · " (12 px muted),
  - **blok catatan menonjol**: `rounded-lg`, border amber, latar `#FBF3E3`, teks `#704C15`, ikon 📝 + "**Catatan:** …". Catatan **tidak dipotong**, dan teks panjang dipecah ke baris baru.
- **Tombol:** tombol aksi hijau melebar (Mulai Masak / Tandai Siap / Sudah Diantar), dan "↩ Kembalikan" hanya di kolom Preparing dan Ready.
- **State:**
  - **Default:** border `warm-border`.
  - **Baru:** border + ring vermilion dan badge BARU.
  - **Menyimpan:** tombol nonaktif dan memudar 50%.

### 4.13 Kolom papan dapur — `KitchenBoard` dan toggle stok

- **Kolom:** `rounded-3xl border bg-[#F4EFE8] p-3`; judul kolom 18 px extrabold ("Waiting" / "Preparing" / "Ready") + pill jumlah; tiket berjarak 12 px.
- **Toggle stok** (`KitchenStock.tsx`):
  - pill `min-h-11`, lebar minimal `min-w-29` (116 px), `role="switch"`.
  - **Available:** latar `#EEF3ED`, teks matcha.
  - **Sold Out:** latar `#FDF2F1`, teks crimson.
  - **Menyimpan:** opacity 60%.

### 4.14 Tracker status — `OrderTracker` (`src/client/components/OrderTracker.tsx`)

- **Stepper** berupa daftar 3 kolom sama lebar. Tiap tahap: kotak `rounded-xl` berisi lingkaran 28 px dan label 12 px semibold.
  - Tahap lewat/aktif: latar `#EEF3ED`, teks matcha, lingkaran matcha dengan teks putih.
  - Tahap belum: latar washi, teks muted, lingkaran `warm-border`.
  - Isi lingkaran: ✓ untuk tahap yang sudah lewat (atau semua tahap saat selesai), angka 1/2/3 untuk lainnya.
- **Pesan selesai:** "Selesai, selamat menikmati 🍜", 14 px semibold matcha, rata tengah.
- **Struk:** daftar dengan garis pemisah, lalu rincian (`dl`).

### 4.15 Lainnya

- **Banner pesanan aktif** (`ActiveOrderBanner.tsx`): link selebar kolom, `min-h-11 rounded-xl`, 12 px semibold.
  - "Menunggu Pembayaran": latar `#FBF3E3`, teks `#704C15`.
  - "Sedang Diproses": latar `#EEF3ED`, teks matcha.
  - Jika lebih dari satu pesanan, tautan membuka pesanan terbaru.
- **Kartu kondisi** (dipakai di L4, L5, L10–L14, L18, L19): kartu `rounded-3xl border bg-surface`, isinya rata tengah: ikon dalam kotak `rounded-2xl` (56–64 px), judul, teks muted, tombol.
- **FetchState** (`KitchenDashboard.tsx`): kartu `rounded-2xl` berisi teks status + tombol outline "Coba Lagi".
- **QR** (`PaymentScreen.tsx`): `QRCodeSVG` 192 px dengan margin 4 modul; atau `<img>` 192×192 `rounded-xl bg-white p-2` dari gateway.
- **Tombol deeplink** "Buka aplikasi {metode}": gaya tombol primer, lebar penuh. Hanya muncul jika gateway mengirim `deeplinkUrl` (mode Midtrans). Tampilan sebenarnya **(perlu dicek)** dengan sandbox Midtrans.

---

## 5. Overlay & Elemen Sementara

| Elemen | Pemicu | Isi | File |
|---|---|---|---|
| **Bottom sheet "Pilih Modifier"** | Tap "Pilih" pada item yang punya modifier | Lihat 4.5 | `ModifierSheet.tsx`, `BottomSheet.tsx` |
| **Bottom sheet Keranjang** | Tap bar keranjang | Lihat 4.6 | `CartDrawer.tsx`, `BottomSheet.tsx` |
| **Konfirmasi hapus baris** (di dalam keranjang, bukan modal terpisah) | Tap − saat jumlah 1 | "Hapus {nama} dari keranjang?" + "Ya, Hapus" / "Batal" | `CartDrawer.tsx` |
| **Editor catatan** (di dalam baris) | Tap "+ Catatan" / "Ubah catatan" | textarea + n/100 + "Selesai" | `CartDrawer.tsx` |
| **CartToast** | Setelah menambah item, mencapai batas, atau item habis saat ditambah | Lihat 4.11 | `MenuReady.tsx` |
| **Toast dapur** | Gagal ubah status/stok, konflik tiket, suara gagal, logout gagal | Lihat 4.11 | `KitchenDashboard.tsx` |
| **Banner pesanan aktif** | Ada pesanan tersimpan yang belum selesai | Lihat 4.15 | `ActiveOrderBanner.tsx` |
| **ConnectionNotice** | 2 kali gagal berturut-turut saat polling | "Koneksi terputus, mencoba lagi…" | `OrderShell.tsx` |
| **Peringatan stok habis** di footer keranjang | Ada baris yang habis (dari polling atau respons 409 saat checkout) | Banner merah | `CartDrawer.tsx` |
| **Sorotan "BARU"** | Tiket baru muncul saat polling | Badge + bingkai vermilion selama 10 detik | `KitchenBoard.tsx`, `useKitchenAlerts.ts` |
| **Nada suara** | Tiket baru dan toggle Suara aktif | Nada 740 Hz ±0,22 detik, satu kali per gelombang tiket baru | `useKitchenAlerts.ts` |
| **Skeleton menu** | Menu pertama kali dimuat | Lihat L3 | `MenuLoading.tsx` |
| **Teks status memuat** | Memuat pesanan, sesi dapur, antrean, stok, mode demo | Teks saja (tanpa skeleton) | `OrderPage.tsx`, `KitchenPage.tsx`, `KitchenDashboard.tsx`, `PaymentScreen.tsx` |
| **Judul tab browser** | Selama dashboard dapur terbuka | `(n) Koku Kitchen` | `KitchenDashboard.tsx` |

Tidak ada modal tengah layar, dialog konfirmasi terpisah, atau tooltip khusus di kode. Satu-satunya tooltip adalah atribut `title` pada tombol "Habis".

---

## 6. Design Token (nilai yang dipakai sekarang)

**Tempat definisi:**
- `src/client/index.css`, blok `@theme` (Tailwind v4). **Tidak ada file `tailwind.config`.**
- Font dimuat di `src/client/main.tsx` (`@fontsource-variable/plus-jakarta-sans`).
- Ukuran, spasi, dan radius memakai **skala bawaan Tailwind v4**.
- Banyak warna tambahan ditulis langsung di class komponen (hardcoded, `bg-[#…]`).
- Warna tema browser ada di `index.html` (`theme-color #FAF8F5`).

### 6.1 Warna

**Token resmi** (`src/client/index.css`):

| Nama token | Hex | Pemakaian |
|---|---|---|
| `washi` | `#FAF8F5` | Latar halaman, latar input, header (95% opaque), tahap tracker yang belum aktif |
| `surface` | `#FFFFFF` | Kartu, sheet, pill tidak aktif |
| `ink` | `#1C1B1A` | Teks utama, tab kategori aktif, bar keranjang, toast sukses, tab dapur terpilih; latar gelap sheet (45%) |
| `muted` | `#6B655C` | Teks sekunder, deskripsi, label, teks tombol nonaktif |
| `warm-border` | `#EAE5DC` | Garis kartu dan pemisah, latar tombol nonaktif, skeleton |
| `vermilion` | `#D9381E` | Tombol utama (CTA), nomor pesanan, opsi terpilih, bingkai tiket baru, badge jumlah keranjang |
| `matcha` | `#3B5E47` | Sukses: tombol aksi tiket, tracker, "Available", banner "Sedang Diproses", tombol demo staff |
| `amber-warning` | `#B7791F` | Border peringatan (30–40%) |
| `crimson` | `#B42318` | Error, "Habis", Sold Out, timer > 10 menit, hitung mundur < 2 menit, badge Wajib, teks kecil branding |

**Warna yang ditulis langsung di komponen (hardcoded):**

| Hex | Peran | Contoh pemakaian |
|---|---|---|
| `#BF2F18` | Hover vermilion | Semua tombol primer |
| `#BB311C` | Vermilion gelap | Tombol "Masuk" PIN |
| `#B32E19` | Teks vermilion gelap | "Koku Caffe · Staf", teks badge "BARU" |
| `#971D14` | Hover crimson | Tombol Hapus |
| `#FBE9E4` | Vermilion lembut | Opsi/metode bayar terpilih, badge Wajib, latar BARU, tag Best Seller/Spicy, ikon error L5, hover tombol teks |
| `#FDF2F1` | Crimson lembut | Baris keranjang habis, banner habis, Sold Out, timer > 10 menit, toast dapur, ikon L8/L9/L19 |
| `#FBF3E3` | Amber lembut | ConnectionNotice, toast peringatan, banner Menunggu Pembayaran, panel demo, timer 5–10 menit, blok catatan tiket |
| `#704C15` | Teks amber gelap | ConnectionNotice, banner pending, judul panel demo, timer 5–10 menit, catatan tiket |
| `#7A5518` | Teks amber | Toast peringatan, pesan checkout, tag New |
| `#EEF3ED` | Matcha lembut | Banner Sedang Diproses, tahap tracker, Available, Suara aktif |
| `#F4EFE8` | Latar kolom Kanban | KitchenBoard |
| `#F4E3D7` / `#8A4B2F` | Placeholder donburi | Juga logo "KC" di Landing dan ikon L4 |
| `#E6EFE4` / `#3B5E47` | Placeholder ramen | — |
| `#F3EAD7` / `#8A6A2F` | Placeholder sides | — |
| `#E3EDE6` / `#2F5A45` | Placeholder drinks | — |
| `#F1EDE6` / `#6B655C` | Placeholder kategori lain | — |
| `#8F2412`, `#2F4A39`, `#E7F0E8`, `#F6EEDC` | Warna tag menu | Lihat 4.2 |

**Ringkasan warna timer:**
- Countdown pembayaran: ink, lalu crimson saat sisa < 2 menit.
- Elapsed dapur: ink/washi, lalu amber (`#704C15` di atas `#FBF3E3`) mulai 5 menit, lalu crimson di atas `#FDF2F1` setelah 10 menit.

### 6.2 Tipografi

- **Font:** Plus Jakarta Sans Variable. Cadangan (fallback): Plus Jakarta Sans, Inter, system-ui, sans-serif (`src/client/index.css`).
- **Ukuran** (skala Tailwind, dalam ukuran / line-height):

| Ukuran | Nilai | Contoh pemakaian |
|---|---|---|
| 10 px | custom `text-[10px]` | eyebrow "Modern Japanese Cafe", tag, badge Wajib, pita HABIS |
| 11 px | custom | teks bantuan nama, catatan PB1, penghitung catatan |
| 12 px | `text-xs` (12/16) | label kecil, modifier, banner, nomor pesanan |
| 13 px | custom | deskripsi menu |
| 14 px | `text-sm` (14/20) | teks umum, tombol |
| 15 px | custom | nama dan harga di kartu menu |
| 16 px | `text-base` (16/24) | nama item di sheet, Total |
| 18 px | `text-lg` (18/28) | judul section, judul sheet, countdown |
| 20 px | `text-xl` (20/28) | judul header, judul layar kondisi |
| 24 px | `text-2xl` (24/32) | "MEJA 04", judul PIN/404, input PIN |
| 30 px | `text-3xl` (30/36) | nominal pembayaran |
| 36 px | `text-4xl` (36/40) | judul Landing |

- **Bobot:** medium 500, semibold 600, bold 700, extrabold 800 (dapur dan nominal).
- **Line-height tambahan:**
  - `leading-tight` (1.25): nama menu.
  - `leading-snug` (1.375): deskripsi, modifier.
  - `leading-relaxed` (1.625): paragraf layar kondisi.
- **Jarak antarhuruf (tracking):**
  - `tracking-tight` (-0.025em): judul.
  - `tracking-[0.18em]` / `[0.16em]`: eyebrow huruf kapital.
  - `tracking-wide` / `wider` / `widest`: badge, nomor pesanan, input PIN.
- **Angka:** harga dan timer memakai `tabular-nums` (lebar angka seragam supaya tidak bergeser saat berubah).
- **Format uang:** `Intl.NumberFormat('id-ID', IDR, tanpa desimal)`, contohnya "Rp 44.000". Waktu memakai format "medium date + short time" ditambah "WIB" (`src/client/lib/format.ts`).

### 6.3 Spasi, radius, bayangan, area sentuh

- **Spasi** (skala Tailwind, 1 unit = 4 px):
  - padding halaman pelanggan 16 px (`px-4`); Landing dan layar kondisi 24 px (`px-6`);
  - padding kartu 12 px (MenuCard), 16 px (tiket, stok), 20 px (kartu pesanan), 24–32 px (layar kondisi);
  - jarak antar kartu menu 12 px, antar kartu halaman pesanan 16 px, antar section kategori 24 px.
- **Lebar konten:** pelanggan maksimal **480 px**; kartu kondisi maksimal **384 px** (`max-w-sm`); dapur maksimal **1440 px**.
- **Radius:**

| Class | Nilai | Pemakaian |
|---|---|---|
| `rounded` | 4 px | garis skeleton |
| `rounded-lg` | 8 px | blok catatan tiket |
| `rounded-xl` | 12 px | input, opsi radio, banner, toast, tahap tracker |
| `rounded-2xl` | 16 px | kartu menu, gambar, tiket, bar keranjang, keypad |
| `rounded-3xl` | 24 px | kartu halaman, kolom Kanban, sheet (sudut atas) |
| `rounded-full` | pill / lingkaran | semua tombol, tab, badge |

- **Bayangan:** `shadow-sm` (kartu menu), `shadow-lg` (toast), `shadow-xl` (bar keranjang), `shadow-2xl` (bottom sheet). Komponen lain tanpa bayangan, hanya border.
- **Lapisan (z-index):**
  - header menu, bar keranjang, toast: `z-30`;
  - bottom sheet: `z-40`;
  - header dapur: `z-10`.
- **Area sentuh minimum:**
  - tombol pada umumnya `min-h-11` / `size-11` = **44 px**;
  - tombol CTA `min-h-12` = 48 px;
  - keypad PIN `min-h-14` = 56 px.
  - Bulatan radio di sheet modifier hanya 16 px, tetapi seluruh kartu label bisa di-tap.

### 6.4 Ikon

- **Tidak ada library ikon.**
- **3 ikon SVG buatan sendiri** (garis 1,8–2 px, `currentColor`):
  - QrOffIcon (`src/client/pages/MenuPage.tsx`),
  - CloseIcon (`src/client/components/BottomSheet.tsx`),
  - TrashIcon (`src/client/components/CartDrawer.tsx`).
- **Emoji dan karakter teks** yang dipakai sebagai ikon: 🍽️ (menu kosong), 🛒 (keranjang kosong), 🍜 (pesan selesai), 🔔 (Suara), 📝 (catatan tiket), ◷ (kedaluwarsa), ! (error), ⌫ (hapus digit), ✓ (tahap selesai), ↩ (Kembalikan), → (banner), − dan + (stepper), × (jumlah item).
  - Tampilan emoji bergantung pada sistem operasi **(perlu dicek)** di perangkat target.
- **Favicon:** `public/favicon.svg`, kotak vermilion `#D9381E` dengan bentuk huruf "K" putih di atas latar washi.

### 6.5 Gambar

- **Rasio 1:1, 88×88 px**, `object-cover`, sudut 16 px, atribut `width`/`height` ditulis supaya layout tidak bergeser (`MenuImage.tsx`).
- **Placeholder:** kotak warna per kategori + inisial (lihat 4.2b).
- **Ketersediaan gambar:** folder `public/images/menu/` saat ini **hanya berisi `.gitkeep`**. Script seed (`scripts/seed.ts`, fungsi `imageUrlFor`) hanya mengisi `imageUrl` jika file `.webp` ada, sehingga menurut kode semua menu saat ini tampil sebagai **placeholder**. Isi database di server online **(perlu dicek)**.
- **QR:** 192×192 px.

### 6.6 Animasi / transisi

| Animasi | Durasi | File |
|---|---|---|
| `transition-colors` (hover/aktif tombol, tab, opsi) | 150 ms (bawaan Tailwind) | banyak komponen |
| Bottom sheet kembali ke posisi setelah digeser | 200 ms (`duration-200`) | `BottomSheet.tsx` |
| Bar keranjang mengecil saat ditekan (`active:scale-[0.99]`) | 150 ms (bawaan) | `FloatingCartBar.tsx` |
| Skeleton berdenyut (`animate-pulse`) | ±2 detik per siklus (bawaan) | `MenuLoading.tsx`, `MenuHeader.tsx` |
| Scroll halus (tab kategori, `html { scroll-behavior: smooth }`) | bawaan browser | `CategoryTabs.tsx`, `index.css` |
| Blur di belakang header dan latar sheet | — | `MenuHeader.tsx`, `BottomSheet.tsx`, `KitchenDashboard.tsx` |

**Tidak ada** animasi masuk/keluar untuk sheet, toast, banner, atau sorotan BARU. Semuanya langsung muncul dan hilang.

**Reduced-motion:** scroll halus dimatikan (`index.css`, `CategoryTabs.tsx`) dan skeleton berhenti berdenyut (`motion-reduce:animate-none`).

---

## 7. Teks (Copy) Penting

Teks yang diawali "server:" berasal dari pesan error API di `src/worker/` dan ditampilkan apa adanya oleh UI.

### Global
- 404: "Koku Caffe", "Halaman tidak ditemukan", "Alamat ini tidak tersedia. Silakan kembali ke halaman awal.", tombol "Kembali ke Awal" (`App.tsx`)
- Error aplikasi: "Aplikasi belum bisa ditampilkan", "Terjadi kesalahan tak terduga. Muat ulang halaman untuk melanjutkan.", tombol "Muat Ulang" (`AppErrorBoundary.tsx`)
- Judul tab browser: "Koku Caffe" (`index.html`)
- Pesan cadangan jika server tidak memberi pesan: "Permintaan gagal. Silakan coba lagi." (`src/client/lib/api.ts`)

### Landing (`LandingPage.tsx`)
"Modern Japanese Cafe", "Koku Caffe", "Pesan langsung dari meja Anda. Pindai kode QR di meja untuk melihat menu dan memesan.", "KC", "Mencoba aplikasi?", "Gunakan meja demo yang tersedia.", "Lihat Menu Meja 04 (Demo)", "Koku Caffe · Meja mandiri"

### Menu (`MenuPage.tsx`, `MenuReady.tsx`, `MenuHeader.tsx`, `MenuCard.tsx`, `MenuImage.tsx`)
- Header: "Modern Japanese Cafe", "Koku Caffe", "Meja {nomor}"
- Kode meja tidak valid: "Meja tidak dikenali", "Kode meja tidak valid atau tidak aktif. Silakan pindai ulang kode di meja Anda.", "Masuk sebagai Meja 04 (Demo)"
- Gagal: "Menu gagal dimuat", "Periksa koneksi internet Anda, lalu coba muat ulang menu.", "Coba Lagi"
- Kosong: "Menu belum tersedia", "Belum ada menu yang bisa dipesan saat ini. Silakan coba lagi atau panggil staf.", "Coba Lagi"
- Kartu: "+", "Pilih", "Habis", "HABIS" (pita), tooltip "Menu sedang habis dan tidak bisa ditambahkan"
- Toast:
  - "{nama} ditambahkan ke keranjang."
  - "{n}× {nama} ditambahkan ke keranjang."
  - "Maksimal 15 baris per pesanan. Hapus satu baris dulu."
  - "Jumlah maksimal 20 per baris."
  - "Menu ini baru saja habis. Silakan pilih menu lain."
- Banner: "{n} Pesanan Menunggu Pembayaran • Bayar Sekarang →", "{n} Pesanan Sedang Diproses • Lihat Status →", "Koneksi terputus, mencoba lagi…"
- Bar keranjang: "Lihat Keranjang", "{jumlah}", "Rp {total}"

### Sheet modifier (`ModifierSheet.tsx`)
"Pilih Modifier", "Harga dasar Rp …", "Wajib", "Opsional", "Tanpa tambahan", "+Rp …" / "Termasuk", "Jumlah", "Maks. 20 per baris", "Tambah • Rp …", "Lengkapi semua pilihan wajib terlebih dahulu.", "Menu ini baru saja habis. Silakan pilih menu lain."

### Keranjang (`CartDrawer.tsx`)
- "Keranjang" / "Keranjang • {n} item"
- Kosong: "Keranjang masih kosong", "Pilih menu favorit Anda, lalu atur jumlah dan catatannya di sini.", "Kembali ke Menu"
- Baris: "Catatan: …", "+ Catatan" / "Ubah catatan", "Catatan untuk {nama}", placeholder "Contoh: tanpa daun bawang", "{n}/100", "Selesai", "Hapus {nama} dari keranjang?", "Ya, Hapus", "Batal"
- Baris habis: "Habis", "Menu ini baru saja habis.", "Hapus"
- Form: "Nama Panggilan", placeholder "Contoh: Raka", "Wajib, 1–30 karakter. Disimpan untuk pesanan berikutnya.", "Metode Bayar", "QRIS"/"Scan QR", "GoPay"/"E-wallet", "ShopeePay"/"E-wallet"
- Footer: "Subtotal", "PB1 (10%)", "Total", "Harga belum termasuk PB1 10%, sudah ditambahkan di atas.", "Beberapa menu baru saja habis. Hapus baris bertanda merah untuk melanjutkan.", "Bayar • Rp …", "Membuat pesanan…", "Koneksi bermasalah. Silakan coba lagi."
- Dari server (`src/worker/services/orderService.ts`): "Terlalu banyak pesanan menunggu pembayaran di meja ini. Selesaikan atau tunggu hingga kedaluwarsa.", "Kode meja tidak valid atau tidak aktif.", "Menu tidak ditemukan.", "Pilihan modifier tidak valid."; dari `src/worker/routes/orders.ts`: "Data pesanan tidak valid.", "Pesanan belum bisa dibuat. Silakan coba lagi."

### Payment Screen (`PaymentScreen.tsx`)
- "KC-xxxx", "Menunggu Pembayaran", "Rp …", "{metode} · Metode terkunci"
- "Sisa waktu pembayaran" / "Memeriksa status pembayaran…", "MM:SS"
- "Kode QR simulasi {metode}" (label QR), "Buka aplikasi {metode}"
- "QR simulasi · tidak untuk pembayaran sungguhan", "Simulasi e-wallet", "Pindai atau buka aplikasi untuk menyelesaikan pembayaran.", "Kode pembayaran tidak tersedia."
- "Memeriksa mode demo…", "Mode demo gagal diperiksa", "Panel simulasi mungkin tidak muncul. Periksa koneksi lalu coba lagi.", "Coba Lagi"
- "SANDBOX / PORTFOLIO DEMO MODE", "Simulasikan Pembayaran Berhasil", "Memproses simulasi…", "Simulasi belum bisa dilakukan. Coba lagi."
- Dari server (`src/worker/services/orderPayment.ts`): "Waktu pembayaran sudah habis.", "Pesanan sudah tidak menunggu pembayaran."

### Halaman pesanan (`OrderPage.tsx`, `OrderTracker.tsx`)
- "Memuat pesanan…", "Pesanan gagal dimuat", "Coba Lagi"
- "Pesanan tidak ditemukan", "Periksa kembali tautan pesanan Anda.", "Kembali ke Awal"
- "Pembayaran Kedaluwarsa", "Waktu pembayaran habis", "Buat Ulang Pesanan"
- "Pembayaran Gagal", "Pembayaran gagal. Anda dapat kembali ke menu untuk mencoba lagi.", "Coba Pesan Lagi"
- Tracker: "KC-xxxx • Meja 04", "Status Pesanan", "Pesanan Diterima", "Sedang Dimasak", "Siap Diantar", "Selesai, selamat menikmati 🍜"
- Struk: "Struk Digital", "{n}× {nama}", "{grup}: {opsi} (+Rp …)", "Catatan: …", "Subtotal", "PB1 (10%)", "Total", "Metode Bayar", "Waktu Bayar", "… WIB", "Pesan Lagi"

### Dapur (`KitchenPage.tsx`, `KitchenPin.tsx`, `KitchenDashboard.tsx`, `KitchenBoard.tsx`, `KitchenStock.tsx`)
- Sesi: "Koku Kitchen", "Memeriksa sesi staf…", "Sesi staf gagal diperiksa.", "Coba Lagi"
- PIN: "Koku Caffe · Staf", "Koku Kitchen", "PIN Dapur", "1"–"9", "0", "Bersihkan", "⌫", "Masuk", "Memproses…", "Masuk Mode Demo Staff", "Coba lagi dalam {n} detik.", "Koneksi bermasalah. Silakan coba lagi."
  - Dari server (`src/worker/routes/kitchenAuth.ts`): "PIN salah.", "Terlalu banyak percobaan PIN. Coba lagi sebentar.", "Konfigurasi login dapur belum aman.", "Login dapur belum bisa diproses. Silakan coba lagi."
- Header: "Antrean Pesanan", "Stok Menu", "🔔 Suara", "Keluar"
- Papan: "Waiting", "Preparing", "Ready", "MEJA {nomor}", "KC-xxxx · {n} porsi", "BARU", "{n}× {nama}", "📝 Catatan: …", "Mulai Masak", "Tandai Siap", "Sudah Diantar", "↩ Kembalikan", "Belum ada pesanan. Pesanan yang sudah dibayar akan muncul di sini."
- Stok: "Available", "Sold Out", "Belum ada menu. Tambahkan menu lewat seed untuk melihat daftar stok."
- Memuat/gagal: "Memuat antrean…", "Antrean gagal dimuat.", "Memuat stok menu…", "Stok menu gagal dimuat.", "Coba Lagi"
- Toast: "Tiket sudah diperbarui.", "Status belum berhasil diubah.", "Stok belum berhasil diubah.", "Suara tidak dapat diaktifkan di browser ini.", "Belum berhasil keluar. Coba lagi."
  - Dari server (`src/worker/routes/kitchen.ts`, `src/worker/middleware/requireStaff.ts`): "Perubahan status tidak diizinkan.", "Pesanan belum dibayar.", "Pesanan tidak ditemukan.", "Data dapur tidak valid.", "Data dapur belum bisa diproses. Silakan coba lagi.", "Sesi staf tidak ada atau sudah kedaluwarsa."
- Judul tab browser: "({n}) Koku Kitchen"

---

## 8. Catatan Aksesibilitas yang Sudah Ada

- **Bahasa halaman:** `<html lang="id">` (`index.html`).
- **Fokus keyboard:**
  - hampir semua tombol dan link punya cincin fokus `focus-visible:ring-2 ring-ink` (vermilion pada bar keranjang, crimson pada tombol Hapus), terlihat hanya saat memakai keyboard;
  - kartu metode bayar memakai `has-[:focus-visible]:ring-2`.
- **Bottom sheet:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby` ke judul. Fokus otomatis ke elemen pertama, Tab berputar di dalam sheet (focus trap), Escape menutup, dan fokus kembali ke tombol pemicu (`BottomSheet.tsx`).
- **Label tombol untuk pembaca layar** (`aria-label`):
  - "Tutup", "Tambah {nama}" / "Pilih {nama}" / "{nama} sedang habis",
  - "Kurangi jumlah" / "Tambah jumlah" (dan versi "… {nama}" di keranjang),
  - "Hapus digit terakhir",
  - "Ketersediaan {nama}" (toggle stok),
  - "Waktu sejak dibayar" (timer tiket),
  - "Pesanan {KC-xxxx}" (tiket),
  - "Pembayaran {metode}",
  - "Kategori menu" (nav), "Tampilan dapur" (nav), "Tahap pesanan" (stepper), "Keypad PIN".
- **Role khusus:**
  - `role="timer"` (countdown, elapsed),
  - `role="switch"` + `aria-checked` (stok),
  - `aria-pressed` (tab dapur, tombol Suara),
  - `aria-current` (tab kategori aktif, tahap tracker),
  - `role="alert"` (error, peringatan stok, toast dapur),
  - `role="status"` (toast keranjang, ConnectionNotice, teks memuat),
  - `aria-busy` (skeleton, kartu memuat, tombol Bayar),
  - `aria-live="polite"` (angka stepper),
  - `aria-invalid` + `aria-describedby` (input nama).
- **Elemen dekoratif disembunyikan** dari pembaca layar (`aria-hidden`): ikon SVG, emoji 🔔 📝 🍽️, pegangan sheet, lingkaran stepper tracker.
- **Placeholder gambar:** `role="img"` dengan label "Gambar {nama} belum tersedia". Gambar asli memakai `alt` berisi nama menu. QR memakai `title` "Kode QR …".
- **Ukuran sentuh:** tombol minimal 44 px (`min-h-11`, `size-11`), CTA 48 px, keypad 56 px.
- **Reduced-motion:** scroll halus dimatikan dan skeleton tidak berdenyut.
- **Kontras:** Lighthouse mobile untuk `/menu` mencatat skor Accessibility 95 dan 100 (`tmp/lighthouse-menu.json`, `tmp/lighthouse-menu-4.json`). Kontras halaman dapur dan halaman pesanan belum pernah diukur **(perlu dicek)**.
- **Hal yang perlu diketahui desainer:**
  - Tab dapur memakai tombol `aria-pressed`, bukan pola `tablist`.
  - Toast tidak punya tombol tutup.
  - Teks 10 px dipakai di beberapa badge.

---

## 9. Saran Struktur Figma

### 9.1 Daftar Page
1. **00 — Cover & Catatan** (link ke dokumen ini, status desain)
2. **01 — Foundations** (warna, tipografi, spasi, radius, bayangan, ikon, grid)
3. **02 — Components** (semua komponen + variant)
4. **03 — Pelanggan: Menu & Keranjang**
5. **04 — Pelanggan: Pembayaran & Status**
6. **05 — Dapur**
7. **06 — Sistem & Error** (404, error aplikasi, layar kondisi)
8. **07 — Flows / Prototype** (alur Bagian 2)

### 9.2 Frame per layar

**Ukuran:**
- **Pelanggan:** **390 × 844** (mobile). Konten di kode maksimal 480 px, jadi di 390 px konten memenuhi lebar layar dengan padding 16 px. Opsional: satu frame **1440 × 900** untuk menunjukkan kolom 480 px di tengah desktop.
- **Dapur:** **1024 × 768** (target PRD, breakpoint `lg`) dan **1440 × 900** (lebar maksimal konten). Opsional: **768 × 1024** (mulai 3 kolom di `md`) dan **390 px** (kolom ditumpuk) untuk menunjukkan perilaku di layar sempit.

**Pelanggan (390 px):**

| Frame | Isi |
|---|---|
| Landing | L1 |
| Menu / Default | Banner tidak ada, keranjang kosong |
| Menu / Dengan keranjang | Bar keranjang muncul |
| Menu / Scroll ke kategori lain | Tab aktif berganti |
| Menu / Item habis | Kartu sold-out |
| Menu / Banner Menunggu Pembayaran | — |
| Menu / Banner Sedang Diproses | — |
| Menu / Offline | ConnectionNotice |
| Menu / Toast sukses, Menu / Toast peringatan | — |
| Menu / Memuat (skeleton) | L3 |
| Menu / Kosong | — |
| Menu / Gagal dimuat | L5 |
| Menu / Kode meja tidak valid | dua versi: dengan dan tanpa tombol demo |
| Sheet Modifier / Belum lengkap | Tambah nonaktif |
| Sheet Modifier / Lengkap | Tambah aktif, dengan grup opsional |
| Sheet Modifier / Item habis | — |
| Keranjang / Kosong | — |
| Keranjang / Berisi | — |
| Keranjang / Edit catatan | — |
| Keranjang / Konfirmasi hapus | — |
| Keranjang / Nama tidak valid | — |
| Keranjang / Item habis | Banner merah + Bayar nonaktif |
| Keranjang / Error umum | Kotak amber |
| Keranjang / Membuat pesanan | — |
| Payment / QRIS mock (demo) | — |
| Payment / GoPay mock | — |
| Payment / < 2 menit | Countdown merah |
| Payment / 00:00 memeriksa | — |
| Payment / Memproses simulasi | — |
| Payment / Midtrans QR + deeplink | — |
| Payment / Tanpa mode demo | — |
| Payment / Config gagal | — |
| Kedaluwarsa | L8 |
| Gagal | L9 |
| Tracker / Diterima, Tracker / Dimasak, Tracker / Siap, Tracker / Selesai | — |
| Tracker / Offline | — |
| Pesanan / Memuat, Pesanan / Gagal dimuat, Pesanan tidak ditemukan | — |

**Dapur (1024 dan 1440):**

| Frame | Isi |
|---|---|
| Sesi / Memeriksa, Sesi / Gagal | L13, L14 |
| PIN / Kosong | — |
| PIN / Terisi | — |
| PIN / Salah | — |
| PIN / Terkunci | — |
| PIN / Memproses | — |
| PIN / Dengan tombol demo | — |
| Antrean / Kosong | — |
| Antrean / Normal | Tiket di 3 kolom, timer < 5, 5–10, > 10 menit |
| Antrean / Tiket BARU + Suara aktif | — |
| Antrean / Menyimpan | — |
| Antrean / Toast konflik | — |
| Antrean / Offline | — |
| Antrean / Gagal dimuat | — |
| Stok / Normal | Campuran Available dan Sold Out |
| Stok / Menyimpan | — |
| Stok / Toast gagal | — |
| Stok / Kosong | — |

**Sistem:** 404, Error aplikasi.

### 9.3 Komponen dan variant property

| Komponen Figma | Variant property yang disarankan |
|---|---|
| Button | `type` = primary / secondary / destructive / text / icon / kitchen-action / kitchen-outline / keypad; `state` = default / hover / pressed / focus / disabled / loading; `size` = 44 / 48 / 56 |
| CategoryTab (pill) | `state` = active / inactive / hover / focus |
| MenuCard | `modifier` = none ("+") / has ("Pilih"); `availability` = available / sold-out; `image` = photo / placeholder; `tags` = 0 / 1 / 2 |
| MenuImage | `category` = donburi / ramen / sides / drinks / other; `type` = photo / placeholder; `availability` = available / sold-out |
| Tag chip | `tag` = Best Seller / Spicy / No Pork / Vegetarian / New / other |
| MenuHeader | `badge` = with table / without / loading; `tabs` = yes / no |
| BottomSheet | `footer` = yes / no; `content` = scroll / short |
| ModifierOption (radio card) | `selected` = true / false; `price` = extra / included; `kind` = option / "Tanpa tambahan" |
| ModifierGroup header | `required` = Wajib / Opsional |
| QuantityStepper | `context` = sheet / cart; `min` = true / false; `max` = true / false |
| CartLine | `state` = normal / editing-notes / confirm-remove / unavailable; `notes` = yes / no; `modifiers` = yes / no |
| PaymentMethodCard | `method` = QRIS / GoPay / ShopeePay; `selected` = true / false; `focus` |
| TextField | `type` = text / textarea / pin; `state` = default / focus / error / disabled |
| FloatingCartBar | `state` = default / pressed |
| ActiveOrderBanner | `type` = awaiting-payment / processing |
| ConnectionNotice | (satu varian) |
| Toast | `context` = customer / kitchen; `tone` = success / warning / error |
| Countdown | `state` = normal / danger (< 2 menit) / checking (00:00) |
| ElapsedTimer | `level` = normal (< 5) / warning (5–10) / danger (> 10) |
| Badge | `type` = table / cart-count / habis-ribbon / habis-pill / wajib / baru / column-count / order-number |
| TrackerStep | `state` = done / active / upcoming |
| OrderTracker stepper | `stage` = received / cooking / ready / completed |
| KitchenTicket | `column` = waiting / preparing / ready; `new` = true / false; `busy` = true / false; `notes` = yes / no |
| KanbanColumn | `status` = Waiting / Preparing / Ready; `empty` = true / false |
| StockToggle | `state` = available / sold-out / saving |
| KitchenHeader | `tab` = orders / stock; `sound` = on / off |
| StateCard (kartu kondisi) | `icon` = qr-off / error / expired / none; `action` = yes / no |
| Skeleton | `type` = menu-card / tab / header-badge / line |

---

## 10. Yang Tidak Boleh Terputus Saat Didesain Ulang

### 10.1 Elemen UI yang terikat pada fungsi

| Elemen | Aturan yang harus tetap ada | File |
|---|---|---|
| Tombol **"Tambah • Rp …"** di sheet modifier | **Nonaktif** sampai semua grup **Wajib** terpilih (mis. "Level Pedas", "Suhu"). Harga di tombol = (harga dasar + tambahan) × jumlah. Grup opsional harus punya pilihan "Tanpa tambahan". Satu grup = pilih satu (radio). | `ModifierSheet.tsx`, `scripts/seed.ts` (grup `required`) |
| Tombol kartu **"+" vs "Pilih"** | "+" langsung menambah item; "Pilih" membuka sheet. Ditentukan dari ada tidaknya modifier. | `MenuCard.tsx`, `MenuReady.tsx` |
| Kartu **sold-out** | Tombol harus nonaktif dan berlabel "Habis". Gambar pudar. Item tidak boleh bisa ditambahkan. | `MenuCard.tsx`, `MenuImage.tsx` |
| Baris keranjang | Satu baris = menu + kombinasi modifier yang sama. Modifier sama menaikkan jumlah; modifier berbeda membuat baris baru. Maksimal 15 baris, jumlah 1–20 per baris. − pada jumlah 1 harus meminta konfirmasi. | `cartStore.ts`, `CartDrawer.tsx` |
| Catatan | Maksimal 100 karakter dan harus terlihat di tiket dapur. | `CartDrawer.tsx`, `KitchenBoard.tsx` |
| Nama Panggilan | Wajib, 1–30 karakter, tanpa karakter kontrol. Disimpan untuk pesanan berikutnya. | `CartDrawer.tsx`, `customerName.ts` |
| Rincian harga | Subtotal, PB1 (10%), Total harus memakai perhitungan yang sama dengan server. | `CartDrawer.tsx`, `src/shared/pricing.ts` |
| Tombol **Bayar** | Langsung nonaktif + "Membuat pesanan…" saat ditekan (mencegah pesanan ganda). Nonaktif jika nama tidak valid atau ada baris habis. Sheet tidak bisa ditutup saat proses berjalan. | `CartDrawer.tsx` |
| Baris **habis** di keranjang | Wajib ditandai merah + tombol Hapus, dan Bayar nonaktif sampai baris dihapus. | `CartDrawer.tsx` |
| **Metode bayar** | Dipilih di keranjang. Di layar bayar hanya **ditampilkan** ("{metode} · Metode terkunci"), tanpa tombol ganti. | `CartDrawer.tsx`, `PaymentScreen.tsx` |
| **Countdown** | Format MM:SS dari jam server. **Merah saat < 2 menit.** Tampilan akhir mengikuti status server. | `PaymentScreen.tsx`, `serverClock.ts` |
| **Panel demo** | Hanya muncul jika `demoMode === true`. Tombol nonaktif saat memproses. | `PaymentScreen.tsx` |
| Kedaluwarsa | "Buat Ulang Pesanan" harus kembali ke menu meja yang sama dengan keranjang utuh. | `OrderPage.tsx` |
| **Stepper tracker** | 3 tahap dengan label persis seperti tabel PRD 4.5: Pesanan Diterima, Sedang Dimasak, Siap Diantar. Status selesai menampilkan "Selesai, selamat menikmati 🍜". | `OrderTracker.tsx` |
| Banner pesanan aktif | Dua jenis (menunggu bayar, sedang diproses). Tautannya menuju pesanan terbaru. | `ActiveOrderBanner.tsx` |
| **Timer tiket dapur** | **Warna berubah di menit 5 (amber) dan menit 10 (merah).** Batas waktunya diambil dari konstanta. | `KitchenBoard.tsx`, `src/shared/constants.ts` |
| Tombol aksi tiket | Urutan **Mulai Masak → Tandai Siap → Sudah Diantar**, satu tombol utama per kolom. **"Sudah Diantar" menghilangkan tiket dari papan.** "↩ Kembalikan" hanya di Preparing dan Ready. | `KitchenBoard.tsx` |
| Kolom Kanban | Tepat 3 kolom: Waiting, Preparing, Ready, dengan jumlah tiket di judul. Urutan tiket paling lama di atas. | `KitchenBoard.tsx` |
| Info tiket | MEJA (besar), nama panggilan, nomor pesanan, timer, item + modifier, dan catatan menonjol yang tidak dipotong. | `KitchenBoard.tsx` |
| Sorotan **BARU** + nada | Sorotan 10 detik. Nada hanya berbunyi jika toggle Suara aktif. Suara **default mati** dan harus diaktifkan lewat klik pengguna (aturan autoplay browser). | `useKitchenAlerts.ts` |
| Judul tab browser | `({jumlah Waiting}) Koku Kitchen` | `KitchenDashboard.tsx` |
| Toggle stok | Berubah langsung saat ditekan, kembali ke nilai awal jika server gagal. Teks "Available" / "Sold Out". | `KitchenStock.tsx`, `KitchenDashboard.tsx` |
| Layar PIN | Input berupa titik (password), keypad angka, pesan PIN salah, dan hitung mundur saat terkunci. Tombol demo hanya muncul saat `demoMode`. | `KitchenPin.tsx` |
| Pemberitahuan offline | Muncul setelah 2 kegagalan berturut-turut. Data terakhir tetap tampil. | `polling.ts`, `OrderShell.tsx` |

### 10.2 Elemen yang dipakai oleh tes otomatis

Kode ini **tidak memakai `data-testid`**. Tes UI (`src/client/orderFlow.test.ts`, `src/client/kitchenFlow.test.ts`) mencari elemen lewat **role** (jenis elemen untuk pembaca layar, mis. tombol, link, dialog) dan **teks atau label persis**. Jika teks, role, atau label di bawah ini diubah, tes akan gagal.

**Pelanggan** (`src/client/orderFlow.test.ts`):
- Tombol "**Lihat Keranjang**".
- Keranjang harus ber-`role="dialog"`, ditutup dengan tombol "**Tutup**" dan tombol Escape.
- Input berlabel "**Nama Panggilan**".
- Radio metode bayar yang nama aksesibelnya mengandung "**GoPay**".
- Tombol yang mengandung "**Bayar •**" dan, saat diproses, "**Membuat pesanan**".
- Hitung mundur ber-`role="timer"`.
- QR ber-`role="img"` dengan nama "**Kode QR simulasi GoPay**". Teks "**Simulasi e-wallet**".
- Tombol "**Simulasikan Pembayaran Berhasil**".
- Heading "**Struk Digital**", teks "**Catatan: Tanpa garam**", teks yang berakhiran "**WIB**".
- Teks "**Pesanan Diterima**" dengan `aria-current="step"`.
- Link "**Pesan Lagi**", "**Buat Ulang Pesanan**", "**Bayar Sekarang**", "**Lihat Status**", "**… Pesanan Menunggu Pembayaran • Bayar Sekarang**", "**… Pesanan Sedang Diproses**" (beserta tujuan link-nya).
- Teks "**Beberapa menu baru saja habis**", tombol "**Hapus**", teks "**Keranjang masih kosong**".
- Teks "**Selesai, selamat menikmati**", "**Koneksi terputus, mencoba lagi…**" (harus muncul tepat satu kali).
- Heading "**Menu gagal dimuat**", "**Menu belum tersedia**", "**Mode demo gagal diperiksa**", tombol "**Coba Lagi**".
- Tombol dengan nama aksesibel "**Tambah {nama menu}**".

**Dapur** (`src/client/kitchenFlow.test.ts`):
- Input berlabel "**PIN Dapur**" (harus bertipe password).
- Tombol keypad bernama "**1**", "**2**", "**3**", "**4**".
- Tombol "**Masuk**" dan "**Masuk Mode Demo Staff**".
- Teks "**PIN salah.**", "**Coba lagi dalam 12 detik.**".
- Tiket ber-`role="article"` dengan nama "**Pesanan KC-…**". Di dalamnya: teks/heading "**MEJA 04**", modifier, catatan, dan `role="timer"`.
- Judul tab browser "**(n) Koku Kitchen**".
- Tombol "**Suara**" dengan `aria-pressed`. Emoji 🔔 tidak ikut dibaca karena `aria-hidden`.
- Tombol "**Mulai Masak**", "**Tandai Siap**", "**Sudah Diantar**", "**Keluar**", "**Stok Menu**".
- Teks "**Belum ada pesanan. Pesanan yang sudah dibayar akan muncul di sini.**", "**Antrean gagal dimuat.**", "**BARU**".
- Toast ber-`role="alert"` dengan teks "**Tiket sudah diperbarui.**".
- Toggle stok ber-`role="switch"` dengan nama yang mengandung nama menu, dan `aria-checked`.

Tes juga bergantung pada kunci localStorage `koku:orders` dan `koku:cart:<qrToken>` (`activeOrdersStore.ts`, `cartStore.ts`). Ini bukan bagian desain, tapi jangan diganti saat implementasi.
