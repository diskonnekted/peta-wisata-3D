"""Rapikan penulisan nama destinasi di data/wisata.json.

Cakupan sengaja SEMPIT: kapitalisasi, ditambah dua pembersihan yang diminta
pemilik data. Tidak ada singkatan yang dikembangkan, tidak ada kolom lain
yang disentuh.

Aturan yang dipakai:
  1. Huruf pertama setiap kata kapital, sisanya kecil.
  2. Kata sambung / kata depan tetap huruf kecil bila berada di tengah
     nama: di, ke, dari, dan, atau, yang, untuk, pada, dengan, serta, via,
     and, the, of.
  3. Singkatan resmi tetap kapital (PUKAS, TRMS, BC) -- yang dilarang adalah
     nama yang SELURUHNYA kapital, bukan singkatan di dalam nama.
  4. Gelar singkat (M.Pd) dan angka Romawi tetap kapital.
  5. Tanda baca, tanda kutip, dan tanda pisah dibiarkan apa adanya, kecuali
     tanda baca di ujung nama dan serpihan aksara Jawa yang dibuang lewat
     buang_sisa().

Pengecualian tunggal: "Tempuran ll" -> "Tempuran II", karena kalau dibiarkan
aturan 1 justru menghasilkan "Tempuran Ll" yang jelas salah.
"""
import io, json, os, re, sys

sys.stdout.reconfigure(encoding="utf-8")
AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BERKAS = os.path.join(AKAR, "data", "wisata.json")
FOTO = os.path.join(AKAR, "data", "foto.json")

KECIL = {"di", "ke", "dari", "dan", "atau", "yang", "untuk", "pada",
         "dengan", "serta", "via", "and", "the", "of"}
SINGKATAN = {"pukas", "trms", "bc"}
PERSIS = {"d'qiano": "D'Qiano"}
ROMAN = re.compile(r"^[IVXLCDM]+$")
GELAR = "\x01"


def kapital(inti):
    kecil = inti.lower()
    if kecil in PERSIS:
        return PERSIS[kecil]
    if kecil in SINGKATAN:
        return inti.upper()
    if inti.isupper() and ROMAN.match(inti) and len(inti) <= 4:
        return inti.upper()
    return "-".join((p[:1].upper() + p[1:].lower()) if p else p
                    for p in kecil.split("-"))


PECAH = re.compile(r'^([(\["\u201c\u2018]*)(.*?)([)\]"\u201d\u2019,.;:]*)$')


def potong(kata):
    m = PECAH.match(kata)
    return m.group(1), m.group(2), m.group(3)


AKSARA_JAWA = re.compile(r"[\ua980-\ua9df\ua9e0-\ua9ff]+")


def buang_sisa(nama):
    """Buang sisa yang jelas bukan bagian nama, terpisah dari soal kapital.

    Hanya dua hal, sesuai keputusan pemilik data:
    - tanda baca di ujung nama: "Curug Silanjar," -> "Curug Silanjar";
    - serpihan aksara Jawa yang terbawa dari KML pada nama candi.
    """
    n = AKSARA_JAWA.sub(" ", nama)
    n = re.sub(r"[,;:]+\s*$", "", n)
    return re.sub(r"\s{2,}", " ", n).strip()


def rapikan(nama):
    n = re.sub(r"\s+", " ", str(nama or "")).strip()
    n = buang_sisa(n)
    n = re.sub(r"\bll$", "II", n)                  # "Tempuran ll" -> "Tempuran II"
    n = re.sub(r"\bM\.Pd\b", GELAR, n, flags=re.I)
    hasil = []
    for i, kata in enumerate([k for k in n.split(" ") if k]):
        awalan, inti, akhiran = potong(kata)
        if inti == GELAR:
            hasil.append(awalan + "M.Pd" + akhiran)
            continue
        if inti == "-":
            hasil.append(inti)
            continue
        if inti.lower() in KECIL:
            inti = (inti[:1].upper() + inti[1:].lower()) if i == 0 else inti.lower()
        else:
            inti = kapital(inti)
        hasil.append(awalan + inti + akhiran)
    return " ".join(hasil)


def akhir_baris(berkas):
    """Deteksi gaya akhir baris berkas, supaya tidak memicu diff satu berkas penuh."""
    with io.open(berkas, "rb") as fh:
        mentah = fh.read()
    return "\r\n" if b"\r\n" in mentah else "\n"


def rapikan_foto():
    """Judul foto juga nama destinasi, jadi ikut dirapikan.

    Hanya judul yang SELURUHNYA kapital yang disentuh, supaya diff sekecil
    mungkin. Format berkas (indent=1, gaya akhir baris, tanpa newline di
    akhir) dipertahankan.
    """
    nl = akhir_baris(FOTO)
    with io.open(FOTO, encoding="utf-8") as fh:
        foto = json.load(fh)
    berubah = 0
    for k, v in foto.items():
        j = v.get("judul")
        if isinstance(j, str) and j.isupper() and any(c.isalpha() for c in j):
            baru = rapikan(j)
            if baru != j:
                print("foto %s\n  - %s\n  + %s" % (k, j, baru))
                v["judul"] = baru
                berubah += 1
    print("%d judul foto berubah." % berubah)
    if berubah:
        with io.open(FOTO, "w", encoding="utf-8", newline="") as fh:
            fh.write(json.dumps(foto, ensure_ascii=False, indent=1).replace("\n", nl))
        print("ditulis:", FOTO)


def utama():
    with io.open(BERKAS, encoding="utf-8") as fh:
        wisata = json.load(fh)
    berubah = []
    for it in wisata:
        lama = it.get("nama", "")
        baru = rapikan(lama)
        if baru != lama:
            berubah.append((it["id"], lama, baru))
            it["nama"] = baru
    for i, lama, baru in berubah:
        print("%s\n  - %s\n  + %s" % (i, lama, baru))
    print("\n%d nama berubah dari %d." % (len(berubah), len(wisata)))
    for it in wisata:
        if rapikan(it["nama"]) != it["nama"]:
            print("TIDAK IDEMPOTEN:", it["id"], it["nama"], "->", rapikan(it["nama"]))
            return 1
    print("idempoten: ya")
    with io.open(BERKAS, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(wisata, fh, ensure_ascii=False, separators=(",", ":"))
    print("ditulis:", BERKAS)
    rapikan_foto()
    return 0


if __name__ == "__main__":
    sys.exit(utama())
