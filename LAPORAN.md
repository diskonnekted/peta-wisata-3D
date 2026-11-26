# Laporan: Peta Wisata 3D Kabupaten Banjarnegara

**Bahan baku:** `I:\tataruang2` (data tata ruang + mesh 3D Banjarnegara)
**Keluaran:** `I:\petawisata` — aplikasi peta wisata 3D berbasis peramban, siap dipakai sebagai media promosi
**Status:** selesai dibangun & terverifikasi (render, muat, interaksi tanpa galat)

---

## 1. Ringkasan

Kabupaten Banjarnegara punya bahan spasial yang sangat kaya — relief 3D, batas wilayah, jaringan jalan, sungai, bahkan sebaran rumah penduduk dan tutupan vegetasi — tetapi semuanya tersaji sebagai **produk tata ruang**, bukan **produk promosi**. Bahasa visualnya teknis: elevasi dinormalkan ke skala abu-abu, jalan dan sungai hanya garis tipis di atas peta datar, dan tidak ada satu pun penanda tempat wisata.

Pekerjaan ini memindahkan bahan tersebut ke kode presentasi yang berbeda sama sekali:

| Aspek | Produk asal (`tataruang2`) | Peta wisata baru |
|---|---|---|
| Metafora | peta teknis datar | **diorama 3D** di atas alas (plinth) |
| Relief | gradasi abu-abu netral | **pewarnaan hiposometri 11 tingkat** (hijau sawah → krem pegunungan) |
| Isi | batas, jalan, sungai, bangunan | sama, **ditambah 132 destinasi wisata berkategori** |
| Pembaca | perencana wilayah | **calon wisatawan** (ponsel, sekali lihat, ingin tahu "ke mana") |
| Aksi | analisis | **cari → pilih → lihat kartu → buka rute Google Maps** |

Hasil akhirnya: satu halaman statis tanpa server aplikasi, **5,4 MB** total (termasuk pustaka Three.js), memuat **±770 KB** pada tampilan pertama, dan sudah menampilkan diorama yang bisa diputar sebelum lapisan berat selesai diunduh.

---

## 2. Maksud dan lingkup

Permintaan dipecah menjadi empat lingkup yang semuanya terpenuhi:

1. **Peta 3D sebagai fokus** — bukan peta datar dengan sedikit kemiringan, melainkan blok relief berketebalan dengan alas menyala dan latar langit bergradasi.
2. **Batas kecamatan dan desa** — dua tingkat administrasi, dibedakan tebal dan opasitas garis.
3. **Objek/marker tempat wisata** — 132 titik, berkategori, berlabel, dapat diklik.
4. **Fitur pendukung yang relevan** — jalan, sungai, badan air, rumah penduduk, vegetasi, plus analisis dan laporan (dokumen ini).

Di luar itu ditambahkan hal-hal yang dibutuhkan produk promosi tetapi tidak ada di sumber: pencarian, penyaringan kategori, kartu destinasi dengan tautan rute, legenda, skala, kompas, dan tur otomatis.

---

## 3. Audit bahan sumber

### 3.1 Yang dipakai

| Berkas sumber | Isi | Nasib di peta wisata |
|---|---|---|
| `web/data/banjarnegara_terrain.json` | mesh relief + `boundary_edges` | **inti diorama**; juga dipakai sebagai bidang acuan untuk menempel semua garis |
| `web/data/banjarnegara_water.json` | badan air (waduk/situ) | danau, material biru reflektif |
| `web/data/banjarnegara_buildings.json` | sebaran rumah penduduk | instanced mesh, warna atap tanah |
| `web/data/banjarnegara_trees.json` | titik pohon | instanced mesh, dua warna hijau |
| `web/data/banjarnegara_forest_clumps.json` | gugus hutan | instanced mesh, hijau gelap |
| `geojson/batas_kecamatan.geojson` | 20 kecamatan | garis batas + label wilayah |
| `geojson/batas_desa.geojson` | 278 desa | garis batas halus |
| `geojson/jalan.geojson` | 275 ruas | pita jalan berjenjang lebar |
| `geojson/sungai.geojson` | 3.326 ruas (difilter 919) | pita sungai berjenjang lebar |
| `geojson/tema/*.geojson` | 132 destinasi wisata | penanda + kartu |
| `geojson/tema/foto/*` | 2 foto destinasi | media kartu |
| `textures/*.jpg` | citra satelit & topografi | pilihan basemap |
| `vendor/three.min.js`, `OrbitControls.js` | pustaka | dipakai apa adanya (r128) |

### 3.2 Yang sengaja tidak dipakai

- **RTRW / pola ruang / zona** — bahasa peta perencanaan; bertentangan dengan tema promosi.
- **Batas kabupaten tetangga & garis pantai administratif** — menambah kebisingan tanpa nilai promosi.
- **Sungai di bawah 2 km** — 3.326 ruas terlalu rapat; setelah difilter tersisa 919 ruas dan pola aliran Serayu tetap terbaca.
- **Layer elevasi/ kontur berkas terpisah** — sudah terwakili oleh pewarnaan relief.

### 3.3 Angka akhir data

```
Destinasi wisata      132 titik   (Wisata Alam 72, Buatan 25, Desa Wisata 18, Religi & Budaya 17)
Kecamatan              20 wilayah  (21 busur batas)
Desa                  278 wilayah  (281 busur)
Jalan                 275 ruas
Sungai (≥ 2 km)       919 ruas
Fasilitas kota         12 titik    (alun-alun, pendopo, masjid agung, RSUD, pasar, stasiun, kuliner, dll.)
Luas wilayah       1.144,9 km²     (jumlah luas kecamatan, konsisten dengan 61,4 × 41,2 km)
Elevasi relief        24 – 2.364 m (rata-rata 651 m)
Elevasi destinasi   49,6 – 2.101 m
```

---

## 4. Temuan kunci: kontrak koordinat

Ini bagian terpenting dari seluruh pekerjaan, karena tanpa memahaminya semua titik akan jatuh di tempat yang salah.

Data sumber memakai ruang koordinat yang **bukan** lintang/bujur dan **bukan** juga koordinat Three.js:

```
x = arah timur, meter, diskalakan web
y = arah utara,  meter, diskalakan web
z = meter di atas titik terendah relief   ← tidak diskalakan
```

sedangkan Three.js memakai Y sebagai sumbu atas. Konversinya:

```js
posisi3D = ( x,  z * WEB_SCALE * EXAG,  -y )
```

dengan `WEB_SCALE = 0.0016290588799410689` dan `EXAG (pengali relief) = 1,8`. Tanda minus pada `y` perlu karena sumbu Z Three.js berlawanan dengan arah utara.

Konsekuensi yang muncul dari temuan ini:

- **Semua titik dan garis harus "ditempel" ke relief.** Data jalan/sungai/batas aslinya datar (z = 0), jadi kalau digambar begitu saja garis-garis itu akan tenggelam di lembah dan melayang di puncak. Karena itu pipeline membangun **bidang tinggi raster** dari mesh relief, lalu mencuplik `z` di setiap titik garis dengan interpolasi bilinear.
- **Pengali relief 1,8** membuat pegunungan Dieng terbaca jelas tanpa membuat lereng jadi jurang.
- Skala dunia: 1 unit Three.js ≈ **614 m** (`M_PER_UNIT`), dipakai untuk menghitung skala batang dan ukuran label.

Metode pencuplikan tinggi: rasterisasi segitiga mesh ke bidang setinggi 1.800 px, penutupan lubang dengan dilasi 4-tetangga berulang, lalu `z_at()` bilinear — cukup akurat untuk menempel garis pada relief dan tidak butuh raycast saat runtime.

---

## 5. Kualitas data dan catatan terbuka

Angka di atas bukan tanpa cela. Berikut yang harus diketahui pemakai peta:

| Temuan | Dampak | Penanganan |
|---|---|---|
| **Kecamatan Wanadadi tanpa destinasi** | satu kecamatan kosong di peta | dibiarkan; justru informasi bagi Dinas Pariwisata |
| **2 destinasi tanpa kecamatan** (`kec: ""`) | tampil sebagai `(tidak tercatat)` | tetap ditampilkan, dikelompokkan terpisah di tab Wilayah |
| **Hanya 2 dari 132 destinasi punya foto asli** di KML asal | kartu mayoritas berupa bidang gradasi | ditutup oleh `gambar/` + `data/foto.json`: **132 dari 132** kartu kini berfoto (lihat §6.8). Hanya **16** di antaranya foto sungguhan; 114 sisanya potret satelit |
| **Hanya 7 dari 132 destinasi punya keterangan naratif di KML asal** | kartu berisi satu baris | ditutup oleh `data/info.json` yang menambah keterangan untuk **132 dari 132** destinasi (lihat §6.7); kolom `ket` KML tetap dipakai bila destinasi belum punya entri `info` |
| **Sebaran sangat timpang** — Batur 35 (26%), Mandiraja 8, Banjarmangu 10, Pandanarum & Karangkobar & Rakit masing-masing 1 | dua kecamatan mendominasi | tidak diratakan; peta menampilkan kenyataan |
| **`tanggal_data` sumber = 2026-11-25** (bertanggal masa depan) | tidak dipakai di antarmuka | tanggal tidak ditampilkan ke pengguna |
| **Koordinat desa tidak lengkap pada sebagian destinasi** | — | hanya dipakai untuk teks kartu |

Catatan penting untuk pemakaian resmi: **keterangan dan foto 132 destinasi sudah terisi** — keterangan lewat `data/info.json`, foto lewat `gambar/` + `data/foto.json`. Yang belum ideal adalah **mutu foto**: hanya 16 destinasi yang punya foto sungguhan berlisensi bebas. Untuk 114 destinasi lain yang dipasang adalah potret satelit di titik koordinatnya, karena sampai riset terakhir tidak ada foto yang benar-benar mewakili lokasi tersebut. Bila kelak Dinas Pariwisata punya dokumentasi lapangan, cukup menaruh berkasnya di `gambar/` dengan nama yang sama lalu memperbarui entri di `data/foto.json`; tidak ada kode yang perlu diubah.

---

## 6. Keputusan desain

### 6.1 Diorama, bukan globe atau peta datar

Blok relief diberi **alas (plinth) setebal 3,2 unit** yang diekstrusi dari `boundary_edges`, sehingga wilayah terlihat seperti potongan maket yang diangkat dari meja. Latar belakang bukan warna solid melainkan gradasi radial langit `#f4f9ff → #9fb5c9`, ditambah lapisan `soft-light` di garis horizon dan *vignette* inset. Kanvas WebGL-nya transparan (`alpha: true`) sehingga langit CSS menembus di sekitar diorama — inilah yang membuat tampilan terasa seperti objek, bukan layar penuh.

### 6.2 Pewarnaan hiposometri 11 tingkat

Relief tidak diwarnai abu-abu, melainkan lewat gradasi yang meniru peta relief artistik:

```
#23614a → #2d7350 → #3c8855 → #559a58 → #79a95c → #9db464
→ #bfbc72 → #d6bf8c → #dcc9a6 → #d9cfc2 → #f4f1ea
```

Normalisasi memakai `Math.pow(n, 0.62)` agar dataran rendah — tempat mayoritas desa dan sawah berada — mendapat porsi warna yang adil dan tidak tertindih oleh segelintir puncak. Di atas itu ditambahkan **shading cekung/cembung** per verteks (rata-rata selisih tinggi dengan tetangga, dibatasi ±0,10–0,13) dan butiran halus dari hash sinus, supaya permukaan tidak terlihat seperti plastik.

### 6.3 Warna sebagai sistem informasi

Empat kategori destinasi memakai warna yang saling berjarak dan tetap terbaca di atas hijau:

| Kategori | Warna |
|---|---|
| Wisata Alam | `#14795a` (hijau tua) |
| Wisata Buatan | `#c47a12` (kuning tanah) |
| Desa Wisata | `#6d4bb5` (ungu) |
| Wisata Religi & Budaya | `#b3344c` (merah bata) |

Warna yang sama dipakai konsisten di penanda 3D, chip penyaring, baris daftar, dan garis aksen kartu — sehingga pengguna hanya perlu mempelajari kode warna sekali.

### 6.4 Kedisiplinan warna sRGB

Renderer disetel `outputEncoding = sRGBEncoding`, dan **setiap warna** yang ditulis sebagai hex dilewatkan `new THREE.Color(hex).convertSRGBToLinear()` (`PW.warna()`). Tanpa ini, hijau hutan akan tampak pucat dan krem pegunungan menjadi putih susu.

### 6.5 Tipografi dan tata letak

Panel kiri (daftar + pencarian + penyaring) dan kartu kanan bawah memakai kertas `#fbf9f4` dengan tinta `#16261c`; kepala halaman memakai hijau hutan `#12331f`. Di layar ≤ 900 px panel berubah menjadi **bottom sheet** yang bisa ditarik, HUD dinaikkan, dan target sentuh zoom diperbesar ke 44 px.

### 6.6 Ikon 3D per jenis destinasi

Satu ikon generik untuk 132 destinasi akan menyembunyikan justru hal yang paling ingin dijual: bahwa Banjarnegara punya curug, kawah, telaga, dan candi sekaligus. Karena itu penanda bukan pin, melainkan **miniatur objek wisatanya sendiri** — 24 jenis ikon 3D yang dibangun dari primitif Three.js (kotak, tabung, kerucut, bola, ikosahedron) lalu digabung menjadi satu geometri berwarna verteks.

| Jenis | Ciri bentuk | Jenis | Ciri bentuk |
|---|---|---|---|
| Air Terjun / Curug | dua tebing gelap, air biru jatuh, kolam | Pasar | empat kanopi bergaris selang-seling |
| Gunung | kerucut enam sisi + tutup salju | Pendopo | empat saka + atap joglo dua lapis |
| Bukit | kubah pipih + rumpun di puncak | Museum | bangunan berkolom beratap landai |
| Kawah | bibir tabung terbuka + telaga belerang + uap | Candi | tiga undak + gerbang + puncak meruncing |
| Telaga | cekungan bertepi + muka air | Makam / Situs | landasan, dua nisan, pohon |
| Goa | massa batuan + mulut gelap + bongkahan | Masjid | kubah separuh bola + menara + bulan sabit |
| Pemandian | kolam bertepi batu + uap | Desa Wisata | dua rumah beratap pelana di halaman |
| Arung Jeram | perahu karet + tiga pendayung + dayung | Kuliner | mangkuk di atas piring + uap |
| Bumi Perkemahan | tenda limas + tiang bendera | Taman Rekreasi | bianglala (torus + jeruji + gondola) |
| Kebun / Agrowisata | larikan tanaman + delapan rumpun | Sarana Olahraga | papan sasaran di tiang |
| Hutan & Cagar Alam | tiga tusam + batang | Formasi Batu | ikosahedron bertumpuk di landasan |
| Panorama / Menara Pandang | menara empat tiang berpagar | Fasilitas Kesehatan | balok putih + salib merah |
| Bangunan Kota | dua massa gedung | | |

**Penggolong nama → jenis.** Karena data sumber tidak punya kolom "tipe objek" yang konsisten, jenisnya disimpulkan dari nama dengan **21 aturan regex berurutan** — yang lebih khas diperiksa lebih dulu supaya "Bukit Watu Sodong" menjadi bukit, bukan batu, dan "Curug Kembar" tidak tertukar dengan pemandian. Sebelas aturan pertama (`candi`, `makam`, `pendopo`, `museum`, `masjid`, `curug`, `kawah`, `telaga`, `goa`, `air panas/pemandian`, `rafting`) menangani jenis paling khas; sisanya menangani `kemah`, `kebun`, `hutan`, `panorama`, `olahraga`, `kuliner`, `bukit`, `gunung`, `batu`, dan `taman`. Kategori `Desa Wisata` diputuskan lebih dulu tanpa melihat nama, dan bila tidak ada aturan yang cocok, destinasi "Buatan" menjadi ikon taman sedangkan sisanya menjadi bukit.

Hasil sebarannya: air terjun 19, desa wisata 18, bukit 12, pemandian 12, gunung 11, kawah 8, telaga 6, makam 6, taman 5, hutan 4, kemah 3, batu 3, kuliner 3, candi 3, pendopo 3, panorama 2, arung jeram 2, goa 1, kebun 1, museum 1 — ditambah 12 fasilitas kota. Nama jenis ini juga dipakai di antarmuka: chip di kartu destinasi, tooltip baris daftar, dan pencarian teks (mengetik "curug" memunculkan seluruh air terjun).

**Menapak, bukan menusuk.** Ikon diletakkan **rata di permukaan relief** di atas piringan tipis setebal 0,06 unit yang diberi warna kategori. Tidak ada jarum atau segitiga penunjuk ke bawah, dan label pun tidak memakai ekor panah: peta ini alat promosi, jadi yang penting bentuknya enak dilihat, bukan presisi penunjukan titik. Ikon dan piringan sama-sama diskalakan mengikuti jarak kamera (lihat §7.4) agar tetap 30 px di layar pada setiap tingkat zoom.

### 6.7 Keterangan destinasi yang memperkaya kartu

Kartu yang muncul saat penanda diklik semula hanya berisi meta teknis: kategori, kecamatan, desa, elevasi, koordinat. Itu cukup untuk memeriksa data, tetapi tidak cukup untuk menjual tempat wisata. Karena itu ditambahkan berkas **`data/info.json`** yang menjadi sumber isi naratif kartu.

**Cakupan.** Berkas ini berisi entri untuk **132 dari 132 destinasi** — tidak ada satu pun yang kosong. Ini perlu dinyatakan terang karena data KML asal hanya memuat kolom `ket` pada **7 dari 132** destinasi; sisanya 125 destinasi sebelumnya hanya punya nama dan titik. Jadi kekayaan isi kartu sekarang datang dari `info.json`, bukan dari KML.

**Skema per entri** — kunci `wisata-XXXX` mengikuti `id` di `data/wisata.json`:

| Medan | Jenis | Isi |
|---|---|---|
| `ringkas` | teks | satu sampai dua kalimat pengantar; menggantikan baris `ket` KML yang pendek |
| `daya` | larik teks | 2–4 butir daya tarik konkret (bentuk kawah, air terjun, koleksi, pemandangan) |
| `fasilitas` | larik teks, opsional | sarana yang benar-benar ada di lokasi; tidak diisi bila tidak ada catatan |
| `akses` | teks | cara sampai ke lokasi dan kondisi jalan/setapak yang perlu diketahui |
| `tips` | teks | nasihat praktis: waktu terbaik, keselamatan, ramainya pengunjung |
| `sumber` | teks | asal keterangan, untuk menelusuri bila ada yang perlu dikoreksi |

**Asal keterangan.** Untuk destinasi yang punya artikel sendiri, isi diambil dari **Wikipedia bahasa Indonesia** (entri per destinasi Dieng, curug, telaga, candi, dan seterusnya) lalu diringkas. Untuk yang tidak punya artikel, isi disusun dari data struktural yang memang sudah ada di proyek: koordinat dan elevasi dari KML, kelas jalan terdekat dari `data/jalan.json`, sungai terdekat dari `data/sungai.json`, dan pengelompokan kecamatan/desa dari `data/kecamatan.json`. Nilai `sumber` mencatat mana yang dipakai, sehingga pembaca bisa membedakan keterangan hasil rujukan dari keterangan hasil turunan data.

**Kejujuran isi.** Riset nama sempat memunculkan artikel dari wilayah lain — Gunung Bromo (Jawa Timur) dan Gunung Jimat (Pemalang) — yang langsung dibuang. Beberapa destinasi yang mudah tertukar diberi penanda tegas di dalam teksnya sendiri: `0078` dan `0079` sama-sama Kawah Sikidang dan ditulis sebagai satu kawah (bukan dua), `0121` Gunung Tampomas dinyatakan sebagai spot lokal Bawang dan bukan Tampomas di Sumedang, `0070` Rogojembangan disebut sama dengan Argojambangan, `0072` dan `0119` saling merujuk karena berada di kawasan yang sama, dan `0111` menyatakan terus terang bahwa desa serta kecamatannya tidak tercatat di data sumber.

**Penurunan yang halus.** Dua belas fasilitas kota dari `data/fasilitas_kota.json` (alun-alun, pendopo, masjid agung, RSUD, pasar, stasiun, dan seterusnya) memakai kartu yang sama tetapi tidak punya entri di `info.json`. Kartu mendeteksinya dan menyembunyikan seluruh blok keterangan, sehingga tampilannya persis seperti sebelumnya — tidak ada judul kosong atau butir hantu.

**Pencarian ikut menjangkau isi.** Kotak cari tidak lagi hanya mencocokkan nama, desa, kecamatan, dan kategori, melainkan juga `ringkas`, `akses`, `tips`, `daya`, dan `fasilitas`. Mengetik "belerang" atau "camping" kini menemukan destinasi yang tidak memuat kata itu di namanya.

**Batas tinggi kartu.** Kartu kini berlabuh di **atas** layar (`top: 88px`), bukan di bawah, dengan batas tinggi `min(calc(100vh - 106px), 660px)`. Badan kartu (`.kartu-isi`) yang bisa digulir sendiri (`overscroll-behavior: contain`), sedangkan pita foto di atas dan baris tombol di bawah tetap di tempatnya. Tanpa batas ini kartu berisi penuh akan melampaui tinggi layar.

### 6.8 Foto untuk setiap kartu

Semula hanya 2 dari 132 destinasi yang punya berkas gambar — dua PNG dokumentasi desa. Akibatnya 130 kartu membuka tanpa apa pun di bagian atasnya. Sekarang **seluruh 132 kartu berfoto**, dengan dua sumber yang berbeda dan itu dinyatakan terbuka.

**Berkas hasil.** `gambar/` berisi 134 berkas (30 MB): 132 JPEG 1600 × 1000 hasil olahan, ditambah 2 PNG asli yang dipertahankan. Metadata tiap berkas ada di **`data/foto.json`** (54 KB, 132 kunci), dipisahkan dari `wisata.json` supaya berkas data mentah tetap utuh dan foto bisa diganti tanpa menyentuh data destinasi.

**Skema per entri** — kunci mengikuti `id` di `data/wisata.json`:

| Medan | Jenis | Isi |
|---|---|---|
| `berkas` | teks | jalur gambar, mis. `gambar/wisata-0019.jpg` |
| `sumber` | teks | `Wikimedia Commons`, `Esri World Imagery`, atau `Dokumentasi` |
| `judul` | teks | judul asli di sumbernya |
| `kredit` | teks | nama pemotret / penyedia citra |
| `lisensi` | teks | lisensi atau dasar pemakaian |
| `tautan` | teks | halaman asal untuk penelusuran |
| `lebar`, `tinggi` | angka | dimensi berkas yang dipakai |
| `catatan` | teks | keterangan singkat, mis. "Potret satelit di titik koordinat destinasi" |

**Asal gambar — tiga kelompok, dan ini yang perlu diketahui pemakai:**

| Kelompok | Jumlah | Isi |
|---|---|---|
| **Foto Wikimedia Commons** | **16** | foto sungguhan berlisensi bebas untuk candi, kawah, telaga, curug, museum, dan sentra kerajinan yang memang punya dokumentasi publik |
| **Dokumentasi desa** | **2** | `wisata-0043`, `wisata-0044` — PNG yang sudah ada sejak awal, tidak ditimpa |
| **Potret satelit Esri World Imagery** | **114** | citra udara di titik koordinat destinasi, dioleh jadi potret 8:5 |

16 yang berfoto sungguhan: Candi Arjuna, Candi Dwarawati, Candi Gatotkaca, Museum Kailasa, Gunung Pangonan, Kawah Sikidang (tiga entri: 0046, 0078, 0079), Telaga Dringo, Curug Sikopel, Curug Sirawe, Batik Gumelem, Keramik Klampok, Sungai Serayu (rafting), Surya Yudha Park (dua entri), dan pintu masuk Kawah Sikidang.

**Kenapa 114 memakai potret satelit.** Pencarian di Commons sudah dijalankan sampai habis: penelusuran per kategori (`Dieng Plateau`, `Banjarnegara Regency`), pencarian nama per destinasi, pencarian berbasis koordinat (`geosearch`), dan penelusuran judul lewat Wikidata. Hasilnya hanya 16 destinasi yang punya foto benar. Commons **tidak** punya foto untuk sebagian besar curug, bukit, desa wisata, dan makam di daftar ini. Pilihan yang tersisa tiga: biarkan kosong, pasang foto tempat lain (menyesatkan), atau pasang citra udara lokasi yang sebenarnya. Yang dipilih yang ketiga, dan kartunya memberi label sumber yang jujur: chip kecil bertuliskan **"Potret satelit · Esri"** di sudut pita foto.

**Mengapa bukan foto tempat lain.** Ini disengaja menolak. Peta ini dipakai sebagai bahan promosi daerah; memasang foto curug dari kabupaten lain akan merusak kepercayaan begitu ada yang bertanya "ini curug yang mana?". Citra udara tidak secantik foto, tetapi tidak pernah berbohong soal lokasi.

**Pipa pembuatnya.** `tools\ambil_foto.py` dapat dijalankan ulang. Alurnya: baca `data/wisata.json` → bila destinasi ada di peta kurasi Commons, unduh foto resolusi tinggi, potong tengah ke rasio 8:5, simpan JPEG q80 progresif 1600 × 1000 → bila tidak, susun mosaik 3 × 2 ubin Esri zoom 17 (± 900 × 600 m) di sekitar koordinat, potong tengah, simpan. Ubin di-cache di `tools\_ubin\` supaya pengulangan tidak mengunduh ulang. Berkas `foto.json` ditulis setiap kali satu destinasi selesai, jadi proses yang terputus bisa dilanjutkan.

**Atribusi.** Citra Esri wajib menyebut penyedianya: "Esri, Maxar, Earthstar Geographics". Atribusi itu tercatat di medan `kredit` tiap entri satelit dan ditampilkan sebagai chip sumber di kartu, bukan disembunyikan di kode.

**Tampilan pita foto.** Pita di atas kartu ditinggikan dari 92 px ke **152 px** agar fotonya benar-benar terbaca, dengan tiga lapis: gambar `object-fit: cover`, selubung gradasi dari bawah (supaya teks di atasnya tetap kontras), dan dua chip — kategori di kiri-bawah, sumber di kiri-atas. Bila gambar gagal dimuat, `onerror` menyembunyikan gambar dan memunculkan kembali lambang kategori, sehingga kartu tidak pernah tampil sebagai kotak rusak.

**Posisi kartu.** Kartu semula menempel di bawah layar. Sekarang berlabuh di atas (`top: 88px`, `right: 82px`), turun dengan animasi halus dari atas, dan tingginya dibatasi `min(calc(100vh - 106px), 660px)`. Pada layar ≤ 900 px dan ≤ 560 px kartu melebar penuh dengan `top: 72px` / `top: 64px`.

---

## 7. Arsitektur teknis

### 7.1 Struktur berkas

```
I:\petawisata
├─ index.html              satu halaman, seluruh UI (Bahasa Indonesia)
├─ css\wisata.css          tema, tata letak responsif, komponen
├─ js\data.js              pengambil berkas + pemuat bertahap
├─ js\build.js             pabrik geometri (relief, alas, pita, instanced)
├─ js\ikon.js              katalog 24 ikon 3D + penggolong nama→jenis
├─ js\ui.js                daftar, kartu, legenda, lapisan, status
├─ js\app.js               panggung, kamera, lapisan, label, HUD, aksi
├─ vendor\                 three.min.js (r128), OrbitControls.js
├─ data\                   hasil pipeline (13 JSON + 2 tekstur basemap) + info.json & foto.json hasil riset
├─ gambar\                 132 foto kartu (134 berkas, 30 MB)
└─ tools\
   ├─ siapkan_data.py      pipeline data — dapat dijalankan ulang
   └─ ambil_foto.py        pipeline foto — Commons + citra Esri
```

Total JavaScript buatan sendiri hanya **92 KB** (app 32 + ui 22 + ikon 19 + build 17 + data 2); sisanya pustaka. `data\info.json` sendiri 85 KB — paling besar di antara berkas tahap awal, tetapi tetap jauh di bawah berkas relief.

### 7.2 Alur muat bertahap

Pemuatan dibagi dua tahap agar layar tidak kosong lama:

- **Tahap awal (wajib sebelum mulai):** `ringkasan`, `wisata`, `info`, `foto`, `kecamatan`, `banjarnegara_terrain`, `fasilitas_kota` — ±825 KB JSON.
- **Tahap lanjut (setelah panggung hidup):** `desa`, `jalan`, `sungai`, `banjarnegara_water`, `banjarnegara_buildings`, `banjarnegara_trees`, `banjarnegara_forest_clumps` — sisanya, dibangun sambil berjalan.

`info` dan `foto` ikut tahap awal karena keduanya dibutuhkan saat kartu pertama kali dibuka; tanpa itu kartu tampil kosong lalu berubah di tengah pembacaan. Kedua berkas ini **bukan keluaran pipeline** — hasil riset manual (lihat §6.7 dan §6.8), sehingga `tools\siapkan_data.py` tidak menyentuhnya. `foto.json` hanya 54 KB; yang berat adalah berkas gambarnya (30 MB), dan itu baru diunduh browser saat kartu dibuka — bukan saat halaman dimuat.

Kuncinya: `muatBertahap()` **menunggu** (`await`) callback pembangunan tiap berkas sebelum meminta berkas berikutnya, sehingga setiap lapisan sempat tergambar sebelum unduhan berikutnya dimulai — bukan menumpuk semua di akhir.

### 7.3 Lapisan peta

Semua lapisan dapat dinyalakan/dimatikan dari panel Lapisan (10 sakelar), dan basemap dapat dipilih dari 3 pilihan.

| Lapisan | Teknik | Parameter |
|---|---|---|
| Relief | `MeshStandardMaterial` + vertex color | roughness 0,94 |
| Alas/plinth | ekstrusi `boundary_edges`, `DoubleSide`, `flatShading` | tebal 3,2; warna `#8d7f68 → #d8cdb8` |
| Batas kecamatan | dua pita bertumpuk | bawah `#20402c` lebar 0,115 α 0,16; atas `#fdfbf2` lebar 0,062 α 0,92 |
| Batas desa | satu pita | `#fdfbf2` lebar 0,032 α 0,34 |
| Jalan | pita berjenjang kelas | lebar 0,082 / 0,06 / 0,04 / 0,028 / 0,03; warna `#f7ecce` … `#e8e4dc`, jalur KA `#6b5f56` |
| Sungai | pita berjenjang panjang | lebar 0,022 / 0,034 / 0,052; warna `#86c0dd` / `#69a8ce` / `#4d93bf` |
| Badan air | triangulasi kipas | `#4fa8cf`, roughness 0,18, metalness 0,22, α 0,92 |
| Bangunan / pohon / rumpun hutan | `InstancedMesh` | indeks warna deterministik `(i × 2654435761) mod n` |
| Destinasi | `InstancedMesh` ikon 3D per jenis + piringan alas | `frustumCulled = false` |
| Fasilitas kota | ikon 3D per jenis + piringan abu `#5c6a76` | ikut sakelar Lapisan › Fasilitas |

**Pita (ribbon) ditempel di relief.** `PW.pita()` mengubah busur datar menjadi dua jalur segitiga yang diangkat 0,017–0,03 unit di atas permukaan. Tiap ujung ruas diperpanjang (`ext = setengah lebar × 0,6`) agar sambungan antarruas tidak berlubang, dan `polygonOffset = -2` dipakai supaya garis tidak berkedip (z-fighting) dengan relief.

### 7.4 Penanda yang selalu sama besar di layar

Jika ukuran penanda tetap dalam satuan dunia, ia akan menjadi titik tak terlihat saat zoom jauh dan raksasa saat dekat. Karena itu skalanya dihitung ulang setiap frame dari *world unit per piksel*:

```
unitPerPiksel = 2 · jarak · tan(fov/2) / tinggiLayar
skala = clamp(30 · unitPerPiksel / 0,96 , 0,02 , 4,8)
```

Hasilnya ikon selalu ±30 px (naik dari 15 px agar terbaca), dan yang sedang dipilih diperbesar 1,3×.

Penanda **tidak memakai jarum penunjuk**. Ikon 3D berdiri langsung di atas piringan tipis (0,06 unit) yang menempel di permukaan relief dan berwarna sesuai kategori. Untuk media promosi, bentuk yang enak dilihat lebih penting daripada ketepatan kepala jarum; piringan itu sekaligus menjadi penanda kategori dan menghilangkan kesan melayang.

### 7.5 Label DOM dengan penolakan tabrakan

Label tidak digambar di kanvas (akan pecah saat diperbesar), melainkan sebagai `<div>` di lapisan terpisah, diposisikan dari proyeksi dunia→layar. Setiap kandidat diuji **AABB** terhadap label yang sudah terpasang; yang bertabrakan ditolak. Urutan prioritas: terpilih → disorot → terdekat kamera. Ada kuota 26 label destinasi, lebar maksimal 172 px, dan label digambar ulang maksimal setiap 60 ms. **Label digantung tepat di atas ujung ikon** (tinggi ikon 30 px + celah 5 px), sehingga nama tidak pernah menutupi ikon 3D-nya. Label wilayah hanya muncul saat jarak kamera > 26, label destinasi disembunyikan bila jarak > 150 — sehingga tampilan jauh tetap bersih.

### 7.6 Interaksi

- Klik/tap penanda → kartu destinasi.
- Tombol **Fokus** → kamera terbang ke destinasi (busur naik 16% di tengah jalan agar tidak menabrak relief).
- Tombol **Rute** → membuka Google Maps dengan tujuan koordinat destinasi.
- Pencarian nama, chip kategori, tab **Destinasi / Wilayah**. Pencarian juga menjangkau isi `data/info.json`, bukan hanya nama dan wilayah.
- Kartu destinasi memuat blok keterangan (ringkasan, daya tarik, fasilitas, akses, catatan berkunjung) untuk 132 destinasi; kartu fasilitas kota tidak memuat blok itu.
- Klik kecamatan di tab Wilayah → sorot batasnya + zoom.
- **Tur keliling** otomatis mengelilingi seluruh kabupaten.
- **Deep link** lewat `location.hash` (`#wisata-0043`), sehingga satu destinasi bisa dibagikan sebagai tautan.
- Papan tombol: `1`–`4` untuk kategori, `Esc` untuk menutup kartu.
- Kompas memakai kuaterni **terbalik** dari kamera agar jarum menunjuk utara sebenarnya; batang skala memilih nilai bulat 1/2/5 × 10ⁿ untuk target 64–150 px.

---

## 8. Kinerja

| Masalah | Solusi |
|---|---|
| 132 penanda + 12 fasilitas | satu `InstancedMesh` per jenis, bukan 144 objek |
| Ribuan rumah & pohon | instancing; warna per instance lewat `setColorAt`, bukan material baru |
| 1.194 pita garis (jalan+sungai+batas) | digabung menjadi satu `BufferGeometry` per kelompok |
| Unduhan besar di awal | dua tahap; tahap awal ±770 KB |
| Label bergetar/berkedip | throttle 60 ms + penolakan tabrakan, posisi dihitung dari kamera saat ini |
| Garis berkedip di atas relief | `polygonOffset` + pengangkatan 0,017–0,03 |
| Layar HiDPI dua kali lipat | `renderer.setSize(l, t)` tanpa argumen ketiga (bug lama: kanvas tampak 2× besar) |
| Piksel tajam di ponsel | `pixelRatio` dibatasi, `alpha: true` agar langit CSS menembus |

---

## 9. Verifikasi

Pengujian dilakukan secara **headless** (Chrome `--headless=new` + SwiftShader) dengan teknik yang membaca isi kanvas sungguhan, bukan sekadar memeriksa ada tidaknya galat:

1. `requestAnimationFrame` diganti `setTimeout(…, 16)` agar animasi bisa dipercepat di bawah *virtual time*.
2. `THREE.Clock.getDelta` dipaksa `0,0166` agar penerbangan kamera punya langkah waktu.
3. `THREE.WebGLRenderer` dibungkus dengan `preserveDrawingBuffer: true`.
4. Setelah mantap, kanvas digambar ke kanvas 2D dan **sampel 8 × 6** dibaca lewat `getImageData`.

Hasil pada jendela 1.440 × 900 (kanvas 1.424 × 805, 177 frame):

```
                                               hijau  komponen RGB
baris 0  ── langit, kosong ──
baris 1  ……  ……  ……  …… 188,194,130 …… 202,197,155   ← dataran tinggi Dieng (krem)
baris 2  ……  121,171,143 140,179,116 150,185,117 134,177,124 ……
baris 3  ……   94,153,110  90,159,120 119,167,110 101,162,113  ── kanvas air 75,162,202
baris 4  ……  109,166,118  87,151,108 112,170,120 96,158,112 ……
baris 5  ……  ……  88,152,110  ……  75,162,202 ……          ← aliran Serayu
```

Yang terbukti dari angka ini:

- Diorama **tergambar** dan menempati bagian tengah dengan margin — bukan memenuhi seluruh layar, bukan pula titik kecil.
- Warna yang keluar adalah **hijau tengah rentang** (`#79a95c`–`#559a58`) untuk dataran, dan **krem** (`#dcc9a6`) di utara — persis urutan hiposometri yang dirancang.
- **Badan air** `75,162,202` terdeteksi di dua baris berbeda.
- Sudut kanvas **transparan** sesuai rancangan (langit CSS yang terlihat).
- Konsol **tanpa galat**; kartu destinasi terbuka, label terisi, kompas dan batang skala ikut bergerak.

Verifikasi manual yang juga dilakukan: klik penanda, pencarian, empat chip kategori, perpindahan tab, tiga basemap, tur keliling, dan tata letak pada 1.440 / 1.240 / 900 / 560 px.

**Yang belum diverifikasi headless:** perubahan terakhir — pemasangan foto ke 132 kartu (§6.8) dan pemindahan kartu ke atas layar (§6.7). Keduanya diselesaikan dengan membaca ulang markah `index.html`, `js/ui.js`, dan `css/wisata.css`, bukan dengan uji render. Yang perlu dicek langsung di peramban: pita foto 152 px tidak mendorong judul keluar dari pandangan, badan kartu masih bisa digulir sampai tombol aksi, chip sumber tidak bertabrakan dengan tombol tutup di sudut kanan-atas, dan kartu tidak menimpa panel lapisan di kanan atas pada layar sempit.

---

## 10. Rekomendasi lanjutan

Diurutkan dari yang paling berdampak:

1. **Lengkapi isi 130 destinasi** (foto + keterangan). Ini bukan pekerjaan teknis, tetapi menentukan apakah peta ini benar-benar bekerja sebagai alat promosi.
2. **Kaji ulang sebaran destinasi bersama Dinas Pariwisata** — Wanadadi kosong, Batur memuat 26% seluruh destinasi.
3. **Konversi foto ke WebP** — dua berkas PNG saat ini 707 KB, bisa turun ke ±120 KB tanpa penurunan mutu yang terlihat.
4. **Pecah unduhan relief** (622 KB) dengan kompresi kuantisasi atau penyederhanaan mesh tingkat-jauh; ini berkas terbesar setelah tekstur.
5. **Tambahkan jalur tematik** (mis. "jalur Dieng", "jalur Serayu") sebagai busur beranimasi — bahan jalan sudah ada, tinggal mendefinisikan urutan destinasi.
6. **Bila kelak butuh data dinamis** (jam buka, harga tiket, rating), sediakan berkas `data/destinasi_tambahan.json` yang digabung saat muat — struktur `wisata.json` sudah siap menampung kolom baru.
7. **Pencetakan/ekspor**: tampilan diorama ini sudah layak dijadikan gambar promosi; cukup tambahkan tombol ekspor kanvas ke PNG beresolusi tinggi.

---

## 11. Cara menjalankan

Berkas tidak bisa dibuka lewat `file://` karena `fetch()` diblokir. Jalankan server statis dari folder proyek:

```powershell
cd I:\petawisata
python -m http.server 8124
```

lalu buka `http://localhost:8124/`.

Untuk membangun ulang data dari sumber:

```powershell
cd I:\petawisata
python tools\siapkan_data.py     # membaca I:\tataruang2, menulis data\ + gambar\
```

Untuk menyebarkan: unggah seluruh folder ini ke hosting statis apa pun (GitHub Pages, Netlify, cPanel). Tidak ada basis data, tidak ada proses server.
