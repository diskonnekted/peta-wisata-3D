# Peta Wisata 3D Kabupaten Banjarnegara

Peta promosi wisata tiga dimensi untuk Kabupaten Banjarnegara: relief Pegunungan Dieng sebagai diorama, 132 destinasi wisata berkategori, batas 20 kecamatan dan 278 desa, jaringan jalan dan sungai, serta badan air dan permukiman.

Seluruhnya berjalan di peramban tanpa server aplikasi — cukup hosting statis.

---

## Menjalankan

`fetch()` tidak bekerja pada `file://`, jadi perlu server statis:

```powershell
cd I:\petawisata
python -m http.server 8124
```

Buka **http://localhost:8124/**

## Publikasi

Situs bisa dipasang di akar domain maupun di subpath, termasuk **GitHub Pages** (repo `diskonnekted/peta-wisata-3D` → `Settings → Pages → Deploy from branch: main`, folder `/ (root)`). Hasilnya di `https://diskonnekted.github.io/peta-wisata-3D/`.

Ini bisa karena **semua jalur dihitung dari lokasi `index.html`, bukan dari akar domain.** Titik akarnya dihitung sekali di `js/data.js`:

```js
PW.jalur('data/wisata.json')   // -> "…/peta-wisata-3D/data/wisata.json"
```

`PW.jalur` mengambil folder dari `src` skrip yang sedang dieksekusi (`document.currentScript`), jadi hasilnya benar di `/` maupun di `/peta-wisata-3D/`. Tidak ada yang perlu diubah saat pindah hosting. Aturan untuk perubahan berikutnya:

- **Jangan** menulis jalur absolut seperti `fetch('/data/x.json')` — pakai `PW.jalur('data/x.json')`. Jalur absolut mengunci situs ke akar domain.
- `src`/`href` di `index.html` dan `url()` di CSS boleh relatif biasa (`js/app.js`, `gambar/x.jpg`) — keduanya sudah relatif terhadap dokumen.
- Jalur di `data/foto.json` disimpan relatif ke akar situs (`gambar/wisata-0019.jpg`) dan dibungkus `PW.jalur` saat dipakai. Jangan menulisnya dengan `/` di depan.
- Nama berkas **peka huruf besar-kecil** di GitHub Pages (Linux). `Gambar/Foo.JPG` ≠ `gambar/foo.jpg`.

### Hosting produksi

Situs berjalan di `https://wisata.clasnet.id` (HTTP otomatis dialihkan ke HTTPS).

| | |
|---|---|
| Docroot | `/home/clasnet-wisat/htdocs/wisata.clasnet.id/public` |
| Pengguna SSH | `clasnet-wisat` |
| Port SSH | `64001` |

Yang diunggah ke docroot hanya berkas situs: `index.html`, `css/`, `js/`, `vendor/`, `data/`, `gambar/`. **Jangan** mengunggah `.git/`, `tools/`, `README.md`, atau berkas `.py`. `.nojekyll` khusus GitHub Pages, tidak perlu di sini.

`index.php` bawaan hosting (halaman "Hello World") sudah dipindah ke luar docroot sebagai `../index.php.placeholder.bak`, supaya `index.html` yang dilayani.

Setelah mengunggah, **rapatkan hak akses** — unggahan SFTP mewarisi umask ketat (`660`/`770`) yang bisa membuat berkas ditolak web server:

```sh
cd /home/clasnet-wisat/htdocs/wisata.clasnet.id/public
find . -type f -exec chmod 644 {} +
find . -type d -exec chmod 755 {} +
```

Dari Windows, unggah per bagian dengan `pscp` (PuTTY) supaya mudah diulang saat hanya sebagian data yang berubah:

```powershell
pscp -sftp -batch -r -P 64001 -l clasnet-wisat index.html css js vendor data gambar `
  103.255.133.227:/home/clasnet-wisat/htdocs/wisata.clasnet.id/public/
```

Hati-hati saat mengunggah **satu berkas** saja. Kalau tujuan ditulis sebagai folder (berakhiran `/`), `pscp` membuang jalur asalnya dan menaruh berkas di docroot:

```powershell
# SALAH: menghasilkan public/wisata.css, bukan menimpa css/wisata.css
pscp ... css/wisata.css 103.255.133.227:/home/clasnet-wisat/htdocs/wisata.clasnet.id/public/

# BENAR: sebutkan nama berkas tujuannya
pscp ... css/wisata.css 103.255.133.227:/home/clasnet-wisat/htdocs/wisata.clasnet.id/public/css/wisata.css
```

Sesudah setiap unggah, jalankan lagi `chmod` di atas — `pscp` selalu menimpa berkas lama dengan mode `660`.

## Membangun ulang data

```powershell
python tools\siapkan_data.py     # data peta
python tools\ambil_foto.py       # foto kartu
```

`siapkan_data.py` membaca sumber dari `I:\tataruang2` (mesh 3D, geojson batas/jalan/sungai, geojson tema, tekstur) lalu menulis ulang berkas-berkas pipeline di `data\`. Ia **tidak** menyentuh `data\info.json`, `data\foto.json`, maupun `gambar\`.

`ambil_foto.py` mengisi `gambar\` dan `data\foto.json`: 16 destinasi memakai foto Wikimedia Commons (peta kurasi di dalam skrip), 2 memakai PNG dokumentasi desa yang sudah ada, 114 sisanya memakai potret citra satelit Esri World Imagery pada titik koordinatnya. Skrip ini butuh jaringan; ubin satelit di-cache di `tools\_ubin\` dan hasilnya ditulis bertahap sehingga proses yang terputus bisa dilanjutkan.

Keduanya butuh `numpy` dan `Pillow`.

---

## Struktur

```
index.html                 satu halaman — seluruh antarmuka
css/wisata.css             tema, komponen, tata letak responsif
js/data.js                 pengambil berkas + pemuat bertahap
js/build.js                pabrik geometri: relief, alas, pita, instanced
js/ikon.js                 katalog 24 ikon 3D + penggolong nama→jenis
js/ui.js                   daftar destinasi, kartu, legenda, panel lapisan
js/app.js                  panggung, kamera, lapisan, label, HUD, aksi
vendor/                    three.min.js (r128), OrbitControls.js
data/                      hasil pipeline (12 JSON + 2 tekstur basemap) + info.json & foto.json hasil riset
gambar/                    132 foto kartu destinasi (1600 × 1000)
tools/siapkan_data.py      pipeline data
tools/ambil_foto.py        pipeline foto (Commons + citra Esri)
LAPORAN.md                 analisis lengkap: audit data, desain, arsitektur, verifikasi
```

## Data

| Berkas | Isi |
|---|---|
| `ringkasan.json` | angka agregat (dipakai panel Tentang) |
| `wisata.json` | 132 destinasi: `id, nama, kategori, ket, desa, kec, foto, tautan, sumber, lon, lat, x, y, z, elev` |
| `info.json` | keterangan naratif 132 destinasi: `ringkas, daya, fasilitas, akses, tips, sumber` — **tidak dibuat pipeline**, jangan ditimpa |
| `foto.json` | metadata foto 132 destinasi: `berkas, sumber, judul, kredit, lisensi, tautan, lebar, tinggi, catatan` — **tidak dibuat pipeline**, jangan ditimpa |
| `fasilitas_kota.json` | 12 fasilitas perkotaan |
| `kecamatan.json` | 20 wilayah: poligon terurai, label, busur batas |
| `desa.json` | 278 wilayah |
| `jalan.json` | 275 ruas, berkelas 0–4 |
| `sungai.json` | 919 ruas (≥ 2 km), berkelas 0–2 |
| `banjarnegara_terrain.json` | mesh relief + `boundary_edges` |
| `banjarnegara_water/buildings/trees/forest_clumps.json` | aset 3D |
| `tekstur_satelit.jpg`, `tekstur_topografi.jpg` | basemap satelit & topografi |

### Kontrak koordinat

Data sumber memakai ruang `x` = timur (meter), `y` = utara (meter), `z` = meter di atas relief terendah. Konversi ke Three.js:

```js
posisi3D = ( x,  z * WEB_SCALE * EXAG,  -y )
// WEB_SCALE = 0.0016290588799410689
// EXAG      = 1.8   (pengali relief)
```

Skala dunia: 1 unit ≈ 614 m. Semua garis ditempel ke relief lewat bidang tinggi hasil rasterisasi (`z_at()`, bilinear).

## Menambah destinasi

Tambahkan objek ke `data/wisata.json` (atau tulis ulang lewat pipeline). Kolom `x`/`y`/`z` dihitung dari `lon`/`lat`, jadi isi `lon`/`lat` dan `elev` lebih dulu. Kategori yang dikenali: `Wisata Alam`, `Wisata Buatan`, `Desa Wisata`, `Wisata Religi dan Budaya`.

Foto diambil dari `data/foto.json` berdasarkan `id` destinasi. Untuk mengganti atau menambah foto, taruh berkasnya di `gambar/` lalu tambahkan entrinya:

```json
"wisata-0043": {
  "berkas": "gambar/wisata-0043.jpg",
  "sumber": "Wikimedia Commons",
  "judul": "judul asli di sumbernya",
  "kredit": "nama pemotret",
  "lisensi": "CC BY-SA 4.0",
  "tautan": "https://commons.wikimedia.org/wiki/File:...",
  "lebar": 1600,
  "tinggi": 1000,
  "catatan": "keterangan singkat"
}
```

Destinasi tanpa entri di `foto.json` akan mencoba kolom `foto` di `wisata.json`, dan bila keduanya kosong kartu menampilkan lambang kategori di atas gradasi warna — bukan kotak rusak. Chip sumber di kartu membaca medan `sumber`, jadi **jangan hapus medan itu** bila foto berasal dari Esri atau Commons: atribusi penyedia citra wajib ikut tampil.

Keterangan kartu diisi terpisah di `data/info.json`, dengan kunci sama seperti `id` destinasi:

```json
"wisata-0043": {
  "ringkas": "satu sampai dua kalimat pengantar",
  "daya": ["butir daya tarik", "butir kedua"],
  "fasilitas": ["opsional"],
  "akses": "cara sampai dan kondisi jalan",
  "tips": "nasihat praktis",
  "sumber": "asal keterangan"
}
```

Destinasi tanpa entri di `info.json` tetap tampil normal — blok keterangan disembunyikan, bukan dibiarkan kosong. Teks di `info.json` ikut terjangkau oleh kotak cari.

## Fitur

Pencarian (menjangkau nama, wilayah, dan isi keterangan) · penyaring 4 kategori · tab Destinasi/Wilayah · kartu destinasi berfoto (132 dari 132, pita foto 152 px dengan chip sumber) yang turun dari atas layar dan berisi keterangan lengkap dengan tautan rute Google Maps · 3 basemap (relief, satelit, topografi) · 10 lapisan yang bisa dinyalakan/dimatikan · tur keliling otomatis · kompas & batang skala · deep link `#wisata-0043` · pintasan papan tombol `1`–`4` dan `Esc` · tata letak ponsel (panel bawah yang bisa ditarik).

## Peramban

Chrome/Edge 90+, Firefox 90+, Safari 15+. Butuh WebGL. Menghormati `prefers-reduced-motion`.

## Memperbarui dependensi

`vendor/` berisi Three.js r128 dan OrbitControls r128, disalin apa adanya (bukan dari npm). Keduanya dimuat sebagai `<script>` biasa dan menempelkan diri ke `window.THREE`. Kalau kelak diganti versi lain, perhatikan bahwa r128 masih memakai `THREE.sRGBEncoding` dan `outputEncoding`; r152 ke atas menggantinya dengan `outputColorSpace` dan `SRGBColorSpace`, sehingga `js/app.js` perlu disesuaikan.
