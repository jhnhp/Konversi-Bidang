# Konversi Bidang

Alat bantu web statis (100% *client-side* di browser) untuk Geoportal IGT-PR:

1. **Memeriksa file `.zip` Shapefile (`.shp`, `.shx`, `.dbf`, `.prj`)** — jumlah bidang, sistem koordinat (WGS 84 / EPSG:4326), dan keunikan kolom `id_bidang` / `ID` (termasuk deteksi pola duplikat hasil *Spatial Join* `NIB` ↔ `NIB_1`).
2. **Membuat ID bidang unik** untuk setiap poligon tanpa mengubah atribut maupun geometri lainnya.
3. **Menghasilkan 2 file ZIP berpasangan** dengan ID yang 100% sinkron:
   - **`<nama>_baseline.zip`** — SHP ringkas berisi **geometri poligon + kolom ID unik saja** (tanpa kolom atribut lain sehingga jauh lebih ringan; opsional bisa menyertakan semua atribut), diunggah ke **Dashboard → Master Data IGT → Baseline** pada baris **`BASELINE BIDANG TANAH`** via tombol **ikon awan hijau (Upload Batch SHP)**.
   - **`<nama>_no_geom.zip`** — SHP tanpa geometri (*Null Shape*, 12 byte/fitur + `.dbf` atribut lengkap dengan ID yang identik + `.prj` WGS 84), diunggah ke **Kompilasi Data** (`/direktorat/kompilasi-data`).

![Tombol Upload Batch SHP pada BASELINE BIDANG TANAH](assets/img/upload-batch-baseline.jpg)

## Privasi & Keamanan Data

Seluruh proses berjalan **100% lokal di browser komputer masing-masing pengguna** memakai JavaScript (`JSZip` sudah dibundel lokal di `assets/jszip.min.js`). Tidak ada data SHP yang dikirim ke server atau internet. Halaman ini juga bisa dibuka langsung secara *offline* dengan klik ganda `index.html`.

## Mengaktifkan GitHub Pages

1. Buka **Settings → General → Danger Zone → Change visibility** (jika ingin menggunakan GitHub Pages pada akun gratis, ubah ke **Public**).
2. Buka **Settings → Pages**.
3. Pada **Build and deployment → Source**, pilih **Deploy from a branch**.
4. Pilih branch **`main`** dan folder **`/ (root)`**, lalu klik **Save**.

## Pengujian Lokal

Untuk memverifikasi hasil konversi menggunakan Node.js dan GDAL (`ogr2ogr` / `ogrinfo`):

```bash
node test/verify.mjs /path/to/file.zip
```
