# PharmaTrack

Sistem Manajemen Stok, Penjualan, Pembelian, Harga Khusus Mitra & Piutang untuk Apotek / PBF berbasis **FastAPI + SQLite** dengan antarmuka web modern (Tailwind CSS + Chart.js + Lucide Icons).

## Fitur Utama

- **Dashboard Overview**: KPI stok, peringatan stok menipis & expired `< 90 hari`, tagihan overdue / jatuh tempo, grafik tren penjualan vs pembelian (bulanan/mingguan), Top 5 obat terlaris, dan Quick Actions.
- **Master & Stok Obat (614 SKU)**: Data obat realistis dalam 12 kategori dengan pagination cepat, filter kategori/status, log riwayat stok (`StockMovement`), serta CRUD lengkap.
- **Perhitungan Harga Jual Otomatis**:
  - **Pasien / Umum**: `HPP + 30%` (`retail_price`)
  - **Dokter / Grosir**: `HPP + 25%` (`wholesale_price`)
  - Otomatis dihitung ulang saat tambah obat, ubah HPP di form, maupun saat restock pembelian masuk.
- **Harga Jual Khusus per Mitra (`PartnerMedicinePrice`)**: Atur harga khusus berbeda untuk tiap Dokter/Apotek, lengkap dengan indikator estimasi margin/rugi live, fitur pencarian & filter, serta **Tambah Obat Baru** langsung dari modal daftar harga mitra.
- **Database Mitra B2B (100 Dokter & 100 Apotek)**: Total 200 mitra unik dengan pagination, pencarian cepat, rekap belanja, piutang, dan riwayat cicilan.
- **Kasir & Penjualan (POS)**: Filter kategori pills, pencarian cepat mitra & obat, auto-apply harga khusus mitra (hitung ulang otomatis bila mitra diganti), edit harga manual per transaksi, stepper qty `-`/`+`, skema `CASH`, `CREDIT` (Tempo), `CICIL`, dan cetak invoice.
- **Pembelian Obat (Restock)**: Catat faktur masuk dari supplier PBF dengan pembaruan stok, HPP, harga jual (+30% / +25%), batch, dan kadaluarsa otomatis.
- **Laporan, Rekap & Cetak**: Filter tanggal/tipe pelanggan/skema/supplier, kalkulasi omzet, HPP & estimasi laba kotor, cetak A4, dan export CSV/Excel.

## Cara Menjalankan di Lokal

1. Buat & aktifkan virtual environment:
   ```powershell
   python -m venv .venv
   .venv\Scripts\Activate.ps1
   ```
2. Install dependensi:
   ```powershell
   pip install -r requirements.txt
   ```
3. (Opsional) Reset & seed ulang database dengan 614 obat + 100 Dokter + 100 Apotek:
   ```powershell
   python seed_db.py
   ```
   *Catatan: saat server dijalankan pertama kali dan database masih kosong, tabel & seed data otomatis dibuat.*
4. Jalankan server:
   ```powershell
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
5. Buka di browser:
   - Aplikasi: `http://127.0.0.1:8000/`
   - Swagger API Docs: `http://127.0.0.1:8000/docs`

## Deploy Online (Backend FastAPI + SQLite)

> Catatan: GitHub Pages hanya mendukung situs statis sehingga tidak bisa menjalankan backend Python FastAPI. Gunakan **Render** atau **Railway** agar seluruh fitur (API & database) berjalan penuh.

### Opsi 1: Vercel (Gratis, Tanpa Kartu Kredit — Rekomendasi)
1. Buka [vercel.com](https://vercel.com) dan login dengan akun GitHub.
2. Klik **Add New → Project** → pilih repository `faelwowiling-pixel/pharmatrack`.
3. Biarkan pengaturan default (Vercel otomatis membaca `vercel.json` dan `api/index.py`), lalu klik **Deploy**.
4. Tidak perlu kartu kredit atau env variable tambahan — dalam ~1 menit web langsung live di domain `.vercel.app`.

### Opsi 2: Render (menggunakan `render.yaml`)
1. Buka [render.com](https://render.com) dan login dengan akun GitHub.
2. Klik **New + → Blueprint** (atau **Web Service**), lalu pilih repository `faelwowiling-pixel/pharmatrack`.
3. Render otomatis membaca `render.yaml` (`buildCommand: pip install -r requirements.txt`, `startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
4. Klik **Apply / Deploy** dan tunggu hingga live.

### Opsi 3: Railway (menggunakan `Procfile`)
1. Buka [railway.app](https://railway.app) dan login dengan akun GitHub.
2. Klik **New Project → Deploy from GitHub repo** dan pilih `faelwowiling-pixel/pharmatrack`.
3. Railway otomatis menjalankan `Procfile` (`uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}`).

## Catatan Lingkungan Produksi
- Aplikasi mendukung env variable `DATABASE_URL` (default menggunakan SQLite lokal `pharmatrack.db`; di Vercel otomatis memakai `/tmp/pharmatrack.db`).
- Pada hosting gratis dengan *ephemeral filesystem* (seperti Vercel `/tmp` atau Render Free), data SQLite akan kembali ke data seed awal saat cold start / restart. Untuk persistensi jangka panjang, hubungkan database PostgreSQL melalui `DATABASE_URL`.
