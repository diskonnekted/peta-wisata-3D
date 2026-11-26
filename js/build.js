/* ═══════════════════════════════════════════════════════════════
   build.js — pembentuk geometri peta
   Semua koordinat data memakai (x, y, z) dengan y = arah utara
   dan z = meter di atas titik terendah. Three.js: (x, z, -y).
   ═══════════════════════════════════════════════════════════════ */

window.PW = window.PW || {};

(function (PW) {
  'use strict';

  var T = THREE;

  PW.EXAG = 1.8;          // pengali tinggi relief
  PW.S = 0;               // web_scale × EXAG, diisi saat terrain dibangun
  PW.terrainMin = 0;      // z_rel terendah
  PW.terrainMax = 1;      // z_rel tertinggi

  /* ── warna ───────────────────────────────────────────────── */

  // Renderer memakai outputEncoding sRGB (three r128), sehingga seluruh
  // nilai warna harus dikonversi ke ruang linear lebih dulu.
  PW.warna = function (hex) { return new T.Color(hex).convertSRGBToLinear(); };

  var RAMP_HEX = [
    [0.00, '#23614a'], [0.08, '#2d7350'], [0.18, '#3c8855'], [0.28, '#559a58'],
    [0.38, '#79a95c'], [0.48, '#9db464'], [0.58, '#bfbc72'], [0.68, '#d6bf8c'],
    [0.78, '#dcc9a6'], [0.88, '#d9cfc2'], [1.00, '#f4f1ea']
  ];

  var RAMP = RAMP_HEX.map(function (r) { return [r[0], PW.warna(r[1])]; });

  /** Warna relief untuk posisi ternormalisasi 0..1. */
  PW.warnaRelief = function (t, keluar) {
    var c = keluar || new T.Color();
    if (t <= 0) return c.copy(RAMP[0][1]);
    if (t >= 1) return c.copy(RAMP[RAMP.length - 1][1]);
    for (var i = 1; i < RAMP.length; i++) {
      if (t <= RAMP[i][0]) {
        var a = RAMP[i - 1], b = RAMP[i];
        var f = (t - a[0]) / (b[0] - a[0]);
        return c.copy(a[1]).lerp(b[1], f);
      }
    }
    return c.copy(RAMP[RAMP.length - 1][1]);
  };

  /** Normalisasi ketinggian: akar pangkat agar dataran rendah dapat porsi warna. */
  PW.norm = function (zrel) {
    var n = (zrel - PW.terrainMin) / (PW.terrainMax - PW.terrainMin);
    return Math.pow(n < 0 ? 0 : n > 1 ? 1 : n, 0.62);
  };

  /* ── terrain ─────────────────────────────────────────────── */

  /** Bangun mesh relief + warna hipsometrik + bayangan cekungan. */
  PW.bangunTerrain = function (terrain) {
    var top = terrain.top;
    var WS = terrain.metadata.web_scale;
    PW.S = WS * PW.EXAG;

    var x = top.x, y = top.y, z = top.z, uu = top.u, vv = top.v, f = top.faces;
    var n = x.length;
    var S = PW.S;

    var zmin = Infinity, zmax = -Infinity, i;
    for (i = 0; i < n; i++) {
      if (z[i] < zmin) zmin = z[i];
      if (z[i] > zmax) zmax = z[i];
    }
    PW.terrainMin = zmin;
    PW.terrainMax = zmax;

    var pos = new Float32Array(n * 3);
    for (i = 0; i < n; i++) {
      pos[i * 3] = x[i];
      pos[i * 3 + 1] = z[i] * S;
      pos[i * 3 + 2] = -y[i];
    }

    var uv = new Float32Array(n * 2);
    for (i = 0; i < n; i++) {
      uv[i * 2] = uu[i];
      uv[i * 2 + 1] = 1 - vv[i];
    }

    // Rata-rata tinggi tetangga → deteksi cekungan/punggungan
    var jumlah = new Float32Array(n);
    var tinggi = new Float32Array(n);
    for (i = 0; i < f.length; i += 3) {
      var a = f[i], b = f[i + 1], c = f[i + 2];
      jumlah[a] += 2; tinggi[a] += z[b] + z[c];
      jumlah[b] += 2; tinggi[b] += z[a] + z[c];
      jumlah[c] += 2; tinggi[c] += z[a] + z[b];
    }

    var col = new Float32Array(n * 3);
    var warna = new T.Color();
    var jml = zmax - zmin || 1;
    for (i = 0; i < n; i++) {
      PW.warnaRelief(PW.norm(z[i]), warna);

      // bayangan cekungan: lembah digelapkan, punggung diterangkan
      var rata = jumlah[i] > 0 ? tinggi[i] / jumlah[i] : z[i];
      var cekung = (rata - z[i]) / jml;
      var bayang = 1 - Math.max(-0.10, Math.min(0.13, cekung * 1.15));

      // butiran kecil agar permukaan tidak terlihat rata
      var butir = 0.97 + ((Math.sin(x[i] * 91.7 + y[i] * 57.3) * 43758.5) % 1 + 1) * 0.015;

      var k = bayang * butir;
      col[i * 3] = warna.r * k;
      col[i * 3 + 1] = warna.g * k;
      col[i * 3 + 2] = warna.b * k;
    }

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.setIndex(new T.BufferAttribute(new Uint32Array(f), 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    var matRelief = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: false
    });

    var mesh = new T.Mesh(geo, matRelief);
    mesh.name = 'terrain';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.geo = geo;
    mesh.userData.matRelief = matRelief;

    return mesh;
  };

  /** Landasan diorama: dinding tegak di sepanjang tepi kabupaten. */
  PW.bangunLandasan = function (terrain, mesh, kedalaman) {
    var top = terrain.top;
    var edges = terrain.boundary_edges || [];
    var S = PW.S;
    var dasar = -kedalaman;

    var x = top.x, y = top.y, z = top.z;
    var pos = new Float32Array(edges.length * 4 * 3);
    var col = new Float32Array(edges.length * 4 * 3);

    var atas = PW.warna('#d8cdb8');
    var bawah = PW.warna('#8d7f68');

    var p = 0;
    function tulis(px, py, pz, k) {
      pos[p] = px; pos[p + 1] = py; pos[p + 2] = pz;
      var c = bawah.clone().lerp(atas, k);
      col[p] = c.r; col[p + 1] = c.g; col[p + 2] = c.b;
      p += 3;
    }

    for (var e = 0; e < edges.length; e++) {
      var i0 = edges[e][0], i1 = edges[e][1];
      var ax = x[i0], ay = -y[i0], az = z[i0] * S;
      var bx = x[i1], by = -y[i1], bz = z[i1] * S;

      // segitiga 1
      tulis(ax, dasar, ay, 0);
      tulis(bx, dasar, by, 0);
      tulis(bx, bz, by, 1);
      // segitiga 2
      tulis(ax, dasar, ay, 0);
      tulis(bx, bz, by, 1);
      tulis(ax, az, ay, 1);
    }

    // 4 verteks per sisi, 6 dipakai → isi sisa slot dengan nol
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.computeVertexNormals();

    var mat = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
      side: T.DoubleSide,
      flatShading: true
    });

    var m = new T.Mesh(geo, mat);
    m.name = 'landasan';
    return m;
  };

  /* ── pita (jalan, sungai, batas) ─────────────────────────── */

  /**
   * Ubah busur datar menjadi pita dua sisi yang menempel di relief.
   * arcs  : [[x, y, z, x, y, z, …], …]
   * opt   : { lebar: number|Array, warna: hex|Array, lift, alfa, bayang }
   */
  PW.pita = function (arcs, opt) {
    var S = PW.S;
    var lift = opt.lift == null ? 0.022 : opt.lift;
    var lebarArr = Array.isArray(opt.lebar) ? opt.lebar : null;
    var lebarTetap = lebarArr ? 0 : opt.lebar;
    var warnaArr = null;
    if (opt.warna) {
      warnaArr = (Array.isArray(opt.warna) ? opt.warna : [opt.warna]).map(PW.warna);
    }

    var total = 0;
    for (var i = 0; i < arcs.length; i++) {
      var nseg = arcs[i].length / 3 - 1;
      if (nseg > 0) total += nseg * 6;
    }
    if (!total) return null;

    var pos = new Float32Array(total * 3);
    var col = warnaArr ? new Float32Array(total * 3) : null;
    var p = 0;

    for (var a = 0; a < arcs.length; a++) {
      var arc = arcs[a];
      var n = arc.length / 3;
      var hw = (lebarArr ? lebarArr[a] : lebarTetap) * 0.5;
      var c = warnaArr ? warnaArr[Math.min(warnaArr.length - 1, opt.kelas ? opt.kelas[a] : 0)] : null;

      for (var k = 0; k < n - 1; k++) {
        var x0 = arc[k * 3], y0 = arc[k * 3 + 1], z0 = arc[k * 3 + 2];
        var x1 = arc[(k + 1) * 3], y1 = arc[(k + 1) * 3 + 1], z1 = arc[(k + 1) * 3 + 2];

        var px0 = x0, pz0 = -y0, py0 = z0 * S + lift;
        var px1 = x1, pz1 = -y1, py1 = z1 * S + lift;

        var dx = px1 - px0, dz = pz1 - pz0;
        var len = Math.sqrt(dx * dx + dz * dz);
        if (len < 1e-7) continue;
        var ux = dx / len, uz = dz / len;

        // sedikit dipanjangkan agar sambungan tidak berlubang
        var ext = hw * 0.6;
        var ax0 = px0 - ux * ext, az0 = pz0 - uz * ext;
        var ax1 = px1 + ux * ext, az1 = pz1 + uz * ext;

        var nx = -uz * hw, nz = ux * hw;

        var v = [
          ax0 + nx, py0, az0 + nz,
          ax0 - nx, py0, az0 - nz,
          ax1 + nx, py1, az1 + nz,
          ax0 - nx, py0, az0 - nz,
          ax1 - nx, py1, az1 - nz,
          ax1 + nx, py1, az1 + nz
        ];

        for (var q = 0; q < 18; q++) pos[p * 3 + q] = v[q];
        if (col) {
          for (var w = 0; w < 6; w++) {
            col[p * 3 + w * 3] = c.r;
            col[p * 3 + w * 3 + 1] = c.g;
            col[p * 3 + w * 3 + 2] = c.b;
          }
        }
        p += 6;
      }
    }

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos.subarray(0, p * 3), 3));
    if (col) geo.setAttribute('color', new T.BufferAttribute(col.subarray(0, p * 3), 3));
    geo.computeVertexNormals();

    var mat = new T.MeshStandardMaterial({
      color: warnaArr ? 0xffffff : PW.warna(opt.warna || '#ffffff'),
      vertexColors: !!col,
      transparent: opt.alfa != null && opt.alfa < 1,
      opacity: opt.alfa == null ? 1 : opt.alfa,
      roughness: opt.kasar == null ? 0.9 : opt.kasar,
      metalness: 0,
      side: T.DoubleSide,
      depthWrite: opt.alfa == null || opt.alfa >= 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    var m = new T.Mesh(geo, mat);
    m.name = opt.nama || 'pita';
    return m;
  };

  /* ── badan air ───────────────────────────────────────────── */

  PW.bangunAir = function (daftar) {
    var S = PW.S;
    var pos = [];
    var i, j;

    for (i = 0; i < daftar.length; i++) {
      var v = daftar[i].vertices;
      var n = v.length / 3;
      if (n < 3) continue;

      var cx = 0, cz = 0, ca = 0;
      for (j = 0; j < n; j++) {
        cx += v[j * 3];
        cz += -v[j * 3 + 2];
        ca += v[j * 3 + 1];
      }
      cx /= n; cz /= n; ca /= n;
      var cy = ca * S + 0.014;

      for (j = 0; j < n; j++) {
        var k = (j + 1) % n;
        pos.push(
          cx, cy, cz,
          v[j * 3], v[j * 3 + 1] * S + 0.014, -v[j * 3 + 2],
          v[k * 3], v[k * 3 + 1] * S + 0.014, -v[k * 3 + 2]
        );
      }
    }

    if (!pos.length) return null;

    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    geo.computeVertexNormals();

    var mat = new T.MeshStandardMaterial({
      color: PW.warna('#4fa8cf'),
      roughness: 0.18,
      metalness: 0.22,
      transparent: true,
      opacity: 0.92,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3
    });

    var m = new T.Mesh(geo, mat);
    m.name = 'air';
    return m;
  };

  /* ── permukiman ──────────────────────────────────────────── */

  PW.bangunBangunan = function (daftar, jml) {
    var S = PW.S;
    var n = Math.min(jml || daftar.length, daftar.length);

    var geo = new T.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);

    var mat = new T.MeshStandardMaterial({
      roughness: 0.86,
      metalness: 0.0
    });

    var mesh = new T.InstancedMesh(geo, mat, n);
    mesh.name = 'bangunan';
    mesh.instanceMatrix.setUsage(T.StaticDrawUsage);

    var dummy = new T.Object3D();
    var c = new T.Color();
    var palet = ['#e6ddcc', '#ddd2be', '#e9e0d2', '#d8cbb4', '#e2d6c1', '#cfc3ad'];

    for (var i = 0; i < n; i++) {
      var b = daftar[i];
      dummy.position.set(b[0], b[2] * S, b[1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(b[3], Math.max(b[5] * PW.EXAG, 0.004), b[4]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      var pi = (i * 2654435761) % palet.length;
      mesh.setColorAt(i, c.copy(PW.warna(palet[pi < 0 ? 0 : pi])));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  };

  /* ── vegetasi ────────────────────────────────────────────── */

  PW.bangunPohon = function (daftar, batas) {
    var S = PW.S;
    var n = Math.min(batas || daftar.length, daftar.length);

    var geo = new T.IcosahedronGeometry(1, 0);
    geo.translate(0, 0.62, 0);
    geo.scale(1, 1.18, 1);

    var mat = new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true });
    var mesh = new T.InstancedMesh(geo, mat, n);
    mesh.name = 'pohon';
    mesh.instanceMatrix.setUsage(T.StaticDrawUsage);

    var dummy = new T.Object3D();
    var c = new T.Color();
    var palet = ['#37693f', '#3f7546', '#2f5f3a', '#477a47', '#356a44'];

    for (var i = 0; i < n; i++) {
      var t = daftar[i];
      var r = 0.0055 * (t[3] || 1) * 2.6;
      dummy.position.set(t[0], t[2] * S - 0.004, t[1]);
      dummy.rotation.set(0, (i % 12) * 0.52, 0);
      dummy.scale.set(r, r * 1.5, r);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, c.copy(PW.warna(palet[i % palet.length])));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  };

  PW.bangunRumpun = function (daftar) {
    var S = PW.S;
    var n = daftar.length;
    var geo = new T.IcosahedronGeometry(1, 1);
    geo.translate(0, 0.12, 0);

    var mat = new T.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true });
    var mesh = new T.InstancedMesh(geo, mat, n);
    mesh.name = 'rumpun';
    mesh.instanceMatrix.setUsage(T.StaticDrawUsage);

    var dummy = new T.Object3D();
    var c = new T.Color();

    for (var i = 0; i < n; i++) {
      var r = daftar[i];
      var rad = (r[3] || 0.2) * 0.92;
      var tin = Math.max((r[4] || 0.05) * 0.55, 0.012);
      dummy.position.set(r[0], r[2] * S - 0.008, r[1]);
      dummy.rotation.set(0, (i % 9) * 0.7, 0);
      dummy.scale.set(rad, tin, rad);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, c.copy(PW.warna(i % 3 === 0 ? '#2c5c3c' : '#356b42')));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  };

  /* ── sorotan penanda terpilih ────────────────────────────── */

  PW.bangunSorotan = function () {
    var grp = new T.Group();

    var ring = new T.Mesh(
      new T.RingGeometry(0.52, 0.68, 40),
      new T.MeshBasicMaterial({
        color: PW.warna('#ffffff'),
        transparent: true,
        opacity: 0.75,
        side: T.DoubleSide,
        depthWrite: false
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.name = 'ring';
    grp.add(ring);

    var tiang = new T.Mesh(
      new T.CylinderGeometry(0.05, 0.05, 1, 8, 1, true),
      new T.MeshBasicMaterial({
        color: PW.warna('#ffffff'),
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      })
    );
    tiang.name = 'tiang';
    grp.add(tiang);

    grp.visible = false;
    return grp;
  };

  /* ── pemilih ─────────────────────────────────────────────── */

  PW.Pemilih = function (kamera, kanvas) {
    var ray = new T.Raycaster();
    var ndc = new T.Vector2();

    return function (ev, sasaran) {
      var r = kanvas.getBoundingClientRect();
      ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
      ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ndc, kamera);
      var hits = ray.intersectObjects(sasaran, false);
      return hits.length ? hits[0] : null;
    };
  };

})(window.PW);
