/* ═══════════════════════════════════════════════════════════════
   data.js — pemuat berkas data
   ═══════════════════════════════════════════════════════════════ */

window.PW = window.PW || {};

(function (PW) {
  'use strict';

  /* ── titik akar ─────────────────────────────────────────────────
     Semua jalur aset dihitung dari folder tempat index.html berada,
     bukan dari bentuk URL-nya. Tanpa ini situs hanya jalan di akar
     domain ("/"), dan mati begitu dipasang di subpath seperti
     "/peta-wisata-3D/" — semua fetch dan tekstur akan menunjuk ke
     "/data/…" yang tidak ada.

     <script> yang sedang dieksekusi berasal dari js/, jadi membuang
     "js/data.js" dari src-nya menyisakan folder index.html. Kalau
     deteksi gagal (mis. skrip digabung atau dimuat sebagai modul),
     cadangannya folder dari location.pathname. */
  function hitungAkar() {
    var akar = '';
    try {
      var s = document.currentScript;
      if (s && s.src) {
        akar = s.src.replace(/[?#].*$/, '')   /* buang ?v=1 / #x */
          .replace(/\/[^\/]*$/, '/')          /* buang "data.js" */
          .replace(/js\/$/, '');              /* buang "js/" */
      }
    } catch (e) { akar = ''; }
    if (!akar) {
      /* Cadangan bila currentScript tidak terbaca (skrip digabung atau
         dimuat sebagai modul): pakai URL halaman. "/x/" tetap "/x/",
         "/x/a.html" jadi "/x/", "/x" jadi "/x/" supaya garis miring
         penutupnya tidak hilang. */
      var p = location.pathname;
      akar = /\/$/.test(p) ? p
        : (/\.[^\/]+$/.test(p) ? p.replace(/[^\/]*$/, '/') : p + '/');
    }
    return akar;
  }

  var akar = hitungAkar();

  /** Gabungkan jalur relatif ke titik akar; buang "/" di depan. */
  PW.jalur = function (p) {
    return akar + String(p).replace(/^\/+/, '');
  };

  var AKAR = PW.jalur('data/');
  var simpan = {};

  PW.ambil = function (nama) {
    if (simpan[nama]) return Promise.resolve(simpan[nama]);
    return fetch(AKAR + nama + '.json', { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('Gagal memuat ' + nama + ' (' + r.status + ')');
        return r.json();
      })
      .then(function (d) { simpan[nama] = d; return d; });
  };

  /**
   * Muat sekumpulan berkas berurutan, laporkan kemajuan.
   * daftar : [nama, …]
   * kembali: objek { nama: isi }
   */
  PW.muatBertahap = function (daftar, saat, onSelesai) {
    var hasil = {};
    var i = 0;

    function lanjut() {
      if (i >= daftar.length) return Promise.resolve(hasil);
      var nama = daftar[i++];
      if (saat) saat(nama, i - 1, daftar.length);
      return PW.ambil(nama).then(function (d) {
        hasil[nama] = d;
        return onSelesai ? onSelesai(nama, d) : null;
      }).then(function () {
        return lanjut();
      });
    }

    return lanjut();
  };

  /** Muat paralel untuk aset berat yang tidak menghambat tampilan awal. */
  PW.muatParalel = function (daftar, onSelesai) {
    var hasil = {};
    return Promise.all(
      daftar.map(function (nama) {
        return PW.ambil(nama).then(function (d) {
          hasil[nama] = d;
          if (onSelesai) onSelesai(nama, d);
        });
      })
    ).then(function () { return hasil; });
  };

})(window.PW);
