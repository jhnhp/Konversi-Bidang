# Konversi Bidang

Alat bantu web untuk menyiapkan data Shapefile (`.zip`) **IGT berbasis Bidang** sebelum diunggah ke Geoportal IGT-PR:

* Memeriksa jumlah bidang, sistem koordinat (**WGS 84 / EPSG:4326**), dan keunikan kolom `ID` / `id_bidang`.
* Memperbaiki nilai `ID` yang duplikat atau kosong menjadi unik (termasuk mempertahankan pemilik asli bila terdeteksi hasil *Spatial Join*).
* Menghasilkan 2 file ZIP berpasangan dengan `ID` yang 100% sinkron:
  * **`<nama>_baseline.zip`** — hanya berisi **geometri poligon + kolom `ID` unik** (tanpa kolom atribut lain sehingga ringan), untuk diunggah ke **Baseline**.
  * **`<nama>_no_geom.zip`** — berisi **seluruh tabel atribut + kolom `ID` unik yang sama** tanpa geometri, untuk diunggah ke **Kompilasi Data**.

> Seluruh proses konversi berjalan **100% lokal di browser komputer masing-masing**. File SHP tidak pernah dikirim ke server mana pun.

---

## Panduan Konversi & Unggah ke Geoportal IGT

### 1. Siapkan & Konversi SHP
1. Pastikan SHP bidang sudah menggunakan sistem koordinat **WGS 84 (EPSG:4326)** dan dikemas dalam 1 file `.zip` berisi tepat 1 layer SHP (`.shp`, `.shx`, `.dbf`, `.prj`).
2. Buka halaman **Konversi Bidang** (atau klik ganda `index.html` secara lokal).
3. Tarik atau pilih file `.zip` SHP, periksa ringkasan hasil pemeriksaan, lalu klik **Proses & Buat File ZIP**.
4. Unduh kedua file hasil: **`*_baseline.zip`** dan **`*_no_geom.zip`**.

### 2. Unggah `*_baseline.zip` ke Baseline (Superadmin)
1. Buka **Dashboard → Master Data IGT → Baseline** (`https://igtpr.atrbpn.go.id/admin/baseline`).
2. Cari baris **`BASELINE BIDANG TANAH`**, lalu klik **tombol ikon awan hijau (Upload Batch SHP)** — *bukan* tombol *+ Tambah Baseline* — agar bidang dari berbagai wilayah tetap tergabung dalam satu baseline yang sama.
3. Unggah **`*_baseline.zip`**, tunggu sampai selesai, lalu klik ikon peta untuk memastikan bidang sudah tampil.

![Tombol Upload Batch SHP pada BASELINE BIDANG TANAH](assets/img/upload-batch-baseline.jpg)

### 3. Unggah `*_no_geom.zip` di Kompilasi Data (Direktorat / Operator)
1. Buka menu **Kompilasi Data** (`https://igtpr.atrbpn.go.id/direktorat/kompilasi-data`).
2. Pilih IGT **Bidang Tanah** (atau IGT berbasis bidang terkait).
3. Pada kolom file SHP, unggah **`*_no_geom.zip`**, lalu lengkapi metadata & SLD dan kirim pengajuan seperti biasa.
4. Geometri bidang akan otomatis ditautkan dari `BASELINE BIDANG TANAH` berdasarkan `ID` unik yang identik.
