/* ═══════════════════════════════════════════════════════════════
   ui.js — seluruh antarmuka panel, kartu, lapisan, dan legenda
   ═══════════════════════════════════════════════════════════════ */

window.PW = window.PW || {};

(function (PW) {
  'use strict';

  var T = THREE;
  var $ = function (s) { return document.querySelector(s); };
  var angka = function (n) { return (n || 0).toLocaleString('id-ID'); };

  var IKON = {
    alam:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' +
      '<path d="M2 19l6.4-11 3.9 6.4 2.6-4.1L22 19z"/><circle cx="17.4" cy="6.4" r="2.1"/></svg>',
    buatan:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' +
      '<path d="M6.5 21V3.2"/><path d="M6.5 4.4h10.8l-2.4 3.8 2.4 3.8H6.5z"/><path d="M3.4 21h6.2"/></svg>',
    desa:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' +
      '<path d="M3 11.2l9-7.2 9 7.2"/><path d="M5.2 9.8V20h13.6V9.8"/><path d="M9.6 20v-5.4h4.8V20"/></svg>',
    religi:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' +
      '<path d="M12 3.2c2.4 2.5 3.8 5.2 3.8 7.6H8.2c0-2.4 1.4-5.1 3.8-7.6z"/>' +
      '<path d="M4.6 20.4v-6.2a1.6 1.6 0 0 1 1.6-1.6h11.6a1.6 1.6 0 0 1 1.6 1.6v6.2"/><path d="M3.2 20.4h17.6"/></svg>',
    kota:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">' +
      '<path d="M3 20.5V9.2l5.6-2.6v13.9"/><path d="M8.6 20.5V11l6 2.6v6.9"/><path d="M14.6 20.5V6.4l6.4 2.8v11.3"/><path d="M2 20.5h20"/></svg>'
  };

  var KATEGORI = [
    { nama: 'Wisata Alam', kunci: 'alam', warna: '#14795a' },
    { nama: 'Wisata Buatan', kunci: 'buatan', warna: '#c47a12' },
    { nama: 'Desa Wisata', kunci: 'desa', warna: '#6d4bb5' },
    { nama: 'Wisata Religi dan Budaya', kunci: 'religi', warna: '#b3344c' }
  ];

  var WARNA_KOTA = '#5c6a76';

  /** '#14795a' → '20,121,90' agar bisa dipakai rgba(var(--cr), α) */
  function triplet(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  }

  /** Campur dua warna heksadesimal, f = porsi warna kedua. */
  function campur(a, b, f) {
    var ca = parseInt(a.replace('#', ''), 16);
    var cb = parseInt(b.replace('#', ''), 16);
    var r = Math.round((((ca >> 16) & 255) * (1 - f)) + (((cb >> 16) & 255) * f));
    var g = Math.round((((ca >> 8) & 255) * (1 - f)) + (((cb >> 8) & 255) * f));
    var bl = Math.round(((ca & 255) * (1 - f)) + ((cb & 255) * f));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  PW.triplet = triplet;
  PW.campur = campur;

  function infoKategori(nama) {
    for (var i = 0; i < KATEGORI.length; i++) {
      if (KATEGORI[i].nama === nama) return KATEGORI[i];
    }
    return { nama: nama || 'Fasilitas', kunci: 'kota', warna: WARNA_KOTA };
  }

  PW.KATEGORI = KATEGORI;
  PW.infoKategori = infoKategori;
  PW.IKON = IKON;

  PW.state = {
    kategori: {},
    tab: 'destinasi',
    cari: '',
    aktif: null,
    kecamatanAktif: null,
    basemap: 'relief',
    lapisan: {
      kecamatan: true,
      desa: true,
      jalan: true,
      sungai: true,
      air: true,
      bangunan: true,
      vegetasi: true,
      labelWilayah: true,
      labelDestinasi: true,
      fasilitas: false
    }
  };
  KATEGORI.forEach(function (k) { PW.state.kategori[k.nama] = true; });

  /* ── pembangun elemen ────────────────────────────────────── */

  function el(tag, kelas, isi) {
    var e = document.createElement(tag);
    if (kelas) e.className = kelas;
    if (isi != null) e.innerHTML = isi;
    return e;
  }

  function teks(n) { return document.createTextNode(n); }

  /* ── panel: saringan ─────────────────────────────────────── */

  function gambarSaring() {
    var wadah = $('#saring');
    wadah.innerHTML = '';
    var per = (PW.ringkasan && PW.ringkasan.per_kategori) || {};

    KATEGORI.forEach(function (k, i) {
      var b = el('button', 'chip');
      b.type = 'button';
      b.style.setProperty('--c', k.warna);
      b.style.setProperty('--cr', triplet(k.warna));
      b.setAttribute('aria-pressed', PW.state.kategori[k.nama] ? 'true' : 'false');
      b.setAttribute('title', 'Saring ' + k.nama + ' (tombol ' + (i + 1) + ')');
      var titik = el('i');
      b.appendChild(titik);
      b.appendChild(teks(k.nama === 'Wisata Religi dan Budaya' ? 'Religi & Budaya' : k.nama.replace('Wisata ', '')));
      var jml = el('b', null, angka(per[k.nama] || 0));
      b.appendChild(jml);
      b.addEventListener('click', function () {
        var aktif = PW.state.kategori[k.nama];
        var nyala = KATEGORI.filter(function (x) { return PW.state.kategori[x.nama]; });
        if (aktif && nyala.length === 1) {
          // jangan biarkan kosong — nyalakan semua
          KATEGORI.forEach(function (x) { PW.state.kategori[x.nama] = true; });
          PW.ui.umumkan('Semua kategori ditampilkan');
        } else {
          PW.state.kategori[k.nama] = !aktif;
        }
        gambarSaring();
        PW.aksi.saringBerubah();
      });
      wadah.appendChild(b);
    });
  }

  /* ── panel: daftar ───────────────────────────────────────── */

  PW.ui = PW.ui || {};

  function cocokCari(it) {
    var q = PW.state.cari;
    if (!q) return true;
    var jenis = PW.namaJenis(PW.jenisIkon(it, 'wisata'));
    var t = (it.nama + ' ' + (it.desa || '') + ' ' + (it.kec || '') + ' ' + (it.kategori || '') + ' ' + (it.ket || '') + ' ' + jenis).toLowerCase();
    if (t.indexOf(q) !== -1) return true;
    var i = PW.info && PW.info[it.id];
    if (!i) return false;
    var x = [i.ringkas, i.akses, i.tips, (i.daya || []).join(' '), (i.fasilitas || []).join(' ')].join(' ');
    return x.toLowerCase().indexOf(q) !== -1;
  }

  function terlihat(it) {
    return PW.state.kategori[it.kategori] !== false && cocokCari(it);
  }

  PW.ui.daftarTersaring = function () {
    return (PW.wisata || []).filter(terlihat);
  };

  function gambarDaftar() {
    var wadah = $('#daftar');
    var tab = PW.state.tab;
    wadah.innerHTML = '';

    if (tab === 'wilayah') return gambarDaftarKecamatan(wadah);

    var items = PW.ui.daftarTersaring();
    $('#tab-jumlah').textContent = angka(items.length);

    if (!items.length) {
      wadah.appendChild(el('div', 'daftar-kosong',
        '<b>Tidak ada yang cocok</b>Coba kata kunci lain atau nyalakan kembali kategori yang dimatikan.'));
      return;
    }

    var frag = document.createDocumentFragment();
    items.forEach(function (it) {
      var info = infoKategori(it.kategori);
      var b = el('button', 'baris');
      b.type = 'button';
      b.dataset.id = it.id;
      b.style.setProperty('--c', info.warna);
      b.style.setProperty('--cr', triplet(info.warna));
      if (PW.state.aktif && PW.state.aktif.id === it.id) b.setAttribute('aria-current', 'true');

      b.appendChild(el('span', 'baris-tanda'));

      var isi = el('span', 'baris-isi');
      isi.appendChild(el('span', 'baris-nama', esc(it.nama)));

      var sub = el('span', 'baris-sub');
      var bagian = [];
      if (it.desa) bagian.push(esc(it.desa));
      if (it.kec) bagian.push('<em>' + esc(it.kec) + '</em>');
      if (!bagian.length) bagian.push('<em>' + esc(info.nama) + '</em>');
      sub.innerHTML = bagian.join(' · ');
      isi.appendChild(sub);
      b.appendChild(isi);

      b.title = PW.namaJenis(PW.jenisIkon(it, 'wisata')) + ' — ' + it.nama;

      b.appendChild(el('span', 'baris-elev', it.elev ? angka(Math.round(it.elev)) + ' m' : ''));

      b.addEventListener('click', function () { PW.aksi.pilih(it, { terbang: true, dariDaftar: true }); });
      b.addEventListener('mouseenter', function () { PW.aksi.hover(it); });
      frag.appendChild(b);
    });
    wadah.appendChild(frag);
  }

  function gambarDaftarKecamatan(wadah) {
    var per = (PW.ringkasan && PW.ringkasan.per_kecamatan) || {};
    var daftar = (PW.kecamatan || []).slice().sort(function (a, b) {
      return (per[b.nama] || 0) - (per[a.nama] || 0);
    });
    $('#tab-jumlah').textContent = angka(daftar.length);

    var frag = document.createDocumentFragment();
    daftar.forEach(function (k) {
      var n = per[k.nama] || 0;
      var b = el('button', 'baris');
      b.type = 'button';
      b.style.setProperty('--c', '#4e8a5e');
      b.style.setProperty('--cr', '78,138,94');
      if (PW.state.kecamatanAktif === k.nama) b.setAttribute('aria-current', 'true');
      b.appendChild(el('span', 'baris-tanda'));

      var isi = el('span', 'baris-isi');
      isi.appendChild(el('span', 'baris-nama', esc(k.nama)));
      isi.appendChild(el('span', 'baris-sub',
        n ? '<em>' + n + ' destinasi</em>' : '<em>belum ada data</em>'));
      b.appendChild(isi);
      b.appendChild(el('span', 'baris-elev', angka(Math.round(k.luas)) + ' km²'));

      b.addEventListener('click', function () { PW.aksi.pilihKecamatan(k); });
      frag.appendChild(b);
    });
    wadah.appendChild(frag);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;';
    });
  }

  PW.ui.gambarDaftar = gambarDaftar;

  PW.ui.tandaiAktif = function (it) {
    var baris = $('#daftar').querySelectorAll('.baris');
    for (var i = 0; i < baris.length; i++) {
      var sama = it && baris[i].dataset.id === it.id;
      if (sama) baris[i].setAttribute('aria-current', 'true');
      else baris[i].removeAttribute('aria-current');
    }
    if (it) {
      var aktif = $('#daftar').querySelector('.baris[aria-current="true"]');
      if (aktif && aktif.scrollIntoView) {
        aktif.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  };

  /* ── kartu detail ────────────────────────────────────────── */

  /* ── kartu: galeri geser manual ──────────────────────────── */

  var galeri = {
    daftar: [],   // daftar URL pada kartu yang sedang terbuka
    posisi: 0,    // indeks foto aktif
    siap: false   // pendengar peristiwa sudah dipasang
  };

  function perbaruiKendali() {
    var n = galeri.daftar.length;
    var tunggal = n < 2;
    var mundur = $('#kartu-mundur');
    var maju = $('#kartu-maju');
    var titik = $('#kartu-titik');
    var hitung = $('#kartu-hitung');

    if (mundur) {
      mundur.hidden = tunggal;
      mundur.disabled = galeri.posisi <= 0;
    }
    if (maju) {
      maju.hidden = tunggal;
      maju.disabled = galeri.posisi >= n - 1;
    }
    if (titik) {
      titik.hidden = tunggal;
      for (var i = 0; i < titik.children.length; i++) {
        titik.children[i].setAttribute('aria-selected', i === galeri.posisi ? 'true' : 'false');
      }
    }
    if (hitung) {
      hitung.hidden = tunggal;
      hitung.textContent = (galeri.posisi + 1) + '/' + n;
    }
  }

  /** Geser ke indeks tertentu (tombol panah, titik, ujung seret).
   *  Animasi dipasang di panggilan, bukan di CSS: dengan
   *  scroll-behavior:smooth pada wadah, penulisan scrollLeft saat
   *  menyeret ikut tertunda dan terasa lengket. */
  function keFoto(i, halus) {
    var n = galeri.daftar.length;
    if (!n) return;
    galeri.posisi = Math.max(0, Math.min(n - 1, i));
    var lintasan = $('#kartu-lintasan');
    var tujuan = lintasan && lintasan.children[galeri.posisi];
    if (tujuan) {
      tujuan.scrollIntoView({
        block: 'nearest',
        inline: 'center',
        behavior: halus === false ? 'auto' : 'smooth'
      });
    }
    perbaruiKendali();
  }

  function lampirkanKendali() {
    if (galeri.siap) return;
    galeri.siap = true;

    var lintasan = $('#kartu-lintasan');
    var mundur = $('#kartu-mundur');
    var maju = $('#kartu-maju');
    var titik = $('#kartu-titik');

    function hentikan(e) { e.stopPropagation(); }

    if (mundur) {
      mundur.addEventListener('click', function (e) {
        hentikan(e);
        keFoto(galeri.posisi - 1);
      });
    }
    if (maju) {
      maju.addEventListener('click', function (e) {
        hentikan(e);
        keFoto(galeri.posisi + 1);
      });
    }
    if (titik) {
      titik.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        hentikan(e);
        keFoto(parseInt(b.dataset.i, 10) || 0);
      });
    }

    if (!lintasan) return;

    // Gulir adalah satu-satunya sumber kebenaran: geser jari, seret
    // tetikus, dan tombol panah semuanya berakhir di scrollLeft.
    // Disinkronkan hanya setelah gulir stabil (jeda 120 ms) supaya
    // kejadian dari animasi lama yang belum selesai tidak menimpa
    // posisi yang baru saja dipilih pengguna.
    var sinkron;
    lintasan.addEventListener('scroll', function () {
      if (sinkron) clearTimeout(sinkron);
      sinkron = setTimeout(function () {
        var lebar = lintasan.clientWidth || 1;
        var p = Math.round(lintasan.scrollLeft / lebar);
        p = Math.max(0, Math.min(galeri.daftar.length - 1, p));
        if (p !== galeri.posisi) {
          galeri.posisi = p;
          perbaruiKendali();
        }
      }, 120);
    }, { passive: true });

    lintasan.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        hentikan(e);
        keFoto(galeri.posisi - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        hentikan(e);
        keFoto(galeri.posisi + 1);
      }
    });

    // Seret dengan tetikus; peranti sentuh memakai gulir asli.
    var seret = null;
    lintasan.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      seret = { x: e.clientX, kiri: lintasan.scrollLeft, pindah: false };
      lintasan.classList.add('tarik');
    });
    lintasan.addEventListener('pointermove', function (e) {
      if (!seret) return;
      var dx = e.clientX - seret.x;
      if (Math.abs(dx) > 3) seret.pindah = true;
      lintasan.scrollLeft = seret.kiri - dx;
    });
    function lepasSeret() {
      if (!seret) return;
      var lebar = lintasan.clientWidth || 1;
      var tujuan = Math.round(lintasan.scrollLeft / lebar);
      var pernah = seret.pindah;
      seret = pernah ? { pindah: true } : null;
      lintasan.classList.remove('tarik');
      keFoto(tujuan, false);
      if (pernah) setTimeout(function () { seret = null; }, 0);
    }
    lintasan.addEventListener('pointerup', lepasSeret);
    lintasan.addEventListener('pointercancel', lepasSeret);
    lintasan.addEventListener('pointerleave', lepasSeret);

    // Klik sisa setelah menyeret jangan diteruskan ke peta.
    lintasan.addEventListener('click', function (e) {
      if (seret && seret.pindah) hentikan(e);
    }, true);

    // klik pada foto membuka pratinjau layar penuh
    // (pendengar urutan gelembung — dilewati otomatis setelah seret)
    lintasan.addEventListener('click', function (e) {
      var bingkai = e.target.closest('.kartu-bingkai');
      if (!bingkai) return;
      var i = Array.prototype.indexOf.call(lintasan.children, bingkai);
      if (i >= 0) bukaPratinjau(i);
    });
  }

  /** Susun ulang lintasan untuk daftar foto baru. */
  function isiGaleri(daftar) {
    var lintasan = $('#kartu-lintasan');
    var titik = $('#kartu-titik');
    if (!lintasan) return;

    galeri.daftar = daftar.slice();
    galeri.posisi = 0;
    lampirkanKendali();

    // sisakan satu bingkai sebagai cetakan, buang sisanya
    while (lintasan.children.length > 1) {
      lintasan.removeChild(lintasan.lastChild);
    }
    var induk = lintasan.firstElementChild;
    if (!induk) {
      induk = el('figure', 'kartu-bingkai');
      induk.id = 'kartu-bingkai';
      lintasan.appendChild(induk);
    }
    while (induk.children.length > 1) induk.removeChild(induk.lastChild);

    if (titik) titik.innerHTML = '';

    for (var i = 0; i < daftar.length; i++) {
      var fig = i === 0 ? induk : el('figure', 'kartu-bingkai');
      var im = fig.querySelector('img');
      if (!im) {
        im = document.createElement('img');
        im.draggable = false;
        fig.appendChild(im);
      }
      im.src = daftar[i];
      im.alt = daftar.length > 1
        ? 'Foto ' + (i + 1) + ' dari ' + daftar.length
        : 'Foto ' + daftar.length + ' lokasi';
      im.hidden = false;
      if (fig !== induk) lintasan.appendChild(fig);

      if (titik) {
        var b = el('button');
        b.type = 'button';
        b.dataset.i = i;
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-label', 'Foto ' + (i + 1));
        b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
        titik.appendChild(b);
      }
    }

    if (daftar.length === 1) {
      var satu = induk.querySelector('img');
      if (satu) satu.alt = 'Foto ' + daftar.length + ' lokasi';
    }

    lintasan.scrollLeft = 0;
    perbaruiKendali();
  }

  /** Kosongkan galeri, sisakan lambang kategori. */
  function kosongkanGaleri() {
    var lintasan = $('#kartu-lintasan');
    if (lintasan) {
      galeri.daftar = [];
      galeri.posisi = 0;
      while (lintasan.children.length > 1) {
        lintasan.removeChild(lintasan.lastChild);
      }
      var im = lintasan.querySelector('img');
      if (im) {
        im.hidden = true;
        im.removeAttribute('src');
      }
    }
    perbaruiKendali();
  }

  /* ── pratinjau foto layar penuh (lightbox) ───────────────── */

  var pratinjau = { terbuka: false, posisi: 0, siap: false };

  function perbaruiPratinjau() {
    var n = galeri.daftar.length;
    if (!n) return;
    if (pratinjau.posisi < 0) pratinjau.posisi = 0;
    if (pratinjau.posisi > n - 1) pratinjau.posisi = n - 1;

    var foto = $('#pratinjau-foto');
    if (foto) {
      foto.src = galeri.daftar[pratinjau.posisi] || '';
      var salinan = $('#kartu-lintasan') &&
        $('#kartu-lintasan').children[pratinjau.posisi] &&
        $('#kartu-lintasan').children[pratinjau.posisi].querySelector('img');
      foto.alt = (salinan && salinan.alt) || 'Foto';
    }

    var tunggal = n < 2;
    var mundur = $('#pratinjau-mundur');
    var maju = $('#pratinjau-maju');
    var hitung = $('#pratinjau-hitung');
    if (mundur) {
      mundur.hidden = tunggal;
      mundur.disabled = pratinjau.posisi <= 0;
    }
    if (maju) {
      maju.hidden = tunggal;
      maju.disabled = pratinjau.posisi >= n - 1;
    }
    if (hitung) {
      hitung.hidden = tunggal;
      hitung.textContent = (pratinjau.posisi + 1) + '/' + n;
    }
  }

  function bukaPratinjau(i) {
    if (!galeri.daftar.length) return;
    i = i || 0;
    lampirkanPratinjau();
    var p = $('#pratinjau');
    if (!p) return;
    pratinjau.terbuka = true;
    pratinjau.posisi = Math.max(0, Math.min(galeri.daftar.length - 1, i));
    p.hidden = false;
    perbaruiPratinjau();
    var tutup = $('#pratinjau-tutup');
    if (tutup) tutup.focus();
  }

  function tutupPratinjau() {
    pratinjau.terbuka = false;
    var p = $('#pratinjau');
    if (p) p.hidden = true;
    var foto = $('#pratinjau-foto');
    if (foto) foto.removeAttribute('src');
    // kembalikan fokus ke galeri kartu
    var lintasan = $('#kartu-lintasan');
    if (lintasan) lintasan.focus();
  }

  function lampirkanPratinjau() {
    if (pratinjau.siap) return;
    pratinjau.siap = true;

    var p = $('#pratinjau');
    if (!p) return;

    // seluruh interaksi di dalam overlay jangan diteruskan ke peta
    p.addEventListener('click', function (e) {
      e.stopPropagation();
      if (e.target === p) tutupPratinjau();   // klik latar gelap menutup
    });

    // papan tunas saat fokus berada di dalam overlay:
    // ditangani di sini (bukan hanya di document) sebab stopPropagation
    // mentah justru memblokir penangan Esc di document.
    p.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        tutupPratinjau();
      } else if (e.key === 'ArrowLeft' && pratinjau.posisi > 0) {
        e.preventDefault();
        pratinjau.posisi -= 1;
        perbaruiPratinjau();
      } else if (e.key === 'ArrowRight' && pratinjau.posisi < galeri.daftar.length - 1) {
        e.preventDefault();
        pratinjau.posisi += 1;
        perbaruiPratinjau();
      }
      e.stopPropagation();   // kunci apa pun di overlay tak bocor ke peta
    });

    var tutup = $('#pratinjau-tutup');
    if (tutup) tutup.addEventListener('click', function (e) {
      e.stopPropagation();
      tutupPratinjau();
    });

    var mundur = $('#pratinjau-mundur');
    if (mundur) mundur.addEventListener('click', function (e) {
      e.stopPropagation();
      pratinjau.posisi -= 1;
      perbaruiPratinjau();
    });

    var maju = $('#pratinjau-maju');
    if (maju) maju.addEventListener('click', function (e) {
      e.stopPropagation();
      pratinjau.posisi += 1;
      perbaruiPratinjau();
    });

    // papan tunas: Esc menutup, panah berpindah foto
    document.addEventListener('keydown', function (e) {
      if (!pratinjau.terbuka) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        tutupPratinjau();
      } else if (e.key === 'ArrowLeft' && pratinjau.posisi > 0) {
        e.preventDefault();
        e.stopPropagation();
        pratinjau.posisi -= 1;
        perbaruiPratinjau();
      } else if (e.key === 'ArrowRight' && pratinjau.posisi < galeri.daftar.length - 1) {
        e.preventDefault();
        e.stopPropagation();
        pratinjau.posisi += 1;
        perbaruiPratinjau();
      }
    });
  }

  function barisMeta(kunci, nilai, kosong) {
    var dt = el('dt', null, kunci);
    var dd = el('dd', kosong ? 'nihil' : null, nilai);
    return [dt, dd];
  }

  PW.ui.bukaKartu = function (it) {
    var info = infoKategori(it.kategori);
    var kartu = $('#kartu');
    kartu.hidden = false;
    kartu.style.setProperty('--warna-kat', info.warna);

    // kartu bekas destinasi lain jangan mewarisi posisi gulir lama
    var isi = kartu.querySelector('.kartu-isi');
    if (isi) isi.scrollTop = 0;

    var media = $('#kartu-media');
    media.style.background =
      'linear-gradient(142deg, ' + info.warna + ' 0%, ' +
      campur(info.warna, '#0a1a12', 0.42) + ' 62%, ' +
      campur(info.warna, '#061009', 0.62) + ' 100%)';

    // Galeri foto lebih diutamakan; foto tunggal lama jadi cadangan.
    // ?v= dari _meta.versi memaksa peramban mengambil foto terbaru
    // setiap kali galeri diregenerasi.
    var daftar = [];
    var sumberGaleri = (PW.galeri && PW.galeri[it.id]) || [];
    var versi = (PW.galeri && PW.galeri._meta && PW.galeri._meta.versi)
      ? '?v=' + PW.galeri._meta.versi : '';
    if (sumberGaleri.length) {
      daftar = sumberGaleri.map(function (p) {
        return PW.jalur('gambar/' + p) + versi;
      });
    }

    var pfoto = PW.foto && PW.foto[it.id];
    if (!daftar.length) {
      if (pfoto && pfoto.berkas) {
        daftar = [PW.jalur(pfoto.berkas)];
      } else if (it.foto) {
        daftar = [it.foto.indexOf('http') === 0
          ? it.foto
          : PW.jalur('gambar/' + it.foto.split('/').pop())];
      }
    }

    if (daftar.length) isiGaleri(daftar);
    else kosongkanGaleri();
    media.hidden = false;

    var sum = $('#kartu-sumber');
    if (sum) {
      if (sumberGaleri.length) {
        sum.textContent = 'Foto lokasi · Banjarnegara';
        sum.hidden = false;
      } else if (daftar.length && pfoto && pfoto.sumber) {
        sum.textContent = pfoto.sumber === 'Esri World Imagery'
          ? 'Potret satelit · Esri'
          : (pfoto.sumber === 'Wikimedia Commons'
              ? 'Foto · Wikimedia Commons' : 'Dokumentasi desa');
        sum.hidden = false;
      } else {
        sum.hidden = true;
      }
    }

    $('#kartu-lambang').innerHTML = IKON[info.kunci] || IKON.kota;
    $('#kartu-lambang').hidden = !!daftar.length;
    $('#kartu-kat').textContent =
      PW.namaJenis(PW.jenisIkon(it, it.kategori ? 'wisata' : 'kota')) + ' · ' + info.nama;

    $('#kartu-nama').textContent = it.nama;

    var ket = $('#kartu-ket');
    var kaya = PW.info && PW.info[it.id];
    ket.textContent = it.ket || '';
    ket.style.display = it.ket && !(kaya && kaya.ringkas) ? '' : 'none';

    var meta = $('#kartu-meta');
    meta.innerHTML = '';
    function tambah(k, v) {
      if (!v) return;
      barisMeta(k, v).forEach(function (n) { meta.appendChild(n); });
    }
    tambah('Desa', it.desa);
    tambah('Kecamatan', it.kec);
    if (it.elev) tambah('Ketinggian', '± ' + angka(Math.round(it.elev)) + ' m dpl');
    if (it.lon != null) {
      tambah('Koordinat', Math.abs(it.lat).toFixed(5) + '° S, ' + it.lon.toFixed(5) + '° T');
    }

    var rute = $('#kartu-rute');
    if (it.lon != null) {
      rute.hidden = false;
      rute.href = 'https://www.google.com/maps/dir/?api=1&destination=' + it.lat + ',' + it.lon;
    } else {
      rute.hidden = true;
    }

    renderInfo(it, kaya);

    $('#kartu-fokus').textContent = 'Fokuskan';
  };

  /**
   * Isi bagian keterangan tambahan pada kartu.
   * data: entri dari data/info.json — boleh kosong (fasilitas kota).
   */
  function renderInfo(it, data) {
    var blok = $('#kartu-info');
    if (!data) { blok.hidden = true; return; }
    blok.hidden = false;

    var ringkas = $('#kartu-ringkas');
    ringkas.textContent = data.ringkas || '';
    ringkas.hidden = !data.ringkas;

    isiDaftar('kartu-daya-blok', 'kartu-daya', data.daya);
    isiDaftar('kartu-fasilitas-blok', 'kartu-fasilitas', data.fasilitas);

    isiTeks('kartu-akses-blok', 'kartu-akses', data.akses);
    isiTeks('kartu-tips-blok', 'kartu-tips', data.tips);
  }

  function isiDaftar(idBlok, idDaftar, butir) {
    var daftar = $('#' + idDaftar);
    var blok = $('#' + idBlok);
    if (!butir || !butir.length) {
      daftar.innerHTML = '';
      blok.hidden = true;
      return;
    }
    daftar.innerHTML = butir.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('');
    blok.hidden = false;
  }

  function isiTeks(idBlok, idTeks, teks) {
    var p = $('#' + idTeks);
    var blok = $('#' + idBlok);
    p.textContent = teks || '';
    blok.hidden = !teks;
  }

  PW.ui.tutupKartu = function () {
    $('#kartu').hidden = true;
  };

  /* ── lapisan ─────────────────────────────────────────────── */

  var BASEMAP = [
    { id: 'relief', nama: 'Relief', sub: 'Warna ketinggian' },
    { id: 'satelit', nama: 'Satelit', sub: 'Citra asli' },
    { id: 'topografi', nama: 'Topografi', sub: 'Peta rupa bumi' }
  ];

  var LAPISAN = [
    { id: 'kecamatan', nama: 'Batas kecamatan', sub: '20 wilayah' },
    { id: 'desa', nama: 'Batas desa', sub: '278 desa' },
    { id: 'jalan', nama: 'Jalan', sub: 'Arteri hingga lokal' },
    { id: 'sungai', nama: 'Sungai', sub: 'Aliran utama' },
    { id: 'air', nama: 'Waduk & danau', sub: 'Badan air' },
    { id: 'bangunan', nama: 'Permukiman', sub: 'Rumah penduduk' },
    { id: 'vegetasi', nama: 'Vegetasi', sub: 'Tutupan hutan' },
    { id: 'labelWilayah', nama: 'Nama wilayah', sub: 'Kecamatan' },
    { id: 'labelDestinasi', nama: 'Nama destinasi', sub: 'Label penanda' },
    { id: 'fasilitas', nama: 'Fasilitas kota', sub: '12 titik pusat kota' }
  ];

  function gambarLapisan() {
    var wadahB = $('#pilihan-basemap');
    wadahB.innerHTML = '';
    BASEMAP.forEach(function (b) {
      var t = el('button', 'basemap', b.nama);
      t.type = 'button';
      t.setAttribute('aria-pressed', PW.state.basemap === b.id ? 'true' : 'false');
      t.title = b.sub;
      t.addEventListener('click', function () {
        PW.state.basemap = b.id;
        gambarLapisan();
        PW.aksi.basemapBerubah(b.id);
      });
      wadahB.appendChild(t);
    });

    var wadah = $('#lapisan-isi');
    wadah.innerHTML = '';
    LAPISAN.forEach(function (l) {
      var t = el('button', 'sakelar');
      t.type = 'button';
      t.setAttribute('aria-pressed', PW.state.lapisan[l.id] ? 'true' : 'false');
      var isi = el('span', 'sakelar-teks');
      isi.appendChild(el('span', 'sakelar-nama', l.nama));
      isi.appendChild(el('span', 'sakelar-sub', l.sub));
      t.appendChild(isi);
      t.appendChild(el('span', 'sakelar-lampu'));
      t.addEventListener('click', function () {
        PW.state.lapisan[l.id] = !PW.state.lapisan[l.id];
        t.setAttribute('aria-pressed', PW.state.lapisan[l.id] ? 'true' : 'false');
        PW.aksi.lapisanBerubah(l.id, PW.state.lapisan[l.id]);
      });
      wadah.appendChild(t);
    });
  }

  /* ── legenda ─────────────────────────────────────────────── */

  function gambarLegenda() {
    var min = PW.ringkasan ? PW.ringkasan.elevasi.min : 0;
    var max = PW.ringkasan ? PW.ringkasan.elevasi.max : 2500;

    var ska = $('#legenda-ska');
    ska.innerHTML = '';
    [500, 1000, 1500, 2000, 2500].forEach(function (elev) {
      var n = (elev - min) / (max - min);
      if (n < 0.02 || n > 0.98) return;
      var t = Math.pow(n, 0.62);
      var s = el('span', null, angka(elev));
      s.style.left = (t * 100).toFixed(1) + '%';
      ska.appendChild(s);
    });

    var kat = $('#legenda-kat');
    kat.innerHTML = '';
    KATEGORI.forEach(function (k) {
      var s = el('span');
      var i = el('i');
      i.style.background = k.warna;
      s.appendChild(i);
      s.appendChild(teks(k.nama.replace('Wisata ', '').replace(' dan Budaya', '')));
      kat.appendChild(s);
    });
  }

  /* ── tentang ─────────────────────────────────────────────── */

  function gambarTentang() {
    var r = PW.ringkasan || {};
    var wadah = $('#tentang-stat');
    wadah.innerHTML = '';
    var data = [
      [r.total_wisata || 0, 'Destinasi'],
      [r.jumlah_kecamatan || 0, 'Kecamatan'],
      [r.jumlah_desa || 0, 'Desa'],
      [angka(Math.round(((r.elevasi && r.elevasi.max) || 0) / 10) * 10) + ' m', 'Titik tertinggi']
    ];
    data.forEach(function (d) {
      var s = el('div', 'stat');
      s.appendChild(el('b', null, typeof d[0] === 'number' ? angka(d[0]) : d[0]));
      s.appendChild(el('span', null, d[1]));
      wadah.appendChild(s);
    });
  }

  /* ── pemasangan ──────────────────────────────────────────── */

  PW.ui.pasang = function (aksi) {
    PW.aksi = aksi;

    gambarSaring();
    gambarDaftar();
    gambarLapisan();
    gambarLegenda();
    gambarTentang();

    // tab
    var tabs = document.querySelectorAll('.tab-tombol');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        PW.state.tab = this.dataset.tab;
        for (var j = 0; j < tabs.length; j++) tabs[j].classList.toggle('aktif', tabs[j] === this);
        gambarDaftar();
      });
    }

    // pencarian
    var cari = $('#cari');
    var bersih = $('#cari-bersih');
    cari.addEventListener('input', function () {
      PW.state.cari = this.value.trim().toLowerCase();
      bersih.hidden = !this.value;
      gambarDaftar();
      PW.aksi.saringBerubah();
    });
    bersih.addEventListener('click', function () {
      cari.value = '';
      PW.state.cari = '';
      bersih.hidden = true;
      gambarDaftar();
      PW.aksi.saringBerubah();
      cari.focus();
    });

    // kartu
    $('#kartu-tutup').addEventListener('click', function () { PW.aksi.tutup(); });
    $('#kartu-fokus').addEventListener('click', function () {
      if (PW.state.aktif) PW.aksi.fokus(PW.state.aktif);
    });

    // lapisan & tentang
    $('#tombol-lapisan').addEventListener('click', function () {
      var l = $('#lapisan');
      l.hidden = !l.hidden;
      this.setAttribute('aria-pressed', l.hidden ? 'false' : 'true');
      if (!l.hidden) $('#tentang').hidden = true;
    });
    $('#lapisan-tutup').addEventListener('click', function () {
      $('#lapisan').hidden = true;
      $('#tombol-lapisan').setAttribute('aria-pressed', 'false');
    });

    $('#tombol-tentang').addEventListener('click', function () {
      var t = $('#tentang');
      t.hidden = !t.hidden;
      this.setAttribute('aria-pressed', t.hidden ? 'false' : 'true');
      if (!t.hidden) $('#lapisan').hidden = true;
    });
    $('#tentang-tutup').addEventListener('click', function () {
      $('#tentang').hidden = true;
      $('#tombol-tentang').setAttribute('aria-pressed', 'false');
    });

    // keliling
    $('#tombol-keliling').addEventListener('click', function () { PW.aksi.keliling(); });

    // ponsel: laci panel
    var panel = $('#panel');
    $('#panel-tarik').addEventListener('click', function () {
      panel.classList.toggle('terbuka');
    });
    panel.addEventListener('click', function (e) {
      if (e.target.closest('.baris') && window.matchMedia('(max-width: 900px)').matches) {
        panel.classList.remove('terbuka');
      }
    });

    // merek = pulang ke tampilan awal
    $('#merek').addEventListener('click', function (e) {
      e.preventDefault();
      PW.aksi.ikhtisar();
    });
  };

  PW.ui.gambarSaring = gambarSaring;
  PW.ui.gambarDaftar = gambarDaftar;
  PW.ui.gambarLegenda = gambarLegenda;
  PW.ui.esc = esc;
  PW.ui.terlihat = terlihat;
  PW.ui.cocokCari = cocokCari;

  /* ── pengumuman ──────────────────────────────────────────── */

  var jamUmum;
  PW.ui.umumkan = function (teks) {
    var p = $('#pengumuman');
    p.textContent = teks;
    p.classList.add('tampil');
    clearTimeout(jamUmum);
    jamUmum = setTimeout(function () { p.classList.remove('tampil'); }, 2400);
  };

  PW.ui.pemuatan = function (persen, status) {
    var isi = $('#muat-isi');
    if (isi) isi.style.width = Math.max(0, Math.min(100, persen)) + '%';
    if (status) {
      var s = $('#muat-status');
      if (s) s.textContent = status;
    }
  };

})(window.PW);
