/* ═══════════════════════════════════════════════════════════════
   data.js — pemuat berkas data
   ═══════════════════════════════════════════════════════════════ */

window.PW = window.PW || {};

(function (PW) {
  'use strict';

  var AKAR = 'data/';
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
