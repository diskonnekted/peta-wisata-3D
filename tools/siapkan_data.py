"""
Siapkan basis data Peta Wisata 3D Kabupaten Banjarnegara.

Sumber  : I:\\tataruang2  (mesh 3D, geojson tematik, geojson tematik jalan/sungai)
Keluaran: I:\\petawisata\\data\\*.json

Semua koordinat keluaran memakai sistem koordinat WebGL milik mesh 3D:
    x  = (lon - CENTER_LON) * 111319.5 * WEB_SCALE * cos(CENTER_LAT)
    y  = (lat - CENTER_LAT) * 111319.5 * WEB_SCALE
    z  = elevasi - ELEV_MIN                      (meter, belum dikali WEB_SCALE)

Saat dirender di Three.js: posisi = (x, z * WEB_SCALE * EKSPONEN, -y)
"""

import json
import math
import os
import shutil

import numpy as np
from PIL import Image

SRC = r"I:\tataruang2"
DST = r"I:\petawisata"
OUT = os.path.join(DST, "data")

CENTER_LON = 109.63970499999999
CENTER_LAT = -7.3559375
WEB_SCALE = 0.0016290588799410689
KX = 111319.5 * WEB_SCALE * math.cos(math.radians(CENTER_LAT))
KY = 111319.5 * WEB_SCALE


def web(lon, lat):
    """Derajat -> koordinat web (x, y). Mendukung numpy array."""
    return (lon - CENTER_LON) * KX, (lat - CENTER_LAT) * KY


def jload(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def jdump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------------------
# 1. Mesh terrain + raster ketinggian
# ---------------------------------------------------------------------------

terrain = jload(os.path.join(SRC, "web", "data", "banjarnegara_terrain.json"))
META = terrain["metadata"]
ELEV_MIN = META["elevation"]["min"]
ELEV_MAX = META["elevation"]["max"]

vx = np.asarray(terrain["top"]["x"], dtype=np.float64)
vy = np.asarray(terrain["top"]["y"], dtype=np.float64)
vz = np.asarray(terrain["top"]["z"], dtype=np.float64)
faces = np.asarray(terrain["top"]["faces"], dtype=np.int64).reshape(-1, 3)

PAD = 1.0
RX0, RX1 = vx.min() - PAD, vx.max() + PAD
RY0, RY1 = vy.min() - PAD, vy.max() + PAD
RW = 1800
RH = int(round(RW * (RY1 - RY0) / (RX1 - RX0)))
PX = (RX1 - RX0) / RW
PY = (RY1 - RY0) / RH

print(f"[terrain] {len(vx)} verteks, {len(faces)} segitiga, raster {RW}x{RH}")


def build_height_raster():
    """Rasterisasi mesh (barisentrik per segitiga) menjadi peta tinggi."""
    img = np.full((RH, RW), np.nan, dtype=np.float32)
    tri = np.stack([vx[faces], vy[faces], vz[faces]], axis=2)  # (n,3,3)

    for (ax, ay, az), (bx, by, bz), (cx, cy, cz) in tri:
        x0 = int((min(ax, bx, cx) - RX0) / PX) - 1
        x1 = int((max(ax, bx, cx) - RX0) / PX) + 2
        y0 = int((min(ay, by, cy) - RY0) / PY) - 1
        y1 = int((max(ay, by, cy) - RY0) / PY) + 2
        x0 = max(x0, 0)
        y0 = max(y0, 0)
        x1 = min(x1, RW)
        y1 = min(y1, RH)
        if x1 <= x0 or y1 <= y0:
            continue

        gx = RX0 + (np.arange(x0, x1) + 0.5) * PX
        gy = RY0 + (np.arange(y0, y1) + 0.5) * PY
        gxx, gyy = np.meshgrid(gx, gy)

        det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(det) < 1e-12:
            continue
        w1 = ((by - cy) * (gxx - cx) + (cx - bx) * (gyy - cy)) / det
        w2 = ((cy - ay) * (gxx - cx) + (ax - cx) * (gyy - cy)) / det
        w3 = 1.0 - w1 - w2
        inside = (w1 >= -0.002) & (w2 >= -0.002) & (w3 >= -0.002)
        if not inside.any():
            continue
        zz = w1 * az + w2 * bz + w3 * cz
        sub = img[y0:y1, x0:x1]
        sub[inside] = zz[inside]

    # Tutup lubang tipis di tepi poligon dengan dilasi nilai terdekat
    for _ in range(80):
        if not np.isnan(img).any():
            break
        nan = np.isnan(img)
        acc = np.zeros_like(img)
        cnt = np.zeros_like(img)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(np.roll(img, dy, axis=0), dx, axis=1)
            ok = ~np.isnan(sh)
            acc[ok] += sh[ok]
            cnt[ok] += 1
        fill = nan & (cnt > 0)
        img[fill] = acc[fill] / cnt[fill]
    img[np.isnan(img)] = float(np.nanmin(img[np.isfinite(img)]))
    return img


HEIGHT = build_height_raster()
print(f"[terrain] elevasi raster {float(HEIGHT.min()):.1f} .. {float(HEIGHT.max()):.1f} m")


def z_at(x, y):
    """Sampel bilinear tinggi (z_rel) pada koordinat web."""
    x = np.asarray(x, dtype=np.float64)
    y = np.asarray(y, dtype=np.float64)
    fx = (x - RX0) / PX - 0.5
    fy = (y - RY0) / PY - 0.5
    x0 = np.clip(np.floor(fx).astype(np.int64), 0, RW - 2)
    y0 = np.clip(np.floor(fy).astype(np.int64), 0, RH - 2)
    tx = np.clip(fx - x0, 0.0, 1.0)
    ty = np.clip(fy - y0, 0.0, 1.0)
    h00 = HEIGHT[y0, x0]
    h10 = HEIGHT[y0, x0 + 1]
    h01 = HEIGHT[y0 + 1, x0]
    h11 = HEIGHT[y0 + 1, x0 + 1]
    top = h00 * (1 - tx) + h10 * tx
    bot = h01 * (1 - tx) + h11 * tx
    return (top * (1 - ty) + bot * ty).astype(np.float64)


# ---------------------------------------------------------------------------
# 2. Penyederhanaan garis (Douglas-Peucker, vektor numpy)
# ---------------------------------------------------------------------------

def dp_mask(pts, tol):
    """Kembalikan mask boolean verteks yang dipertahankan."""
    n = len(pts)
    keep = np.zeros(n, dtype=bool)
    keep[0] = keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        seg = pts[i + 1 : j, :2]
        a, b = pts[i, :2], pts[j, :2]
        ab = b - a
        L = math.hypot(ab[0], ab[1])
        rel = seg - a
        if L < 1e-12:
            d = np.hypot(rel[:, 0], rel[:, 1])
        else:
            d = np.abs(ab[0] * rel[:, 1] - ab[1] * rel[:, 0]) / L
        k = int(np.argmax(d))
        if d[k] > tol:
            m = i + 1 + k
            keep[m] = True
            stack.append((i, m))
            stack.append((m, j))
    return keep


def simplify_lonlat(ring, tol=0.00032):
    """Sederhanakan cincin lon/lat, kembalikan array (n,2)."""
    p = np.asarray(ring, dtype=np.float64)
    if p.ndim != 2 or p.shape[0] < 3:
        return p[:, :2] if p.ndim == 2 else p.reshape(-1, 2)
    if p.shape[1] > 2:
        p = p[:, :2]
    if np.allclose(p[0], p[-1]):
        p = p[:-1]
    if len(p) < 4:
        return p
    closed = np.vstack([p, p[0]])
    keep = dp_mask(closed, tol)
    out = closed[keep]
    # pastikan tetap tertutup
    if not np.allclose(out[0], out[-1]):
        out = np.vstack([out, out[0]])
    return out


def extrude(rings_lonlat, dec=1):
    """Ubah cincin lon/lat menjadi daftar busur [x,y,z,...] siap render."""
    arcs = []
    for ring in rings_lonlat:
        p = np.asarray(ring, dtype=np.float64)
        if len(p) < 2:
            continue
        x, y = web(p[:, 0], p[:, 1])
        z = z_at(x, y)
        n = len(x)
        idx = list(range(0, n, dec))
        if idx[-1] != n - 1:
            idx.append(n - 1)
        flat = []
        for i in idx:
            flat.extend((round(float(x[i]), 3), round(float(y[i]), 3), round(float(z[i]), 2)))
        if len(flat) >= 6:
            arcs.append(flat)
    return arcs


def rings_of(geom):
    """Ambil seluruh cincin luar dari Polygon / MultiPolygon / GeometryCollection."""
    if not geom:
        return []
    t = geom.get("type")
    if t == "Polygon":
        return [geom["coordinates"][0]]
    if t == "MultiPolygon":
        return [poly[0] for poly in geom["coordinates"]]
    if t == "GeometryCollection":
        out = []
        for g in geom.get("geometries") or []:
            out.extend(rings_of(g))
        return out
    return []


# ---------------------------------------------------------------------------
# 3. Titik wisata
# ---------------------------------------------------------------------------

wisata_src = jload(os.path.join(SRC, "geojson", "tema", "wisata.geojson"))
KATEGORI_ORDER = [
    "Wisata Alam",
    "Wisata Buatan",
    "Desa Wisata",
    "Wisata Religi dan Budaya",
]

wisata = []
for f in wisata_src["features"]:
    p = f["properties"]
    lon, lat = f["geometry"]["coordinates"][:2]
    x, y = web(lon, lat)
    z = float(z_at(x, y))
    wisata.append(
        {
            "id": p.get("id") or "",
            "nama": (p.get("nama") or "").strip(),
            "kategori": p.get("kategori") or "Wisata Alam",
            "ket": (p.get("keterangan") or "").strip(),
            "desa": (p.get("desa") or "").strip(),
            "kec": (p.get("kecamatan") or "").strip(),
            "foto": (p.get("foto") or "").strip(),
            "tautan": (p.get("tautan") or "").strip(),
            "sumber": (p.get("sumber") or "").strip(),
            "lon": round(lon, 6),
            "lat": round(lat, 6),
            "x": round(float(x), 3),
            "y": round(float(y), 3),
            "z": round(z, 2),
            "elev": round(ELEV_MIN + z, 1),
        }
    )
wisata.sort(key=lambda d: (KATEGORI_ORDER.index(d["kategori"]) if d["kategori"] in KATEGORI_ORDER else 9, d["nama"]))

print(f"[wisata] {len(wisata)} titik")
jdump(os.path.join(OUT, "wisata.json"), wisata)


# ---------------------------------------------------------------------------
# 4. Titik fasilitas pusat kota (manual, dari data kurasi tataruang2)
# ---------------------------------------------------------------------------

poi_src = jload(os.path.join(SRC, "web", "data", "kecamatan_banjarnegara_poi.json"))
poi = []
for p in poi_src:
    x, y = web(p["lon"], p["lat"])
    z = float(z_at(x, y))
    poi.append(
        {
            "id": p.get("id"),
            "nama": p.get("nama"),
            "kategori": p.get("kategori"),
            "ket": p.get("keterangan", ""),
            "desa": p.get("desa", ""),
            "ikon": p.get("icon", ""),
            "lon": round(p["lon"], 6),
            "lat": round(p["lat"], 6),
            "x": round(float(x), 3),
            "y": round(float(y), 3),
            "z": round(z, 2),
            "elev": round(ELEV_MIN + z, 1),
        }
    )
jdump(os.path.join(OUT, "fasilitas_kota.json"), poi)
print(f"[fasilitas] {len(poi)} titik")


# ---------------------------------------------------------------------------
# 5. Batas kecamatan (+ titik label yang benar-benar di dalam poligon)
# ---------------------------------------------------------------------------

kec_src = jload(os.path.join(SRC, "geojson", "index", "batas_kecamatan.geojson"))


def label_point(pts2d):
    """Cari titik interior dengan jarak maksimum ke tepi (kisi kasar)."""
    x0, x1 = pts2d[:, 0].min(), pts2d[:, 0].max()
    y0, y1 = pts2d[:, 1].min(), pts2d[:, 1].max()
    best, bestd = None, -1.0
    for yy in np.linspace(y0, y1, 44):
        for xx in np.linspace(x0, x1, 44):
            d = np.hypot(pts2d[:, 0] - xx, pts2d[:, 1] - yy).min()
            if point_in_poly(xx, yy, pts2d) and d > bestd:
                bestd, best = d, (xx, yy)
    if best is None:
        return pts2d[:, 0].mean(), pts2d[:, 1].mean()
    return best


def point_in_poly(px, py, poly):
    xs, ys = poly[:, 0], poly[:, 1]
    xn, yn = np.roll(xs, -1), np.roll(ys, -1)
    cond = ((ys > py) != (yn > py)) & (
        px < (xn - xs) * (py - ys) / np.where(yn == ys, 1e-12, yn - ys) + xs
    )
    return bool(np.count_nonzero(cond) % 2)


kecamatan = []
for f in kec_src["features"]:
    pr = f["properties"]
    nama = (pr.get("kecamatan") or pr.get("nama") or "").strip()
    rings = rings_of(f["geometry"])
    big = max(rings, key=lambda r: len(r))
    big2 = simplify_lonlat(big, 0.00028)
    lx, ly = label_point(big2)
    lwx, lwy = web(lx, ly)
    lz = float(z_at(lwx, lwy))
    kecamatan.append(
        {
            "nama": nama,
            "slug": pr.get("slug") or nama.lower().replace(" ", "-"),
            "luas": round(float(pr.get("luas_ha_geo") or 0) / 100.0, 2),
            "label": [round(float(lwx), 2), round(float(lwy), 2), round(lz, 2)],
            "r": extrude([simplify_lonlat(r, 0.00022) for r in rings]),
        }
    )
kecamatan.sort(key=lambda d: d["nama"])
jdump(os.path.join(OUT, "kecamatan.json"), kecamatan)
n_arc = sum(len(k["r"]) for k in kecamatan)
print(f"[kecamatan] {len(kecamatan)} wilayah, {n_arc} busur batas")


# ---------------------------------------------------------------------------
# 6. Batas desa
# ---------------------------------------------------------------------------

desa_src = jload(os.path.join(SRC, "geojson", "index", "batas_desa.geojson"))
desa = []
for f in desa_src["features"]:
    pr = f["properties"]
    arcs = extrude([simplify_lonlat(r, 0.00018) for r in rings_of(f["geometry"])])
    if not arcs:
        continue
    desa.append(
        {
            "d": (pr.get("nama") or pr.get("desa") or "").strip(),
            "k": (pr.get("kecamatan") or "").strip(),
            "r": arcs,
        }
    )
jdump(os.path.join(OUT, "desa.json"), desa)
print(f"[desa] {len(desa)} desa, {sum(len(d['r']) for d in desa)} busur")


# ---------------------------------------------------------------------------
# 7. Jalan (dengan hierarki kelas)
# ---------------------------------------------------------------------------

jal_src = jload(os.path.join(SRC, "geojson", "index", "kab_transportasi.geojson"))
KELAS = {
    "Jalan Arteri Primer": 0,
    "Jalan Kolektor Primer": 1,
    "Jalan Lokal Primer": 2,
    "Jalan Lokal Sekunder": 3,
    "Jalan Tol": 1,
    "Jaringan Jalur Kereta Api Antarkota": 4,
}
garis, kelas_out = [], []
for f in jal_src["features"]:
    nm = (f["properties"].get("NAMOBJ") or "").strip()
    kls = KELAS.get(nm, 3)
    geom = f["geometry"]
    lines = [geom["coordinates"]] if geom["type"] == "LineString" else geom["coordinates"]
    for line in lines:
        p = np.asarray(line, dtype=np.float64)
        if len(p) < 2:
            continue
        if len(p) > 5:
            keep = dp_mask(p, 0.00016)
            p = p[keep]
        x, y = web(p[:, 0], p[:, 1])
        z = z_at(x, y)
        flat = []
        for i in range(len(x)):
            flat.extend((round(float(x[i]), 3), round(float(y[i]), 3), round(float(z[i]), 2)))
        if len(flat) >= 6:
            garis.append(flat)
            kelas_out.append(kls)
jdump(os.path.join(OUT, "jalan.json"), {"kelas": kelas_out, "garis": garis})
n_jalan = len(garis)
print(f"[jalan] {n_jalan} ruas")


# ---------------------------------------------------------------------------
# 8. Sungai (hanya sungai utama agar peta tetap terbaca)
# ---------------------------------------------------------------------------

sun_src = jload(os.path.join(SRC, "geojson", "index", "kab_sungai.geojson"))
garis, lebar = [], []
for f in sun_src["features"]:
    pr = f["properties"]
    panjang = float(pr.get("panjang_km_geo") or 0)
    if panjang < 2.0:
        continue
    geom = f["geometry"]
    lines = [geom["coordinates"]] if geom["type"] == "LineString" else geom["coordinates"]
    for line in lines:
        p = np.asarray(line, dtype=np.float64)
        if len(p) < 2:
            continue
        if len(p) > 5:
            p = p[dp_mask(p, 0.00016)]
        x, y = web(p[:, 0], p[:, 1])
        z = z_at(x, y)
        flat = []
        for i in range(len(x)):
            flat.extend((round(float(x[i]), 3), round(float(y[i]), 3), round(float(z[i]), 2)))
        if len(flat) >= 6:
            garis.append(flat)
            lebar.append(0 if panjang < 6 else (1 if panjang < 16 else 2))
jdump(os.path.join(OUT, "sungai.json"), {"lebar": lebar, "garis": garis})
n_sungai = len(garis)
print(f"[sungai] {n_sungai} ruas (>= 2 km), {len(sun_src['features'])} total")


# ---------------------------------------------------------------------------
# 9. Ringkasan statistik untuk antarmuka
# ---------------------------------------------------------------------------

def count_by(key):
    out = {}
    for w in wisata:
        k = w[key] or "(tidak tercatat)"
        out[k] = out.get(k, 0) + 1
    return out


ringkasan = {
    "total_wisata": len(wisata),
    "per_kategori": count_by("kategori"),
    "per_kecamatan": count_by("kec"),
    "jumlah_kecamatan": len(kecamatan),
    "jumlah_desa": len(desa),
    "jumlah_jalan": n_jalan,
    "jumlah_sungai": n_sungai,
    "elevasi": {
        "min": round(float(HEIGHT.min()) + ELEV_MIN, 0),
        "max": round(float(HEIGHT.max()) + ELEV_MIN, 0),
        "mean": round(float(META["elevation"]["mean"]), 1),
    },
    "luas_km2": round(sum(k["luas"] for k in kecamatan), 1),
    "dimensi_km": META["dimensions_km"],
}
jdump(os.path.join(OUT, "ringkasan.json"), ringkasan)

# ---------------------------------------------------------------------------
# 10. Salin aset 3D + tekstur
# ---------------------------------------------------------------------------

os.makedirs(OUT, exist_ok=True)
for name in (
    "banjarnegara_terrain.json",
    "banjarnegara_buildings.json",
    "banjarnegara_trees.json",
    "banjarnegara_water.json",
    "banjarnegara_forest_clumps.json",
):
    shutil.copy2(os.path.join(SRC, "web", "data", name), os.path.join(OUT, name))
    print(f"[salin] {name}")

os.makedirs(os.path.join(DST, "vendor"), exist_ok=True)
for name in ("three.min.js", "OrbitControls.js"):
    shutil.copy2(os.path.join(SRC, "web", "vendor", name), os.path.join(DST, "vendor", name))
    print(f"[salin] vendor/{name}")


def reencode(src_name, dst_name, max_w, quality):
    im = Image.open(os.path.join(SRC, "web", "data", src_name)).convert("RGB")
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    im.save(os.path.join(OUT, dst_name), "JPEG", quality=quality, optimize=True, progressive=True)
    print(f"[tekstur] {dst_name} {im.width}x{im.height} "
          f"{os.path.getsize(os.path.join(OUT, dst_name)) / 1024:.0f} KB")


reencode("texture_satelit.jpg", "tekstur_satelit.jpg", 2000, 80)
reencode("texture_topo.png", "tekstur_topografi.jpg", 2000, 84)

# Foto destinasi yang tersedia
foto_src = os.path.join(SRC, "geojson", "tema", "foto")
if os.path.isdir(foto_src):
    os.makedirs(os.path.join(DST, "gambar"), exist_ok=True)
    for nama in os.listdir(foto_src):
        shutil.copy2(os.path.join(foto_src, nama), os.path.join(DST, "gambar", nama))
    print(f"[foto] {len(os.listdir(foto_src))} berkas")

print("\nSelesai. Total data: %.1f MB" % (
    sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1048576.0
))
