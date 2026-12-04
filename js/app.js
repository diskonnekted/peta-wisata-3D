/* ═══════════════════════════════════════════════════════════════
   app.js — panggung tiga dimensi, interaksi, dan alur cerita peta
   ═══════════════════════════════════════════════════════════════ */

window.PW = window.PW || {};

(function (PW) {
  'use strict';

  var T = THREE;
  var state = PW.state;
  var $ = function (s) { return document.querySelector(s); };
  var angka = function (n) { return (n || 0).toLocaleString('id-ID'); };

  /* ── keadaan panggung ────────────────────────────────────── */

  var scene, kamera, renderer, kontrol, kanvas;
  var jam = new T.Clock();
  var terrain, landasan;
  var grup = {};
  var penanda, sorotan;
  var titik = [];              // seluruh penanda (wisata + fasilitas)
  var petaIndeks = [];         // instanceId → titik
  var tekstur = {};
  var M_PER_UNIT = 614;

  /* ukuran penanda di layar, dalam piksel CSS */
  var PX_PENANDA = 30;
  var SKALA_PILIH = 1.3;
  var JARAK_LABEL = 5;         // celah label di atas ujung ikon
  PW.PX_PENANDA = PX_PENANDA;
  PW.SKALA_PILIH = SKALA_PILIH;

  var LEBAR_JALAN = [0.082, 0.06, 0.04, 0.028, 0.03];
  var WARNA_JALAN = ['#f7ecce', '#f2e3c2', '#efe8da', '#e8e4dc', '#6b5f56'];
  var LEBAR_SUNGAI = [0.022, 0.034, 0.052];
  var WARNA_SUNGAI = ['#86c0dd', '#69a8ce', '#4d93bf'];

  var jarakTerakhir = -1;
  var waktuTerakhir = 0;
  var labelPool = [];
  var labelWilayahPool = [];
  var terpilih = null;
  var hoverId = null;
  var kelilingAktif = false;
  var kelilingJam = 0;
  var urutKeliling = [];
  var indeksKeliling = 0;
  var terbang = null;

  /* ── utilitas kecil ─────────────────────────────────────── */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ═══════════ panggung ═══════════ */

  function siapkanPanggung() {
    kanvas = document.createElement('canvas');
    $('#kanvas').appendChild(kanvas);

    renderer = new T.WebGLRenderer({
      canvas: kanvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearAlpha(0);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.NoToneMapping;

    scene = new T.Scene();

    kamera = new T.PerspectiveCamera(42, 1, 0.35, 3000);
    kamera.position.set(0, 88, 118);

    kontrol = new T.OrbitControls(kamera, kanvas);
    kontrol.enableDamping = true;
    kontrol.dampingFactor = 0.075;
    kontrol.rotateSpeed = 0.52;
    kontrol.zoomSpeed = 0.9;
    kontrol.panSpeed = 0.55;
    kontrol.screenSpacePanning = false;
    kontrol.minDistance = 2.2;
    kontrol.maxDistance = 300;
    kontrol.minPolarAngle = 0.10;
    kontrol.maxPolarAngle = Math.PI * 0.492;
    kontrol.target.set(-3, 1.2, 2);

    var langit = new T.HemisphereLight(
      PW.warna('#dcefff'), PW.warna('#6a5940'), 0.62
    );
    scene.add(langit);

    var matahari = new T.DirectionalLight(PW.warna('#fff2dc'), 0.86);
    matahari.position.set(-62, 104, 68);
    scene.add(matahari);

    var isi = new T.DirectionalLight(PW.warna('#b9d5ff'), 0.30);
    isi.position.set(74, 42, -66);
    scene.add(isi);

    window.addEventListener('resize', ubahUkuran);
    ubahUkuran();
  }

  function ubahUkuran() {
    var l = window.innerWidth;
    var t = window.innerHeight;
    renderer.setSize(l, t);
    kamera.aspect = l / t;
    kamera.updateProjectionMatrix();
  }

  /* ═══════════ pemuatan dan pembangunan ═══════════ */

  var TAHAP_AWAL = ['ringkasan', 'wisata', 'info', 'foto', 'galeri', 'kecamatan', 'banjarnegara_terrain', 'fasilitas_kota'];
  var TAHAP_LANJUT = ['desa', 'jalan', 'sungai', 'banjarnegara_water',
    'banjarnegara_buildings', 'banjarnegara_trees',
    'banjarnegara_forest_clumps'];

  var STATUS = {
    ringkasan: 'Membaca ringkasan wilayah…',
    wisata: 'Memuat destinasi wisata…',
    info: 'Menyiapkan keterangan destinasi…',
    foto: 'Memasang foto destinasi…',
    galeri: 'Memuat galeri foto destinasi…',
    kecamatan: 'Menyiapkan batas kecamatan…',
    banjarnegara_terrain: 'Membangun relief Pegunungan Dieng…',
    fasilitas_kota: 'Menandai fasilitas pusat kota…',
    desa: 'Menggambar batas desa…',
    jalan: 'Menelusuri jaringan jalan…',
    sungai: 'Mengalirkan sungai…',
    banjarnegara_water: 'Mengisi waduk dan danau…',
    banjarnegara_buildings: 'Menata permukiman penduduk…',
    banjarnegara_trees: 'Menumbuhkan tutupan vegetasi…',
    banjarnegara_forest_clumps: 'Menghijaukan lereng…'
  };

  function mulai() {
    PW.ui.pemuatan(3, STATUS.ringkasan);

    siapkanPanggung();

    PW.muatBertahap(TAHAP_AWAL, function (nama, i, n) {
      PW.ui.pemuatan(3 + (i / n) * 52, STATUS[nama] || 'Memuat…');
    }).then(function (hasil) {
      PW.ringkasan = hasil.ringkasan;
      PW.wisata = hasil.wisata;
      PW.info = hasil.info || {};
      PW.foto = hasil.foto || {};
      PW.galeri = hasil.galeri || {};
      PW.kecamatan = hasil.kecamatan;
      PW.fasilitas = hasil.fasilitas_kota || [];

      M_PER_UNIT = (PW.ringkasan.dimensi_km[0] * 1000) / 100;

      bangunTerrain(hasil.banjarnegara_terrain);
      bangunKecamatan(hasil.kecamatan);
      bangunPenanda();
      bangunSorotan();
      pasangInteraksi();

      PW.ui.pasang(aksi);
      PW.ui.gambarDaftar();
      siapkanKamera();

      PW.ui.pemuatan(58, 'Menyusun isi peta…');

      return PW.muatBertahap(TAHAP_LANJUT, function (nama, i, n) {
        PW.ui.pemuatan(58 + (i / n) * 40, STATUS[nama] || 'Memuat…');
      }, function (nama, isi) {
        pasangLapisan(nama, isi);
        // beri kesempatan peramban menggambar sebelum lanjut
        return new Promise(function (r) { setTimeout(r, 12); });
      });
    }).then(function () {
      PW.ui.pemuatan(100, 'Siap dijelajahi');
      $('#muat-mulai').hidden = false;
      $('#muat-status').textContent = '132 destinasi · 20 kecamatan · 278 desa';
      $('#muat-mulai').addEventListener('click', masuk);
      mulaiGambar();
    }).catch(function (e) {
      console.error(e);
      $('#muat-status').textContent = 'Terjadi kesalahan: ' + e.message;
    });
  }

  /* ═══════════ pembangunan lapisan ═══════════ */

  function bangunTerrain(data) {
    terrain = PW.bangunTerrain(data);
    scene.add(terrain);

    landasan = PW.bangunLandasan(data, terrain, 3.2);
    scene.add(landasan);

    grup.terrain = terrain;
  }

  function bangunKecamatan(daftar) {
    var arcs = [], i, j;
    for (i = 0; i < daftar.length; i++) {
      for (j = 0; j < daftar[i].r.length; j++) arcs.push(daftar[i].r[j]);
    }

    // garis alas gelap supaya batas terbaca di atas relief terang
    var alas = PW.pita(arcs, {
      lebar: 0.115, warna: '#20402c', lift: 0.024, alfa: 0.16, kasar: 1
    });
    if (alas) { alas.name = 'kecamatan-alas'; scene.add(alas); grup.kecamatanAlas = alas; }

    var garis = PW.pita(arcs, {
      lebar: 0.062, warna: '#fdfbf2', lift: 0.03, alfa: 0.92, kasar: 1
    });
    if (garis) { garis.name = 'kecamatan'; scene.add(garis); grup.kecamatan = garis; }
  }

  function pasangLapisan(nama, isi) {
    if (nama === 'desa') {
      var arcs = [], i, j;
      for (i = 0; i < isi.length; i++) {
        for (j = 0; j < isi[i].r.length; j++) arcs.push(isi[i].r[j]);
      }
      var m = PW.pita(arcs, {
        lebar: 0.032, warna: '#f4f7ee', lift: 0.026, alfa: 0.34, kasar: 1
      });
      if (m) { m.name = 'desa'; m.visible = state.lapisan.desa; scene.add(m); grup.desa = m; }
    }

    else if (nama === 'jalan') {
      var lbr = isi.garis.map(function (_, k) { return LEBAR_JALAN[isi.kelas[k]] || 0.03; });
      var m2 = PW.pita(isi.garis, {
        lebar: lbr, kelas: isi.kelas, warna: WARNA_JALAN,
        lift: 0.019, kasar: 0.85
      });
      if (m2) { m2.name = 'jalan'; m2.visible = state.lapisan.jalan; scene.add(m2); grup.jalan = m2; }
    }

    else if (nama === 'sungai') {
      var lbr2 = isi.garis.map(function (_, k) { return LEBAR_SUNGAI[isi.lebar[k]] || 0.02; });
      var m3 = PW.pita(isi.garis, {
        lebar: lbr2, kelas: isi.lebar, warna: WARNA_SUNGAI,
        lift: 0.017, kasar: 0.3
      });
      if (m3) { m3.name = 'sungai'; m3.visible = state.lapisan.sungai; scene.add(m3); grup.sungai = m3; }
    }

    else if (nama === 'banjarnegara_water') {
      var m4 = PW.bangunAir(isi);
      if (m4) { m4.visible = state.lapisan.air; scene.add(m4); grup.air = m4; }
    }

    else if (nama === 'banjarnegara_buildings') {
      var m5 = PW.bangunBangunan(isi);
      m5.visible = state.lapisan.bangunan;
      scene.add(m5);
      grup.bangunan = m5;
    }

    else if (nama === 'banjarnegara_trees' || nama === 'banjarnegara_forest_clumps') {
      if (!grup.vegetasi) grup.vegetasi = new T.Group();
      if (nama === 'banjarnegara_trees') {
        grup.pohon = PW.bangunPohon(isi, 16000);
        grup.vegetasi.add(grup.pohon);
      } else {
        grup.rumpun = PW.bangunRumpun(isi);
        grup.vegetasi.add(grup.rumpun);
      }
      if (!grup.vegetasi.parent) scene.add(grup.vegetasi);
      grup.vegetasi.visible = state.lapisan.vegetasi;
    }
  }

  /* ═══════════ penanda ═══════════ */

  function bangunPenanda() {
    var daftar = [];
    var i;

    for (i = 0; i < PW.wisata.length; i++) {
      daftar.push({ data: PW.wisata[i], jenis: 'wisata' });
    }
    for (i = 0; i < PW.fasilitas.length; i++) {
      daftar.push({ data: PW.fasilitas[i], jenis: 'kota' });
    }

    titik = daftar.map(function (d, k) {
      var it = d.data;
      var warna = d.jenis === 'kota'
        ? '#5c6a76'
        : PW.infoKategori(it.kategori).warna;
      return {
        indeks: k,
        data: it,
        jenis: d.jenis,
        ikon: PW.jenisIkon(it, d.jenis),
        x: it.x,
        y: it.z * PW.S,
        z: -it.y,
        warna: warna,
        tampil: true,
        skala: 1
      };
    });

    // kelompokkan penanda per jenis ikon → satu InstancedMesh per jenis
    var perIkon = {};
    for (i = 0; i < titik.length; i++) {
      var kunci = titik[i].ikon;
      (perIkon[kunci] || (perIkon[kunci] = [])).push(titik[i]);
    }

    penanda = { ikon: {}, semua: [] };

    penanda.alas = PW.bangunAlas(titik.length);
    penanda.alas.userData.indeks = titik.map(function (t) { return t.indeks; });
    scene.add(penanda.alas);
    penanda.semua.push(penanda.alas);

    Object.keys(perIkon).forEach(function (kunci) {
      var anggota = perIkon[kunci];
      var mesh = PW.bangunIkon(kunci, anggota.length);
      mesh.userData.indeks = anggota.map(function (t) { return t.indeks; });
      for (var j = 0; j < anggota.length; j++) {
        anggota[j].mesh = mesh;
        anggota[j].slot = j;
      }
      penanda.ikon[kunci] = mesh;
      penanda.semua.push(mesh);
      scene.add(mesh);
    });

    var c = new T.Color();
    for (i = 0; i < titik.length; i++) {
      c.copy(PW.warna(titik[i].warna));
      penanda.alas.setColorAt(i, c);
    }
    if (penanda.alas.instanceColor) penanda.alas.instanceColor.needsUpdate = true;

    perbaruiTampilPenanda();
  }

  function bangunSorotan() {
    sorotan = PW.bangunSorotan();
    scene.add(sorotan);
  }

  function titikTampil(t) {
    if (t.jenis === 'kota') return !!state.lapisan.fasilitas;
    return state.kategori[t.data.kategori] !== false && PW.ui.terlihat(t.data);
  }

  var dummy = new T.Object3D();

  function perbaruiTampilPenanda() {
    var tampak = 0;
    for (var i = 0; i < titik.length; i++) {
      var t = titik[i];
      t.tampil = titikTampil(t);
      if (t.tampil) tampak++;
    }
    $('#tab-jumlah').textContent = angka(PW.ui.daftarTersaring().length);
    perbaruiMatriksPenanda();
    return tampak;
  }

  function perbaruiMatriksPenanda() {
    var jarak = kamera.position.distanceTo(kontrol.target);
    // tinggi dunia untuk satu piksel pada jarak target
    var tinggiDunia = 2 * jarak * Math.tan((kamera.fov * Math.PI) / 360);
    var unitPerPiksel = tinggiDunia / window.innerHeight;
    // tinggi ikon (alas tipis 0,06 + ikon ±0,9) di layar
    var tinggiIkon = PW.PX_PENANDA * unitPerPiksel;
    var dasar = clamp(tinggiIkon / 0.96, 0.02, 4.8);

    var kotor = {};

    for (var i = 0; i < titik.length; i++) {
      var t = titik[i];
      var s = t.tampil ? dasar * (t.data.id === (terpilih && terpilih.id) ? PW.SKALA_PILIH : 1) : 0;

      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();

      penanda.alas.setMatrixAt(i, dummy.matrix);
      t.mesh.setMatrixAt(t.slot, dummy.matrix);
      kotor[t.mesh.uuid] = t.mesh;

      t.skala = s;
    }

    penanda.alas.instanceMatrix.needsUpdate = true;
    for (var k in kotor) kotor[k].instanceMatrix.needsUpdate = true;
    jarakTerakhir = jarak;
  }

  function tandaSorotan(t) {
    if (!t) { sorotan.visible = false; return; }
    sorotan.visible = true;
    sorotan.position.set(t.x, t.y + 0.01, t.z);
    var s = 0.9 + t.skala * 0.6;
    sorotan.userData.dasar = s;
    var tiang = sorotan.getObjectByName('tiang');
    var tinggi = 1.6 + s * 0.9;
    tiang.scale.set(s, tinggi, s);
    tiang.position.y = tinggi / 2;
  }

  /* ═══════════ label ═══════════ */

  function ambilLabel(pool, kelas) {
    var d = pool.find(function (x) { return !x.dataset.pakai; });
    if (!d) {
      d = document.createElement('div');
      d.className = kelas;
      $('#label-layer').appendChild(d);
      pool.push(d);
    }
    d.dataset.pakai = '1';
    return d;
  }

  function lepasLabel(pool) {
    for (var i = 0; i < pool.length; i++) {
      pool[i].dataset.pakai = '';
      pool[i].style.display = 'none';
    }
  }

  function tumpang(a, b) {
    return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
  }

  var v3 = new T.Vector3();
  var kuaterniTerbalik = new T.Quaternion();

  function perbaruiLabel() {
    if (!kanvas) return;
    var L = window.innerWidth, Ti = window.innerHeight;
    var kotak = [];
    var i;

    /* label wilayah */
    lepasLabel(labelWilayahPool);
    var jarak = kamera.position.distanceTo(kontrol.target);
    if (state.lapisan.labelWilayah && jarak > 26 && PW.kecamatan) {
      var kandidat = [];
      for (i = 0; i < PW.kecamatan.length; i++) {
        var k = PW.kecamatan[i];
        v3.set(k.label[0], k.label[2] * PW.S, -k.label[1]);
        v3.project(kamera);
        if (v3.z > 1) continue;
        var sx = (v3.x * 0.5 + 0.5) * L;
        var sy = (-v3.y * 0.5 + 0.5) * Ti;
        if (sx < 40 || sx > L - 90 || sy < 60 || sy > Ti - 40) continue;
        kandidat.push({ nama: k.nama, sx: sx, sy: sy });
      }
      for (i = 0; i < kandidat.length; i++) {
        var kk = kandidat[i];
        var w = kk.nama.length * 8.2;
        var r = { x1: kk.sx - w / 2, x2: kk.sx + w / 2, y1: kk.sy - 8, y2: kk.sy + 8 };
        var bentrok = false;
        for (var q = 0; q < kotak.length; q++) {
          if (tumpang(r, kotak[q])) { bentrok = true; break; }
        }
        if (bentrok) continue;
        kotak.push(r);
        var d = ambilLabel(labelWilayahPool, 'lbl lbl-wilayah');
        d.textContent = kk.nama;
        d.style.display = 'block';
        d.style.left = kk.sx.toFixed(1) + 'px';
        d.style.top = kk.sy.toFixed(1) + 'px';
      }
    }

    /* label destinasi */
    lepasLabel(labelPool);
    if (!state.lapisan.labelDestinasi) return;
    // terlalu jauh: label hanya akan bertumpuk tanpa terbaca
    if (jarak > 150) return;

    var calon = [];
    var kamar = kamera.position;
    for (i = 0; i < titik.length; i++) {
      var t = titik[i];
      if (!t.tampil || t.skala <= 0) continue;
      v3.set(t.x, t.y, t.z);
      var dp = kamar.distanceTo(v3);
      v3.project(kamera);
      if (v3.z > 1) continue;
      var x = (v3.x * 0.5 + 0.5) * L;
      var y = (-v3.y * 0.5 + 0.5) * Ti;
      if (x < -40 || x > L + 40 || y < -20 || y > Ti + 40) continue;
      calon.push({ t: t, x: x, y: y, d: dp });
    }

    calon.sort(function (a, b) {
      var pa = a.t.data.id === (terpilih && terpilih.id) ? 1 : 0;
      var pb = b.t.data.id === (terpilih && terpilih.id) ? 1 : 0;
      if (pa !== pb) return pb - pa;
      var ha = a.t.data.id === hoverId ? 1 : 0;
      var hb = b.t.data.id === hoverId ? 1 : 0;
      if (ha !== hb) return hb - ha;
      return a.d - b.d;
    });

    var batas = 26;
    var pakai = 0;
    for (i = 0; i < calon.length && pakai < batas; i++) {
      var c = calon[i];
      var nama = c.t.data.nama || '';
      var lebar = Math.min(nama.length * 6.6 + 20, 172);
      // label digantung di atas ujung penanda supaya ikonnya tidak tertutup
      var tinggiPin = PX_PENANDA *
        (c.t.data.id === (terpilih && terpilih.id) ? SKALA_PILIH : 1);
      var angkat = tinggiPin + JARAK_LABEL;
      var r2 = {
        x1: c.x - lebar / 2, x2: c.x + lebar / 2,
        y1: c.y - angkat - 24, y2: c.y - angkat + 2
      };
      var tabrak = false;
      for (var j = 0; j < kotak.length; j++) {
        if (tumpang(r2, kotak[j])) { tabrak = true; break; }
      }
      if (tabrak) continue;
      kotak.push(r2);
      pakai++;

      var de = ambilLabel(labelPool, 'lbl');
      de.textContent = nama;
      de.style.display = 'block';
      de.style.left = c.x.toFixed(1) + 'px';
      de.style.top = (c.y - angkat).toFixed(1) + 'px';
      de.dataset.aktif = c.t.data.id === (terpilih && terpilih.id) || c.t.data.id === hoverId ? '1' : '';
      de.dataset.id = c.t.data.id || '';
      if (!de.dataset.pasang) {
        de.dataset.pasang = '1';
        de.addEventListener('click', function () {
          var id = this.dataset.id;
          var t = titik.find(function (x) { return x.data.id === id; });
          if (t) aksi.pilih(t.data, { terbang: true });
        });
        de.addEventListener('mouseenter', function () {
          hoverId = this.dataset.id;
        });
        de.addEventListener('mouseleave', function () {
          if (hoverId === this.dataset.id) hoverId = null;
        });
      }
    }
  }

  /* ═══════════ interaksi ═══════════ */

  var pemilih;
  var pointerTerakhir = 0;

  /** Penanda yang kena raycast → data titiknya (indeks instance sudah
      dipetakan lewat userData.indeks tiap InstancedMesh). */
  function titikHit(hit) {
    if (!hit || hit.instanceId == null) return null;
    var peta = hit.object.userData.indeks;
    var t = titik[peta ? peta[hit.instanceId] : hit.instanceId];
    return t && t.tampil ? t : null;
  }

  function pasangInteraksi() {
    pemilih = PW.Pemilih(kamera, kanvas);

    kanvas.addEventListener('pointermove', function (ev) {
      if (ev.pointerType !== 'mouse') return;
      var kini = performance.now();
      if (kini - pointerTerakhir < 45) return;
      pointerTerakhir = kini;

      var t = titikHit(pemilih(ev, penanda.semua));
      if (t) {
        hoverId = t.data.id;
        kanvas.style.cursor = 'pointer';
      } else {
        hoverId = null;
        kanvas.style.cursor = '';
      }
    });

    kanvas.addEventListener('pointerleave', function () { hoverId = null; kanvas.style.cursor = ''; });

    var mulaiX = 0, mulaiY = 0, gerak = false;
    kanvas.addEventListener('pointerdown', function (ev) {
      mulaiX = ev.clientX; mulaiY = ev.clientY; gerak = false;
    });
    kanvas.addEventListener('pointermove', function (ev) {
      if (Math.abs(ev.clientX - mulaiX) > 5 || Math.abs(ev.clientY - mulaiY) > 5) gerak = true;
    });

    kanvas.addEventListener('pointerup', function (ev) {
      if (gerak) return;
      hentikanKeliling();

      var t = titikHit(pemilih(ev, penanda.semua));
      if (t) {
        aksi.pilih(t.data, { terbang: true });
        return;
      }
      var tanah = pemilih(ev, [terrain]);
      if (tanah) aksi.tutup();
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.target && /input|textarea/i.test(ev.target.tagName)) return;
      if (ev.key === 'Escape') { aksi.tutup(); $('#lapisan').hidden = true; $('#tentang').hidden = true; }
      var n = parseInt(ev.key, 10);
      if (n >= 1 && n <= 4) {
        var k = PW.KATEGORI[n - 1];
        if (k) {
          state.kategori[k.nama] = !state.kategori[k.nama];
          PW.ui.gambarSaring();
          aksi.saringBerubah();
        }
      }
    });

    $('#zoom-masuk').addEventListener('click', function () { dorongZoom(0.72); });
    $('#zoom-keluar').addEventListener('click', function () { dorongZoom(1.38); });
    $('#kompas').addEventListener('click', function () { hadapUtara(); });

    $('#petunjuk').addEventListener('pointerdown', function () { this.classList.add('sirna'); });
    setTimeout(function () {
      var p = $('#petunjuk');
      if (p) p.classList.add('sirna');
    }, 9000);
  }

  /* ═══════════ kamera ═══════════ */

  function arahBola(polar, azim, keluar) {
    var v = keluar || new T.Vector3();
    var sp = Math.sin(polar);
    return v.set(sp * Math.sin(azim), Math.cos(polar), sp * Math.cos(azim));
  }

  function terbangKe(target, radius, polar, azim, durasi) {
    var t0 = kontrol.target.clone();
    var off = kamera.position.clone().sub(t0);
    var r0 = off.length();
    var a0 = off.normalize();
    var a1 = arahBola(polar, azim);

    terbang = {
      t: 0,
      durasi: durasi || 1.1,
      dariTarget: t0,
      keTarget: target.clone(),
      dariArah: a0.clone(),
      keArah: a1.clone(),
      r0: r0,
      r1: radius
    };
  }

  function perbaruiTerbang(dt) {
    if (!terbang) return;
    terbang.t += dt / terbang.durasi;
    var t = clamp(terbang.t, 0, 1);
    var e = ease(t);

    var arah = terbang.dariArah.clone().lerp(terbang.keArah, e).normalize();
    var r = terbang.r0 + (terbang.r1 - terbang.r0) * e;
    r *= 1 + 0.16 * Math.sin(Math.PI * e);

    kontrol.target.copy(terbang.dariTarget).lerp(terbang.keTarget, e);
    kamera.position.copy(kontrol.target).addScaledVector(arah, r);
    kontrol.update();

    if (t >= 1) terbang = null;
  }

  function dorongZoom(f) {
    var off = kamera.position.clone().sub(kontrol.target);
    var d = clamp(off.length() * f, kontrol.minDistance, kontrol.maxDistance);
    off.setLength(d);
    var target = kontrol.target.clone();

    terbang = {
      t: 0, durasi: 0.42,
      dariTarget: target.clone(), keTarget: target.clone(),
      dariArah: off.clone().normalize(), keArah: off.clone().normalize(),
      r0: kamera.position.distanceTo(target), r1: d
    };
  }

  function hadapUtara() {
    var off = kamera.position.clone().sub(kontrol.target);
    var polar = Math.acos(clamp(off.y / off.length(), -1, 1));
    terbangKe(kontrol.target.clone(), off.length(), polar, 0, 0.7);
  }

  function siapkanKamera() {
    kontrol.target.set(-10, 1.4, 2);
    kamera.position.copy(kontrol.target)
      .addScaledVector(arahBola(0.85, -0.22), 250);
    kontrol.update();
  }

  function masuk() {
    $('#pemuatan').classList.add('sirna');
    setTimeout(function () { $('#pemuatan').style.display = 'none'; }, 800);

    terbangKe(new T.Vector3(-10, 1.4, 2), 108, 0.85, -0.22, 2.4);
    PW.ui.umumkan('Klik penanda untuk membuka keterangan destinasi');
  }

  /* ═══════════ aksi ═══════════ */

  var aksi = {
    pilih: function (it, opt) {
      terpilih = it;
      var t = titik.find(function (x) { return x.data.id === it.id; });

      if (t) tandaSorotan(t);
      PW.ui.bukaKartu(it);
      PW.ui.tandaiAktif(it);

      if (opt && opt.terbang && t) {
        terbangKe(new T.Vector3(t.x, t.y, t.z), 17, 0.86, -0.2, 1.15);
      }
      if (history.replaceState) {
        history.replaceState(null, '', '#' + (it.id || ''));
      }
    },

    tutup: function () {
      terpilih = null;
      sorotan.visible = false;
      PW.ui.tutupKartu();
      PW.ui.tandaiAktif(null);
      if (history.replaceState) history.replaceState(null, '', location.pathname);
    },

    hover: function (it) { hoverId = it ? it.id : null; },

    fokus: function (it) {
      var t = titik.find(function (x) { return x.data.id === it.id; });
      if (t) terbangKe(new T.Vector3(t.x, t.y, t.z), 15, 0.84, -0.18, 1.1);
    },

    pilihKecamatan: function (k) {
      state.kecamatanAktif = k.nama;
      PW.ui.gambarDaftar();
      terbangKe(
        new T.Vector3(k.label[0], k.label[2] * PW.S, -k.label[1]),
        42, 0.72, -0.2, 1.3
      );
      PW.ui.umumkan(k.nama + ' — ' + ((PW.ringkasan.per_kecamatan[k.nama] || 0)) + ' destinasi');
    },

    saringBerubah: function () {
      perbaruiTampilPenanda();
      if (terpilih) {
        var t = titik.find(function (x) { return x.data.id === terpilih.id; });
        if (t && !t.tampil) aksi.tutup();
      }
    },

    lapisanBerubah: function (id, nyala) {
      var peta = {
        kecamatan: grup.kecamatan,
        desa: grup.desa,
        jalan: grup.jalan,
        sungai: grup.sungai,
        air: grup.air,
        bangunan: grup.bangunan,
        vegetasi: grup.vegetasi
      };
      if (id === 'kecamatan') {
        if (grup.kecamatan) grup.kecamatan.visible = nyala;
        if (grup.kecamatanAlas) grup.kecamatanAlas.visible = nyala;
      } else if (peta[id]) {
        peta[id].visible = nyala;
      } else if (id === 'fasilitas') {
        perbaruiTampilPenanda();
      }
    },

    basemapBerubah: function (id) {
      if (id === 'relief') {
        terrain.material.map = null;
        terrain.material.vertexColors = true;
        terrain.material.color.set(0xffffff);
        terrain.material.needsUpdate = true;
        return;
      }
      var berkas = id === 'satelit' ? 'tekstur_satelit.jpg' : 'tekstur_topografi.jpg';
      if (!tekstur[id]) {
        tekstur[id] = new T.TextureLoader().load(PW.jalur('data/' + berkas), function (tx) {
          tx.encoding = T.sRGBEncoding;
          tx.anisotropy = renderer.capabilities.getMaxAnisotropy();
          tx.needsUpdate = true;
        });
        tekstur[id].encoding = T.sRGBEncoding;
        tekstur[id].anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
      terrain.material.map = tekstur[id];
      terrain.material.vertexColors = false;
      terrain.material.color.set(0xffffff);
      terrain.material.needsUpdate = true;
    },

    keliling: function () {
      if (kelilingAktif) { hentikanKeliling(); return; }
      mulaiKeliling();
    },

    ikhtisar: function () {
      hentikanKeliling();
      terbangKe(new T.Vector3(-10, 1.4, 2), 108, 0.85, -0.22, 1.4);
    }
  };

  /* ═══════════ keliling otomatis ═══════════ */

  var KATA_KUNCI = ['prau', 'dieng', 'curug', 'warna', 'mrica', 'sikidang', 'arjuna',
    'sumbing', 'telaga', 'batur', 'dawet', 'serayu', 'pinus', 'kawah', 'sikunir'];

  function siapkanKeliling() {
    var pilih = [];
    var sudah = {};

    PW.wisata.forEach(function (w) {
      var n = w.nama.toLowerCase();
      for (var i = 0; i < KATA_KUNCI.length; i++) {
        if (n.indexOf(KATA_KUNCI[i]) !== -1 && !sudah[w.id]) {
          sudah[w.id] = 1;
          pilih.push(w);
          return;
        }
      }
    });

    if (pilih.length < 7) {
      var langkah = Math.max(1, Math.floor(PW.wisata.length / 8));
      for (var k = 0; k < PW.wisata.length && pilih.length < 8; k += langkah) {
        if (!sudah[PW.wisata[k].id]) { sudah[PW.wisata[k].id] = 1; pilih.push(PW.wisata[k]); }
      }
    }
    return pilih.slice(0, 8);
  }

  function mulaiKeliling() {
    if (!urutKeliling.length) urutKeliling = siapkanKeliling();
    if (!urutKeliling.length) return;
    kelilingAktif = true;
    kelilingJam = 0;
    indeksKeliling = 0;
    $('#tombol-keliling').setAttribute('aria-pressed', 'true');
    PW.ui.umumkan('Keliling otomatis — tekan lagi untuk berhenti');
    langkahKeliling();
  }

  function hentikanKeliling() {
    if (!kelilingAktif) return;
    kelilingAktif = false;
    clearTimeout(kelilingJam);
    $('#tombol-keliling').setAttribute('aria-pressed', 'false');
  }

  function langkahKeliling() {
    if (!kelilingAktif) return;
    var w = urutKeliling[indeksKeliling % urutKeliling.length];
    indeksKeliling++;
    aksi.pilih(w, { terbang: true });
    kelilingJam = setTimeout(langkahKeliling, 5200);
  }

  /* ═══════════ HUD ═══════════ */

  function perbaruiHUD() {
    // kompas — vektor utara diubah ke ruang kamera (perlu kuaternion terbalik)
    var utara = new T.Vector3(0, 0, -1);
    kuaterniTerbalik.copy(kamera.quaternion).invert();
    utara.applyQuaternion(kuaterniTerbalik);
    var sudut = Math.atan2(utara.x, utara.y) * 180 / Math.PI;
    var jarum = $('#kompas-jarum');
    if (jarum) jarum.style.transform = 'rotate(' + sudut.toFixed(2) + 'deg)';

    // skala
    var jarak = kamera.position.distanceTo(kontrol.target);
    var tinggiDunia = 2 * jarak * Math.tan((kamera.fov * Math.PI) / 360);
    var meterPerPiksel = (tinggiDunia * M_PER_UNIT) / window.innerHeight;

    var sasaranPiksel = Math.min(150, Math.max(64, window.innerWidth * 0.09));
    var meter = sasaranPiksel * meterPerPiksel;
    var pangkat = Math.pow(10, Math.floor(Math.log10(meter)));
    var kandidat = [1, 2, 5, 10];
    var dipilih = pangkat;
    for (var i = 0; i < kandidat.length; i++) {
      if (kandidat[i] * pangkat >= meter * 0.55) { dipilih = kandidat[i] * pangkat; break; }
    }
    var piksel = dipilih / meterPerPiksel;

    var garis = $('#skala-garis');
    if (garis) garis.style.width = clamp(piksel, 40, 220).toFixed(0) + 'px';
    var teks = $('#skala-teks');
    if (teks) {
      teks.textContent = dipilih >= 1000
        ? (dipilih / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' km'
        : Math.round(dipilih) + ' m';
    }
  }

  /* ═══════════ gelung gambar ═══════════ */

  function gelung() {
    requestAnimationFrame(gelung);
    var dt = Math.min(jam.getDelta(), 0.1);

    perbaruiTerbang(dt);
    kontrol.update();

    // batasi geser agar tidak keluar dari wilayah
    kontrol.target.x = clamp(kontrol.target.x, -62, 62);
    kontrol.target.z = clamp(kontrol.target.z, -46, 46);
    kontrol.target.y = clamp(kontrol.target.y, -2, 14);

    var jarak = kamera.position.distanceTo(kontrol.target);
    if (Math.abs(jarak - jarakTerakhir) > 0.4) perbaruiMatriksPenanda();

    // denyut sorotan
    if (sorotan && sorotan.visible) {
      var t = performance.now() * 0.0016;
      var ring = sorotan.getObjectByName('ring');
      var dasar = sorotan.userData.dasar || 1;
      var denyut = dasar * (1 + 0.14 * Math.sin(t * 3));
      ring.scale.set(denyut, denyut, denyut);
      ring.material.opacity = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3));
    }

    var sekarang = performance.now();
    if (sekarang - waktuTerakhir > 60) {
      waktuTerakhir = sekarang;
      perbaruiLabel();
      perbaruiHUD();
    }

    renderer.render(scene, kamera);
  }

  function mulaiGambar() {
    gelung();
    siapkanKamera();
    // hubungkan tautan langsung
    var hash = decodeURIComponent(location.hash.replace('#', ''));
    if (hash) {
      var it = PW.wisata.find(function (x) { return x.id === hash; });
      if (it) {
        terpilih = null;
        setTimeout(function () { aksi.pilih(it, { terbang: false }); }, 400);
      }
    }
  }

  /* ═══════════ jalan ═══════════ */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mulai);
  } else {
    mulai();
  }

})(window.PW);
