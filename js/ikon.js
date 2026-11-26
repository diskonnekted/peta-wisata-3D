/* ═══════════════════════════════════════════════════════════════
   ikon.js — ikon penanda 3D per jenis objek wisata

   Setiap jenis digambar sebagai patung low-poly kecil dari beberapa
   primitif (kotak, tabung, kerucut, bola, ikosahedron), lalu digabung
   menjadi SATU BufferGeometry berwarna verteks. Hasilnya: satu
   InstancedMesh per jenis — 26 jenis tetap ±26 draw call.

   Ruang gambar ikon: y = 0 adalah alas pin, y naik ke atas, tinggi
   ±0,5–0,9 satuan. Skala layar diatur app.js.
   ═══════════════════════════════════════════════════════════════ */

window.PW = window.PW || {};

(function (PW) {
  'use strict';

  var T = THREE;

  /* ── pembantu membentuk primitif ─────────────────────────── */

  function tr(x, y, z) { return new T.Matrix4().makeTranslation(x, y, z); }
  function P(g, x, y, z, c) { return { g: g, m: tr(x, y, z), c: c }; }

  function kotak(w, h, d, x, y, z, c) {
    return P(new T.BoxGeometry(w, h, d), x, y, z, c);
  }
  function tabung(rt, rb, h, seg, x, y, z, c, buka) {
    return P(new T.CylinderGeometry(rt, rb, h, seg, 1, !!buka), x, y, z, c);
  }
  function kerucut(r, h, seg, x, y, z, c) {
    return P(new T.ConeGeometry(r, h, seg), x, y, z, c);
  }
  function bola(r, x, y, z, c, sx, sy, sz) {
    var g = new T.SphereGeometry(r, 10, 8);
    if (sx != null) {
      var a = sx, b = (sy == null ? sx : sy), d = (sz == null ? sx : sz);
      g.scale(a, b, d);
    }
    return P(g, x, y, z, c);
  }
  function gumpal(r, x, y, z, c) {
    return P(new T.IcosahedronGeometry(r, 0), x, y, z, c);
  }
  /** Piramida bersisi empat yang sisinya menghadap sumbu. */
  function limas(r, h, x, y, z, c) {
    var g = new T.ConeGeometry(r, h, 4);
    g.rotateY(Math.PI / 4);
    return P(g, x, y, z, c);
  }

  /* ── gambar tiap jenis ───────────────────────────────────── */

  var BENTUK = {

    /* Air terjun: dua tebing gelap, jatuhan air biru, kolam di bawah */
    'air-terjun': function () {
      return [
        kotak(0.26, 0.88, 0.30, -0.21, 0.44, 0, '#5b6b5e'),
        kotak(0.26, 0.88, 0.30, 0.21, 0.44, 0, '#546456'),
        kotak(0.17, 0.76, 0.10, 0, 0.42, 0.11, '#63c6de'),
        bola(0.17, 0, 0.07, 0.10, '#63c6de', 1, 0.44, 1),
        kotak(0.64, 0.07, 0.26, 0, 0.035, 0.05, '#41704f')
      ];
    },

    /* Gunung: kerucut bersegi enam berkaput salju */
    'gunung': function () {
      return [
        kerucut(0.40, 0.90, 6, 0, 0.45, 0, '#5f8a63'),
        kerucut(0.155, 0.30, 6, 0, 0.75, 0, '#efeadf')
      ];
    },

    /* Bukit: kubah hijau landai dengan rumpun di puncak */
    'bukit': function () {
      return [
        bola(0.34, 0, 0.005, 0, '#6ba45f', 1, 0.66, 0.9),
        bola(0.19, 0.24, 0.005, 0.05, '#7fb46a', 1, 0.7, 0.9),
        kerucut(0.055, 0.26, 6, 0, 0.35, 0, '#2f6b45')
      ];
    },

    /* Kawah: dinding kawah terbuka, air belerang, dua kepulan uap */
    'kawah': function () {
      return [
        tabung(0.38, 0.28, 0.30, 9, 0, 0.15, 0, '#5a5f4c', true),
        tabung(0.29, 0.29, 0.05, 9, 0, 0.07, 0, '#7fd6c8'),
        bola(0.09, -0.05, 0.35, 0.02, '#e8eeea'),
        bola(0.065, 0.08, 0.44, -0.03, '#e8eeea')
      ];
    },

    /* Telaga: cekungan bertalud tanah dengan permukaan air */
    'telaga': function () {
      return [
        tabung(0.34, 0.30, 0.13, 12, 0, 0.065, 0, '#5f7a55', true),
        tabung(0.34, 0.34, 0.03, 12, 0, 0.125, 0, '#5f7a55'),
        tabung(0.27, 0.27, 0.05, 14, 0, 0.09, 0, '#46a7d4')
      ];
    },

    /* Goa: massa batu dengan mulut gelap */
    'goa': function () {
      return [
        kotak(0.60, 0.64, 0.34, 0, 0.32, 0, '#7a7364'),
        kotak(0.26, 0.34, 0.10, 0, 0.19, 0.16, '#262b26'),
        gumpal(0.13, -0.26, 0.10, 0.14, '#8b8474'),
        gumpal(0.10, 0.28, 0.07, 0.15, '#8b8474')
      ];
    },

    /* Pemandian: kolam bertepi batu dengan uap air panas */
    'pemandian': function () {
      return [
        tabung(0.40, 0.36, 0.15, 14, 0, 0.075, 0, '#e2d8c6', true),
        tabung(0.40, 0.40, 0.03, 14, 0, 0.15, 0, '#e2d8c6'),
        tabung(0.33, 0.33, 0.05, 14, 0, 0.11, 0, '#4fbccb'),
        bola(0.075, -0.05, 0.22, 0.02, '#f0f6f4'),
        bola(0.055, 0.07, 0.31, -0.02, '#f0f6f4')
      ];
    },

    /* Arung jeram: perahu karet di atas arus, tiga pendayung */
    'arung-jeram': function () {
      return [
        tabung(0.32, 0.32, 0.10, 12, 0, 0.05, 0, '#3f9ec9'),
        kotak(0.42, 0.08, 0.24, 0, 0.14, 0, '#d98b3a'),
        kotak(0.05, 0.05, 0.30, 0, 0.17, 0, '#b8712a'),
        bola(0.055, -0.11, 0.22, 0, '#c2553f'),
        bola(0.055, 0.01, 0.22, 0, '#2f4f7a'),
        bola(0.055, 0.13, 0.22, 0, '#c2553f'),
        P(new T.CylinderGeometry(0.014, 0.014, 0.26, 5), 0.24, 0.28, 0, '#8a6a3a')
      ];
    },

    /* Bumi perkemahan: tenda piramid, tiang bendera */
    'kemah': function () {
      return [
        limas(0.36, 0.52, 0, 0.26, 0, '#d09a4a'),
        kotak(0.16, 0.20, 0.02, 0, 0.10, 0.185, '#6b4a22'),
        P(new T.CylinderGeometry(0.012, 0.012, 0.28, 5), 0, 0.66, 0, '#8a8f86'),
        kotak(0.16, 0.09, 0.01, 0.085, 0.75, 0, '#c2553f')
      ];
    },

    /* Kebun / agrowisata: petak tanam berbaris */
    'kebun': function () {
      var b = [
        kotak(0.56, 0.06, 0.44, 0, 0.03, 0, '#7fae63'),
        kotak(0.52, 0.02, 0.05, 0, 0.07, -0.13, '#5f8f47'),
        kotak(0.52, 0.02, 0.05, 0, 0.07, 0.13, '#5f8f47')
      ];
      for (var i = 0; i < 4; i++) {
        var x = -0.18 + i * 0.12;
        b.push(bola(0.075, x, 0.11, -0.13, '#3f7a46', 1, 0.9, 1));
        b.push(bola(0.075, x, 0.11, 0.13, '#478752', 1, 0.9, 1));
      }
      return b;
    },

    /* Hutan: tiga pohon runcing berbeda tinggi */
    'hutan': function () {
      return [
        kerucut(0.17, 0.62, 6, 0.02, 0.46, 0, '#2f6b45'),
        kerucut(0.13, 0.48, 6, -0.19, 0.37, 0.04, '#39784c'),
        kerucut(0.15, 0.54, 6, 0.21, 0.41, -0.05, '#356f48'),
        tabung(0.03, 0.035, 0.18, 5, 0.02, 0.09, 0, '#6b5334')
      ];
    },

    /* Formasi batu / pasir: bongkahan bertumpuk di atas alas */
    'batu': function () {
      return [
        tabung(0.34, 0.30, 0.05, 10, 0, 0.025, 0, '#a8ab8f'),
        gumpal(0.20, 0, 0.20, 0, '#8b8478'),
        gumpal(0.13, 0.21, 0.12, 0.05, '#9a9384'),
        gumpal(0.10, -0.19, 0.09, 0.06, '#7d7768')
      ];
    },

    /* Panorama: menara pandang berkeping empat */
    'panorama': function () {
      return [
        tabung(0.26, 0.30, 0.08, 8, 0, 0.04, 0, '#6f6a5e'),
        kotak(0.05, 0.42, 0.05, -0.13, 0.27, -0.13, '#7d7768'),
        kotak(0.05, 0.42, 0.05, 0.13, 0.27, -0.13, '#7d7768'),
        kotak(0.05, 0.42, 0.05, -0.13, 0.27, 0.13, '#7d7768'),
        kotak(0.05, 0.42, 0.05, 0.13, 0.27, 0.13, '#7d7768'),
        kotak(0.50, 0.05, 0.50, 0, 0.505, 0, '#8a8172'),
        kotak(0.50, 0.04, 0.04, 0, 0.565, 0.21, '#b9b1a0'),
        kotak(0.50, 0.04, 0.04, 0, 0.565, -0.21, '#b9b1a0'),
        kotak(0.04, 0.04, 0.50, 0.21, 0.565, 0, '#b9b1a0'),
        kotak(0.04, 0.04, 0.50, -0.21, 0.565, 0, '#b9b1a0')
      ];
    },

    /* Sarana olahraga: papan sasaran pada tiang */
    'olahraga': function () {
      var p1 = new T.CylinderGeometry(0.28, 0.28, 0.04, 14); p1.rotateX(Math.PI / 2);
      var p2 = new T.CylinderGeometry(0.17, 0.17, 0.04, 14); p2.rotateX(Math.PI / 2);
      var p3 = new T.CylinderGeometry(0.07, 0.07, 0.04, 12); p3.rotateX(Math.PI / 2);
      return [
        kotak(0.05, 0.44, 0.05, 0, 0.22, -0.04, '#7d7768'),
        P(p1, 0, 0.50, 0.00, '#e8e4da'),
        P(p2, 0, 0.50, 0.025, '#c2553f'),
        P(p3, 0, 0.50, 0.05, '#e8e4da')
      ];
    },

    /* Kuliner: mangkuk di atas piring dengan uap */
    'kuliner': function () {
      return [
        tabung(0.34, 0.34, 0.035, 14, 0, 0.02, 0, '#efe6d6'),
        tabung(0.30, 0.20, 0.20, 14, 0, 0.14, 0, '#c2553f', true),
        tabung(0.30, 0.30, 0.02, 14, 0, 0.24, 0, '#a8452f'),
        bola(0.075, -0.06, 0.31, 0.03, '#f2f5f0'),
        bola(0.055, 0.06, 0.39, -0.02, '#f2f5f0')
      ];
    },

    /* Taman rekreasi: kincir ria */
    'taman': function () {
      return [
        kotak(0.05, 0.44, 0.05, -0.13, 0.22, 0, '#6b6a66'),
        kotak(0.05, 0.44, 0.05, 0.13, 0.22, 0, '#6b6a66'),
        P(new T.TorusGeometry(0.24, 0.042, 6, 16), 0, 0.48, 0, '#e0a53a'),
        kotak(0.46, 0.025, 0.025, 0, 0.48, 0, '#e0a53a'),
        kotak(0.025, 0.46, 0.025, 0, 0.48, 0, '#e0a53a'),
        tabung(0.05, 0.05, 0.08, 8, 0, 0.48, 0, '#c47a12'),
        kotak(0.10, 0.08, 0.06, 0, 0.27, 0.02, '#c2553f'),
        kotak(0.09, 0.07, 0.06, 0.21, 0.29, 0.02, '#3f7a9c')
      ];
    },

    /* Desa wisata: dua rumah beratap pelana di halaman */
    'desa': function () {
      return [
        tabung(0.40, 0.44, 0.04, 12, 0, 0.02, 0, '#8fb06a'),
        kotak(0.28, 0.20, 0.24, -0.10, 0.14, 0.02, '#e8dfcd'),
        limas(0.24, 0.17, -0.10, 0.335, 0.02, '#b4644a'),
        kotak(0.04, 0.10, 0.02, -0.10, 0.09, 0.145, '#6b4a32'),
        kotak(0.21, 0.16, 0.20, 0.19, 0.12, -0.06, '#ded4c0'),
        limas(0.19, 0.14, 0.19, 0.27, -0.06, '#a85a42')
      ];
    },

    /* Masjid: kubah, menara, bulan sabit */
    'masjid': function () {
      var kubah = new T.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      var puncak = new T.SphereGeometry(0.065, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      return [
        kotak(0.34, 0.24, 0.30, 0, 0.13, 0, '#e9e5da'),
        P(kubah, 0, 0.25, 0, '#dfe6dd'),
        tabung(0.055, 0.065, 0.46, 8, 0.24, 0.24, -0.08, '#e9e5da'),
        P(puncak, 0.24, 0.47, -0.08, '#a8b8a2'),
        tabung(0.008, 0.008, 0.09, 4, 0.24, 0.55, -0.08, '#c9b26a')
      ];
    },

    /* Candi: tubuh berundak dan puncak meruncing */
    'candi': function () {
      return [
        kotak(0.56, 0.14, 0.46, 0, 0.07, 0, '#9c9482'),
        kotak(0.40, 0.14, 0.34, 0, 0.21, 0, '#a8a08c'),
        kotak(0.28, 0.14, 0.24, 0, 0.35, 0, '#b3ab96'),
        kotak(0.10, 0.12, 0.02, 0, 0.21, 0.175, '#5a5448'),
        kerucut(0.115, 0.26, 4, 0, 0.55, 0, '#8c8474')
      ];
    },

    /* Makam / situs: batu nisan di atas landasan, pohon di sisi */
    'makam': function () {
      return [
        kotak(0.56, 0.06, 0.36, 0, 0.03, 0, '#cfc7b6'),
        kotak(0.28, 0.16, 0.20, -0.04, 0.14, 0.02, '#7f8b72'),
        kotak(0.10, 0.34, 0.05, 0.14, 0.23, -0.04, '#cdc5b2'),
        kerucut(0.055, 0.09, 4, 0.14, 0.44, -0.04, '#cdc5b2'),
        kerucut(0.12, 0.34, 6, -0.22, 0.31, -0.10, '#2f6b45'),
        tabung(0.02, 0.025, 0.16, 5, -0.22, 0.08, -0.10, '#6b5334')
      ];
    },

    /* Pendopo / bangunan lama: atap joglo dua lapis di atas saka */
    'pendopo': function () {
      return [
        kotak(0.54, 0.06, 0.42, 0, 0.03, 0, '#d9cfc0'),
        tabung(0.028, 0.028, 0.28, 6, -0.17, 0.20, -0.12, '#a89b86'),
        tabung(0.028, 0.028, 0.28, 6, 0.17, 0.20, -0.12, '#a89b86'),
        tabung(0.028, 0.028, 0.28, 6, -0.17, 0.20, 0.12, '#a89b86'),
        tabung(0.028, 0.028, 0.28, 6, 0.17, 0.20, 0.12, '#a89b86'),
        limas(0.46, 0.20, 0, 0.42, 0, '#8a4a3a'),
        limas(0.30, 0.18, 0, 0.57, 0, '#7a3f32')
      ];
    },

    /* Museum / cagar budaya: bangunan berkolom */
    'museum': function () {
      var b = [
        kotak(0.56, 0.06, 0.36, 0, 0.03, 0, '#cfc6b2'),
        kotak(0.48, 0.30, 0.24, 0, 0.21, -0.03, '#ddd3bd'),
        kotak(0.58, 0.07, 0.38, 0, 0.395, 0, '#b8ab90'),
        kotak(0.10, 0.15, 0.02, 0, 0.14, 0.115, '#6b6357')
      ];
      for (var i = 0; i < 4; i++) {
        b.push(tabung(0.032, 0.032, 0.32, 6, -0.18 + i * 0.12, 0.19, 0.15, '#e6dcc6'));
      }
      return b;
    },

    /* Pasar: deret kanopi bergaris */
    'pasar': function () {
      var b = [
        kotak(0.52, 0.04, 0.36, 0, 0.02, 0, '#cfc7b6'),
        kotak(0.44, 0.18, 0.30, 0, 0.13, 0, '#e2d9c6')
      ];
      for (var i = 0; i < 4; i++) {
        var aw = new T.BoxGeometry(0.14, 0.03, 0.36);
        aw.rotateZ(i % 2 ? -0.42 : 0.42);
        b.push(P(aw, -0.19 + i * 0.127, 0.29, 0, i % 2 ? '#c2553f' : '#e8e2d2'));
      }
      return b;
    },

    /* Fasilitas kesehatan: balok putih bertanda salib */
    'kesehatan': function () {
      return [
        kotak(0.38, 0.48, 0.32, 0, 0.24, 0, '#eeeeea'),
        kotak(0.26, 0.05, 0.02, 0, 0.33, 0.17, '#c0392b'),
        kotak(0.05, 0.20, 0.02, 0, 0.33, 0.17, '#c0392b'),
        kotak(0.42, 0.06, 0.36, 0, 0.51, 0, '#b9bcb4')
      ];
    },

    /* Bangunan kota: dua massa gedung */
    'kota': function () {
      return [
        kotak(0.34, 0.44, 0.28, -0.06, 0.22, 0, '#b9c2c9'),
        kotak(0.24, 0.30, 0.24, 0.20, 0.15, 0.04, '#a8b2ba'),
        kotak(0.38, 0.05, 0.32, -0.06, 0.465, 0, '#8f9aa3')
      ];
    }
  };

  /* ── nama panjang tiap jenis (untuk kartu & daftar) ──────── */

  var NAMA = {
    'air-terjun': 'Air Terjun / Curug',
    'gunung': 'Gunung',
    'bukit': 'Bukit',
    'kawah': 'Kawah Gunung Api',
    'telaga': 'Telaga / Danau',
    'goa': 'Goa',
    'pemandian': 'Pemandian Air',
    'arung-jeram': 'Arung Jeram',
    'kemah': 'Bumi Perkemahan',
    'kebun': 'Kebun / Agrowisata',
    'hutan': 'Hutan & Cagar Alam',
    'batu': 'Formasi Batu',
    'panorama': 'Panorama / Menara Pandang',
    'olahraga': 'Sarana Olahraga',
    'kuliner': 'Kuliner',
    'taman': 'Taman Rekreasi',
    'desa': 'Desa Wisata',
    'masjid': 'Masjid',
    'candi': 'Candi',
    'makam': 'Makam / Situs',
    'pendopo': 'Pendopo / Bangunan Lama',
    'museum': 'Museum / Cagar Budaya',
    'pasar': 'Pasar',
    'kesehatan': 'Fasilitas Kesehatan',
    'kota': 'Bangunan Kota'
  };

  /* ── penggolong nama → jenis ─────────────────────────────── */

  // Urutan penting: aturan yang lebih khas diperiksa lebih dulu,
  // mis. "Bukit Watu Sodong" harus jadi bukit, bukan batu.
  var ATURAN = [
    ['candi', /candi/],
    ['makam', /makam|pemakaman|situs|panembahan|keramat/],
    ['pendopo', /pendopo|kota lama/],
    ['museum', /museum/],
    ['masjid', /masjid|musala|musholla/],
    ['air-terjun', /curug|air terjun|grojogan/],
    ['kawah', /kawah/],
    ['telaga', /telaga|danau|waduk|situ\b|sendang|embung/],
    ['goa', /\bgoa\b|\bgua\b/],
    ['pemandian', /air panas|hot spring|hot water|pemandian|kolam|waterpark|water park|tirta|pancuran/],
    ['arung-jeram', /rafting|arung jeram/],
    ['kemah', /camping|camp ground|camp area|bumi perkemahan|kemah/],
    ['kebun', /kebun|agrowisata|agro wisata|perkebunan/],
    ['hutan', /alas\b|cagar|wana wisata|hutan|taman nasional/],
    ['panorama', /panorama|sunrise|matahari terbit|gardu|angkruk/],
    ['olahraga', /lapangan tembak|tembak|stadion/],
    ['kuliner', /caffe|cafe|kuliner|rest area|warung|gubug tani|rumah makan/],
    ['bukit', /bukit|punthuk|hill/],
    ['gunung', /gunung|puncak/],
    ['batu', /\bwatu\b|\bbatu\b|stone|pasir/],
    ['taman', /park|taman/]
  ];

  var PETA_FASILITAS = {
    park: 'taman',
    civic: 'pendopo',
    religious: 'masjid',
    health: 'kesehatan',
    commercial: 'pasar',
    heritage: 'museum',
    sports: 'olahraga'
  };

  /** Tentukan jenis ikon sebuah destinasi (atau fasilitas kota). */
  PW.jenisIkon = function (it, jenis) {
    if (!it) return 'kota';
    if (jenis === 'kota') return PETA_FASILITAS[it.ikon] || 'kota';

    var kat = String(it.kategori || '');
    if (/desa/i.test(kat)) return 'desa';

    var nama = String(it.nama || '').toLowerCase();
    for (var i = 0; i < ATURAN.length; i++) {
      if (ATURAN[i][1].test(nama)) return ATURAN[i][0];
    }

    if (/religi/i.test(kat)) return 'makam';
    if (/buatan/i.test(kat)) return 'taman';
    return 'bukit';
  };

  PW.namaJenis = function (kunci) { return NAMA[kunci] || 'Destinasi'; };

  /* ── penggabung primitif → satu geometri berwarna verteks ── */

  function gabung(bagian) {
    var pos = [], nor = [], col = [];
    var i, k, c, ps, ns;

    for (i = 0; i < bagian.length; i++) {
      var b = bagian[i];
      var g = b.g.index ? b.g.toNonIndexed() : b.g;
      if (b.m) g.applyMatrix4(b.m);
      if (!g.attributes.normal) g.computeVertexNormals();

      c = PW.warna(b.c);
      ps = g.attributes.position.array;
      ns = g.attributes.normal.array;
      for (k = 0; k < ps.length; k += 3) {
        pos.push(ps[k], ps[k + 1], ps[k + 2]);
        nor.push(ns[k], ns[k + 1], ns[k + 2]);
        col.push(c.r, c.g, c.b);
      }
    }

    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }

  /* ── pabrik mesh ─────────────────────────────────────────── */

  PW.PANGKAL_IKON = 0.06;   // tebal piringan alas; ikon menapak di atasnya

  var cacheGeo = {};
  var matIkon = null;

  PW.materialIkon = function () {
    if (!matIkon) {
      matIkon = new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.58,
        metalness: 0.04,
        side: T.DoubleSide
      });
    }
    return matIkon;
  };

  /** Geometri ikon (di-cache) — sudah dinaikkan setebal alas. */
  PW.geoIkon = function (kunci) {
    if (cacheGeo[kunci]) return cacheGeo[kunci];
    var buat = BENTUK[kunci] || BENTUK.kota;
    var g = gabung(buat());
    g.translate(0, PW.PANGKAL_IKON, 0);
    cacheGeo[kunci] = g;
    return g;
  };

  /** Alas: piringan tipis menempel di permukaan relief. Ikon berdiri
      langsung di atasnya — tidak ada jarum penunjuk, karena peta ini
      media promosi, bukan peta navigasi. Warna putih agar warna
      kategori dari instanceColor yang tampil. Materialnya terpisah
      dari material ikon: three menyusun program shader per material,
      dan mesh ber-instanceColor tidak boleh berbagi material dengan
      ikon yang tidak punya instanceColor. */
  var geoAlas = null;
  var matAlas = null;

  PW.bangunAlas = function (jml) {
    if (!geoAlas) {
      var piring = new T.CylinderGeometry(0.36, 0.41, 0.06, 14);
      geoAlas = gabung([P(piring, 0, 0.03, 0, '#ffffff')]);
    }
    if (!matAlas) {
      matAlas = new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.62,
        metalness: 0.04
      });
    }
    var mesh = new T.InstancedMesh(geoAlas, matAlas, jml);
    mesh.name = 'penanda-alas';
    mesh.frustumCulled = false;
    return mesh;
  };

  /** Satu InstancedMesh berisi semua penanda dengan jenis yang sama. */
  PW.bangunIkon = function (kunci, jml) {
    var mesh = new T.InstancedMesh(PW.geoIkon(kunci), PW.materialIkon(), jml);
    mesh.name = 'penanda-' + kunci;
    mesh.frustumCulled = false;
    return mesh;
  };

  PW.daftarJenisIkon = function () { return Object.keys(BENTUK); };

})(window.PW);
