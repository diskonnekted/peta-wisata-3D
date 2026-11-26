# -*- coding: utf-8 -*-
"""Ambil foto untuk 132 kartu wisata.

Dua sumber:
  1. Wikimedia Commons  -- hanya untuk destinasi yang fotonya benar-benar ada
     dan sudah diverifikasi (lisensi bebas, lebar >= 1000 px).
  2. Esri World Imagery -- potret satelit 8:5 di titik koordinat destinasi,
     dipakai untuk sisanya yang tidak punya foto bebas di Commons.

Keluaran:
  gambar/wisata-XXXX.jpg          1600 x 1000, JPEG progresif kualitas 80
  data/foto.json                  peta id -> metadata berkas

Skrip ini bisa dilanjutkan: destinasi yang sudah ada di foto.json dilewati.
"""

import io
import json
import math
import os
import ssl
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image

try:
    import certifi
    CTX = ssl.create_default_context(cafile=certifi.where())
except Exception:
    CTX = ssl._create_unverified_context()

UA = ("PetaWisataBanjarnegara/1.0 "
      "(peta promosi desa; kontak admin@example.org)")
COMMONS = "https://commons.wikimedia.org/w/api.php"
ESRI = ("https://server.arcgisonline.com/ArcGIS/rest/services/"
        "World_Imagery/MapServer/tile/{z}/{y}/{x}")

LEBAR, TINGGI = 1600, 1000
RASIO = float(LEBAR) / float(TINGGI)          # 1.6

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR_GAMBAR = os.path.join(AKAR, "gambar")
DIR_UBIN = os.path.join(AKAR, "tools", "_ubin")
BERKAS_FOTO = os.path.join(AKAR, "data", "foto.json")
BERKAS_WISATA = os.path.join(AKAR, "data", "wisata.json")

ZOOM = 17          # ~300 m per ubin; 3x2 ubin ~ 900 x 600 m
UBIN_X, UBIN_Y = 3, 2


# --------------------------------------------------------------- KURASI
# id -> (nama berkas Commons, keterangan singkat)
KURASI = {
    "0019": ("Candi Arjuna front view.jpg",
             "Candi Arjuna, kompleks percandian Dieng"),
    "0020": ("Pintu masuk Candi Dwarawati.jpg",
             "Candi Dwarawati, kompleks percandian Dieng"),
    "0021": ("Candi Gatotkaca.jpg",
             "Candi Gatotkaca, kompleks percandian Dieng"),
    "0046": ("Pintu Masuk Wisata Kawah Sikidang.jpg",
             "Gerbang wisata Kawah Sikidang di Desa Dieng Kulon"),
    "0049": ("Batik Gumelem Susukan.jpg",
             "Batik Gumelem, Desa Gumelem Wetan"),
    "0068": ("Gunung Pangonan, Dieng 29092016.jpg",
             "Gunung Pangonan dan savana Dieng"),
    "0078": ("Kawah Sikidang - Dieng.jpg", "Kawah Sikidang"),
    "0079": ("Kawah Sikidang Java149.jpg", "Kawah Sikidang"),
    "0100": ("Museum Dieng Kailasa.jpg", "Museum Kailasa, Dieng"),
    "0112": ("Serayu River, Central Java, Indonesia.jpg",
             "Sungai Serayu, jalur arung jeram"),
    "0117": ("Water Park Surya Yudha - panoramio.jpg",
             "Water park Surya Yudha"),
    "0118": ("Water Park Surya Yudha - panoramio.jpg",
             "Water park Surya Yudha"),
    "0129": ("Telaga Dringo in The Dieng Plateau.jpg",
             "Telaga Dringo di dataran tinggi Dieng"),
    "0132": ("Keramik klampok.jpg",
             "Sentra keramik Klampok"),
    "0033": ("Curug sikopel.jpg", "Curug Sikopel"),
    "0037": ("Curug sirawe.jpg", "Curug Sirawe, Dieng"),
}

# Berkas lokal yang sudah ada sebelumnya -- jangan ditimpa.
LOKAL = {
    "0043": ("gambar/wisata-0043.png", "Dokumentasi desa"),
    "0044": ("gambar/wisata-0044.png", "Dokumentasi desa"),
}


# --------------------------------------------------------------- bantu
def ambil(url, timeout=60, ulang=4):
    """Unduh biner dengan percobaan ulang. Kembalikan None kalau gagal."""
    for k in range(ulang):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout,
                                        context=CTX) as r:
                return r.read()
        except Exception:
            time.sleep(2.0 * (k + 1))
    return None


def api(p):
    p = dict(p)
    p["format"] = "json"
    url = COMMONS + "?" + urllib.parse.urlencode(p)
    for k in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60, context=CTX) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception:
            time.sleep(2.0 * (k + 1))
    return {}


def bersih(html, batas=180):
    """Buang tag HTML dari nilai extmetadata."""
    if not html:
        return ""
    keluar, dalam, tebal = [], False, 0
    for ch in html:
        if ch == "<":
            dalam = True
            tebal += 1
        elif ch == ">":
            dalam = False
        elif not dalam:
            keluar.append(ch)
        if tebal > 40000:
            break
    teks = " ".join("".join(keluar).split())
    return teks[:batas]


def potong_tengah(im, rasio):
    """Potong ke rasio tertentu dari tengah, lalu ubah ukuran."""
    w, h = im.size
    if float(w) / float(h) > rasio:
        w2 = int(round(h * rasio))
        kotak = ((w - w2) // 2, 0, (w - w2) // 2 + w2, h)
    else:
        h2 = int(round(w / rasio))
        kotak = (0, (h - h2) // 2, w, (h - h2) // 2 + h2)
    im = im.crop(kotak)
    return im.resize((LEBAR, TINGGI), Image.LANCZOS)


def simpan(im, path):
    if im.mode != "RGB":
        im = im.convert("RGB")
    im.save(path, "JPEG", quality=80, optimize=True, progressive=True)


# --------------------------------------------------------------- sumber 1
def dari_commons(judul):
    """Kembalikan (Image, dict metadata) atau (None, None)."""
    j = api({"action": "query", "titles": "File:" + judul,
             "prop": "imageinfo",
             "iiprop": "url|size|extmetadata|mime",
             "iiurlwidth": str(LEBAR * 2)})
    halaman = (j.get("query", {}) or {}).get("pages") or {}
    for p in halaman.values():
        ii = (p.get("imageinfo") or [None])[0]
        if not ii:
            return None, None
        url = ii.get("thumburl") or ii.get("url")
        md = ii.get("extmetadata") or {}
        data = urllib.parse.urlparse(url)
        data = ambil(url if not data.query else url)
        if not data:
            return None, None
        try:
            im = Image.open(io.BytesIO(data))
            im.load()
        except Exception:
            return None, None
        if im.width < 900:
            return None, None
        info = {
            "sumber": "Wikimedia Commons",
            "judul": judul,
            "kredit": bersih((md.get("Artist") or {}).get("value")),
            "lisensi": bersih((md.get("LicenseShortName") or {}).get("value"), 60),
            "tautan": "https://commons.wikimedia.org/wiki/File:" +
                      urllib.parse.quote(judul.replace(" ", "_")),
        }
        return potong_tengah(im, RASIO), info
    return None, None


# --------------------------------------------------------------- sumber 2
def ubin_xy(lat, lon, z):
    n = 2.0 ** z
    lr = math.radians(lat)
    x = (lon + 180.0) / 360.0 * n
    y = (1.0 - math.log(math.tan(lr) + 1.0 / math.cos(lr)) / math.pi) / 2.0 * n
    return x, y


def satu_ubin(x, y, z):
    path = os.path.join(DIR_UBIN, "z{0}_{1}_{2}.jpg".format(z, x, y))
    if os.path.exists(path) and os.path.getsize(path) > 2000:
        try:
            return Image.open(path).convert("RGB")
        except Exception:
            pass
    b = ambil(ESRI.format(z=z, y=y, x=x), timeout=45)
    if not b:
        return None
    try:
        io.open(path, "wb").write(b)
    except Exception:
        pass
    try:
        im = Image.open(io.BytesIO(b))
        im.load()
        return im.convert("RGB")
    except Exception:
        return None


def dari_satelit(lat, lon):
    """Mosaik 3x2 ubin Esri di sekitar koordinat, potong 8:5."""
    fx, fy = ubin_xy(lat, lon, ZOOM)
    x0 = int(math.floor(fx)) - (UBIN_X // 2)
    y0 = int(math.floor(fy)) - (UBIN_Y // 2)
    peta = Image.new("RGB", (256 * UBIN_X, 256 * UBIN_Y))
    terisi = 0
    for j in range(UBIN_Y):
        for i in range(UBIN_X):
            u = satu_ubin(x0 + i, y0 + j, ZOOM)
            if u is None:
                continue
            peta.paste(u, (256 * i, 256 * j))
            terisi += 1
    if terisi < 4:
        return None
    # potong 8:5 dari tengah mosaik lalu perbesar
    w, h = peta.size
    if float(w) / float(h) > RASIO:
        w2 = int(round(h * RASIO))
        kotak = ((w - w2) // 2, 0, (w - w2) // 2 + w2, h)
    else:
        h2 = int(round(w / RASIO))
        kotak = (0, (h - h2) // 2, w, (h - h2) // 2 + h2)
    return peta.crop(kotak).resize((LEBAR, TINGGI), Image.LANCZOS)


# --------------------------------------------------------------- utama
def utama():
    if not os.path.isdir(DIR_UBIN):
        os.makedirs(DIR_UBIN)
    if not os.path.isdir(DIR_GAMBAR):
        os.makedirs(DIR_GAMBAR)

    wisata = json.loads(io.open(BERKAS_WISATA, encoding="utf-8").read())
    hasil = {}
    if os.path.exists(BERKAS_FOTO):
        try:
            hasil = json.loads(io.open(BERKAS_FOTO, encoding="utf-8").read())
        except Exception:
            hasil = {}

    total = len(wisata)
    for n, it in enumerate(wisata, 1):
        wid = it["id"]
        kunci = wid.replace("wisata-", "")
        if wid in hasil:
            print("[{0}/{1}] {2} lewati".format(n, total, wid))
            continue

        # dua berkas lokal yang sudah ada -- jangan diganti potret satelit
        if kunci in LOKAL:
            berkas, kat = LOKAL[kunci]
            if os.path.exists(os.path.join(AKAR, berkas.replace("/", os.sep))):
                from PIL import Image as _I
                _im = _I.open(os.path.join(AKAR, berkas.replace("/", os.sep)))
                hasil[wid] = {
                    "berkas": berkas, "sumber": "Dokumentasi", "judul": "",
                    "kredit": "", "lisensi": "", "tautan": "",
                    "lebar": _im.width, "tinggi": _im.height,
                    "catatan": kat,
                }
                print("[{0}/{1}] {2} lokal".format(n, total, wid))
                io.open(BERKAS_FOTO, "w", encoding="utf-8").write(
                    json.dumps(hasil, ensure_ascii=False, indent=1,
                               sort_keys=True))
                continue

        nama = it.get("nama", wid)
        cap = "gambar/wisata-{0}.jpg".format(kunci[:4])
        path = os.path.join(AKAR, cap.replace("/", os.sep))
        entri = None

        if kunci in KURASI:
            judul = KURASI[kunci][0]
            im, info = dari_commons(judul)
            if im is not None:
                simpan(im, path)
                info.update({"berkas": cap, "lebar": LEBAR,
                             "tinggi": TINGGI, "catatan": KURASI[kunci][1]})
                entri = info
                print("[{0}/{1}] {2} commons  {3}".format(n, total, wid, judul))
            else:
                print("[{0}/{1}] {2} commons gagal -> satelit"
                      .format(n, total, wid))

        if entri is None:
            lat, lon = it.get("lat"), it.get("lon")
            if lat is None or lon is None:
                print("[{0}/{1}] {2} tanpa koordinat".format(n, total, wid))
                continue
            im = dari_satelit(float(lat), float(lon))
            if im is None:
                print("[{0}/{1}] {2} satelit gagal".format(n, total, wid))
                continue
            simpan(im, path)
            entri = {
                "berkas": cap,
                "sumber": "Esri World Imagery",
                "judul": nama,
                "kredit": "Esri, Maxar, Earthstar Geographics",
                "lisensi": "Citra satelit (atribusi Esri)",
                "tautan": "https://www.arcgis.com/home/item.html"
                          "?id=10df2279f9684e4a9f6a7f08febac2a9",
                "lebar": LEBAR, "tinggi": TINGGI,
                "catatan": "Potret satelit di titik koordinat destinasi",
            }
            print("[{0}/{1}] {2} satelit".format(n, total, wid))

        hasil[wid] = entri
        io.open(BERKAS_FOTO, "w", encoding="utf-8").write(
            json.dumps(hasil, ensure_ascii=False, indent=1, sort_keys=True))
        time.sleep(0.15)

    io.open(BERKAS_FOTO, "w", encoding="utf-8").write(
        json.dumps(hasil, ensure_ascii=False, indent=1, sort_keys=True))
    k = sum(1 for v in hasil.values() if v.get("sumber") == "Wikimedia Commons")
    s = sum(1 for v in hasil.values() if v.get("sumber") == "Esri World Imagery")
    print("---")
    print("total {0} entri | commons {1} | satelit {2} | lain {3}"
          .format(len(hasil), k, s, len(hasil) - k - s))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    utama()
