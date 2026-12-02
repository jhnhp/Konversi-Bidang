# Utilitas SHP — Geoportal IGT-PR

Kumpulan alat bantu web untuk menyiapkan Shapefile (`.zip`) sebelum diunggah ke Geoportal IGT-PR. Buka `index.html` (halaman beranda) lalu pilih alatnya:

| Alat | Halaman | Untuk apa | Hasil |
| --- | --- | --- | --- |
| **Cek Wilayah** | `wilayah.html` | Memeriksa & memperbaiki `WADMPR` / `WADMKK` agar persis sama dengan tabel acuan wilayah (38 provinsi · 514 kab/kota) | `<nama>_wilayah.zip` + laporan CSV |
| **Konversi Bidang** | `konversi-bidang.html` | Membuat `ID` bidang unik dan pasangan file Baseline / Kompilasi | `<nama>_baseline.zip` + `<nama>_no_geom.zip` |

Alur yang disarankan untuk SHP bidang: **Cek Wilayah → Konversi Bidang → unggah ke Geoportal**.

> Seluruh proses berjalan **100% lokal di browser komputer masing-masing**. File SHP tidak pernah dikirim ke server mana pun.

---

## Konversi Bidang (`konversi-bidang.html`)

* Memeriksa jumlah bidang, sistem koordinat (**WGS 84 / EPSG:4326**), dan keunikan kolom `ID` / `id_bidang`.
* Memperbaiki nilai `ID` yang duplikat atau kosong menjadi unik (termasuk mempertahankan pemilik asli bila terdeteksi hasil *Spatial Join*).
* Menghasilkan 2 file ZIP berpasangan dengan `ID` yang 100% sinkron:
  * **`<nama>_baseline.zip`** — hanya berisi **geometri poligon + kolom `ID` unik** (tanpa kolom atribut lain sehingga ringan), untuk diunggah ke **Baseline**.
  * **`<nama>_no_geom.zip`** — berisi **seluruh tabel atribut + kolom `ID` unik yang sama** tanpa geometri, untuk diunggah ke **Kompilasi Data**.

### Panduan Konversi & Unggah ke Geoportal IGT

#### 1. Siapkan & Konversi SHP
1. Pastikan SHP bidang sudah menggunakan sistem koordinat **WGS 84 (EPSG:4326)** dan dikemas dalam 1 file `.zip` berisi tepat 1 layer SHP (`.shp`, `.shx`, `.dbf`, `.prj`).
2. Buka halaman **Konversi Bidang** (dari beranda, atau klik ganda `konversi-bidang.html` secara lokal).
3. Tarik atau pilih file `.zip` SHP, periksa ringkasan hasil pemeriksaan, lalu klik **Proses & Buat File ZIP**.
4. Unduh kedua file hasil: **`*_baseline.zip`** dan **`*_no_geom.zip`**.

#### 2. Unggah `*_baseline.zip` ke Baseline (Superadmin)
1. Buka **Dashboard → Master Data IGT → Baseline** (`https://igtpr.atrbpn.go.id/admin/baseline`).
2. Cari baris **`BASELINE BIDANG TANAH`**, lalu klik **tombol ikon awan hijau (Upload Batch SHP)** — *bukan* tombol *+ Tambah Baseline* — agar bidang dari berbagai wilayah tetap tergabung dalam satu baseline yang sama.
3. Unggah **`*_baseline.zip`**, tunggu sampai selesai, lalu klik ikon peta untuk memastikan bidang sudah tampil.

![Tombol Upload Batch SHP pada BASELINE BIDANG TANAH](assets/img/upload-batch-baseline.jpg)

#### 3. Unggah `*_no_geom.zip` di Kompilasi Data (Direktorat / Operator)
1. Buka menu **Kompilasi Data** (`https://igtpr.atrbpn.go.id/direktorat/kompilasi-data`).
2. Pilih IGT **Bidang Tanah** (atau IGT berbasis bidang terkait).
3. Pada kolom file SHP, unggah **`*_no_geom.zip`**, lalu lengkapi metadata & SLD dan kirim pengajuan seperti biasa.
4. Geometri bidang akan otomatis ditautkan dari `BASELINE BIDANG TANAH` berdasarkan `ID` unik yang identik.

---

## Cek Wilayah — `WADMPR` / `WADMKK` (`wilayah.html`)

Halaman kedua untuk memastikan nama provinsi (`WADMPR`) dan kabupaten/kota (`WADMKK`) **persis sama** dengan tabel acuan wilayah Geoportal (`wilayah_kabupaten_kotas`, 38 provinsi · 514 kabupaten/kota).

1. Buka **Cek Wilayah** (tombol di bilah atas, atau `wilayah.html`) lalu pilih ZIP SHP.
2. Setiap kombinasi unik `WADMPR` + `WADMKK` diberi status:
   * **Sesuai** — sama persis dengan tabel.
   * **Perbaiki** — pasti cocok setelah dirapikan; saran langsung dipakai.
   * **Periksa** — saran dari kemiripan nama atau kab/kota terdaftar di provinsi lain; cek dulu.
   * **Beda provinsi** — `WADMKK` terdaftar di provinsi lain dari `WADMPR` yang ditulis (mis. `Papua` + `Merauke` → `Papua Selatan`). Saran default mengganti provinsi; bila justru kab/kotanya yang salah, ganti lewat **Ubah**. Punya saringan sendiri.
   * **Tak dikenali / Kosong** — pilih manual lewat **Pilih manual**, atau biarkan.

   Tombol **Ubah / Pilih manual** membuka kotak pencarian: ketik nama **provinsi** (menampilkan semua kab/kotanya, juga singkatan seperti `DIY`) atau nama **kab/kota** (boleh salah ketik), pilih dengan klik atau ↑ ↓ Enter. Opsi **Biarkan nilai asli** menolak saran.
3. Klik **Terapkan & Unduh ZIP** → `<layer>_wilayah.zip` berisi semua file layer asli; hanya kolom `WADMPR`/`WADMKK` di `.dbf` yang diubah (kolom dilebarkan otomatis bila nama baru lebih panjang). **Laporan CSV** berisi daftar perubahan.
4. Lanjutkan ZIP hasilnya ke **Konversi Bidang** bila perlu ID unik / `no_geom`.

**Daftar Wilayah Acuan** (panel paling atas, bisa dipakai tanpa SHP): telusuri tab **Kab/Kota** (514) atau **Provinsi** (38), saring per provinsi dan jenis (Kabupaten/Kota), lalu cari dengan bebas — awalan (`Kab.`, `Kota Administrasi`, `Provinsi`), singkatan (`DIY`, `Kalbar`), huruf besar/kecil, dan salah ketik tetap ditemukan. Teks yang diketik juga langsung diberi **penulisan yang benar** menurut tabel, lengkap dengan tombol **Salin**.

Aturan yang paling sering dilanggar:

| Salah | Benar |
| --- | --- |
| `Provinsi Sumatera Selatan` | `Sumatera Selatan` |
| `Kabupaten Musi Rawas Utara` / `Kab. Musi Rawas Utara` | `Musi Rawas Utara` (hanya **kota** yang diberi awalan) |
| `Palembang` | `Kota Palembang` |
| `Kota Administrasi Jakarta Barat` / `Kota Jakarta Barat` | `Kota Adm. Jakarta Barat` |
| `Kepulauan Seribu` | `Adm. Kep. Seribu` |
| `DIY` · `KOTA YOGYAKARTA` | `Daerah Istimewa Yogyakarta` · `Kota Yogyakarta` |

### Memperbarui tabel acuan

```bash
python3 scripts/build-wilayah-ref.py /path/ke/wilayah_kabupaten_kotas.xlsx   # menulis ulang assets/wilayah-ref.js
node test/verify-wilayah.mjs                                                # uji pencocokan + ujung ke ujung (butuh GDAL)
```
