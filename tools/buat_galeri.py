#!/usr/bin/env python3
"""Bangun data/galeri.json + gambar/galeri/*.webp dari folder foto per tempat.

Sumber : foto/foto-tempat-wisata-banjarnegara/<Nama Tempat>/fotoN.png
Keluaran:
  data/galeri.json  -> { "wisata-0001": ["galeri/wisata-0001-1.webp", ...] }
  gambar/galeri/*.webp

Jalur gambar ditulis relatif terhadap folder gambar/ dan sudah membawa
awalan "galeri/", supaya ui.js cukup PW.jalur('gambar/' + jalur).
"""
import json
import os
import re
import sys
import time

from PIL import Image

VERSI = time.strftime('%Y%m%d%H%M')

AKAR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUMBER = '/home/clasnet/Documents/Foto wisata baru/foto-tempat-wisata-banjarnegara'
TUJUAN = os.path.join(AKAR, 'gambar', 'galeri')

LEBAR_MAKS = 1280
MUTU = 82

# Folder yang namanya beda dengan medan "nama" di wisata.json.
# Nilainya daftar id; satu folder bisa dipakai beberapa wisata.
ALIAS = {
    'Kawah Sikidang(2)': ['wisata-0078', 'wisata-0079'],
    # folder terpotong di sumber
    'Bukit Rumpit Bike': ['wisata-0010'],
    # salah ketik di sumber: Rojo- vs Rogojembangan
    'Gunung Rojojembangan': ['wisata-0070'],
}


def norm(s):
    s = s.lower()
    s = re.sub(r'\(.*?\)', '', s)     # buang kurungan
    s = re.sub(r'\s*[-–—].*$', '', s)  # buang akhiran setelah tanda pisah
    s = re.sub(r'\s+', ' ', s)
    return s.strip()


def main():
    wisata = json.load(open(os.path.join(AKAR, 'data', 'wisata.json')))
    per_nama = {}
    for w in wisata:
        per_nama.setdefault(norm(w['nama']), []).append(w['id'])

    folders = sorted(d for d in os.listdir(SUMBER)
                     if os.path.isdir(os.path.join(SUMBER, d)))
    os.makedirs(TUJUAN, exist_ok=True)

    galeri = {}
    hilang, dipakai = [], set()

    for folder in folders:
        ids = ALIAS.get(folder)
        if not ids:
            id_dari_nama = per_nama.get(norm(folder))
            if id_dari_nama:
                ids = id_dari_nama
            else:
                # nama folder yang memuat nama wisata (mis. "Curug X Petir")
                calon = [i for n, lst in per_nama.items()
                         if n in norm(folder) or norm(folder) in n
                         for i in lst]
                ids = calon[:1] if len(calon) == 1 else None
        if not ids:
            hilang.append(folder)
            continue

        berkas = sorted(
            (f for f in os.listdir(os.path.join(SUMBER, folder))
             if re.search(r'\.(png|jpe?g|webp)$', f, re.I)),
            key=lambda f: int(re.sub(r'\D', '', f) or 0))
        if not berkas:
            continue

        for wid in ids:
            keluaran = []
            for i, f in enumerate(berkas, 1):
                nama = f'{wid}-{i}.webp'
                jalur = os.path.join(TUJUAN, nama)
                if not os.path.exists(jalur):
                    im = Image.open(os.path.join(SUMBER, folder, f))
                    im = im.convert('RGB')
                    if im.width > LEBAR_MAKS:
                        h = round(im.height * LEBAR_MAKS / im.width)
                        im = im.resize((LEBAR_MAKS, h), Image.LANCZOS)
                    im.save(jalur, 'WEBP', quality=MUTU, method=4)
                keluaran.append('galeri/' + nama)
            galeri.setdefault(wid, []).extend(keluaran)
            dipakai.add(folder)

    # buang duplikat bila sebuah id tercapai dari dua folder
    for k, v in galeri.items():
        lihat, unik = set(), []
        for p in v:
            if p not in lihat:
                lihat.add(p)
                unik.append(p)
        galeri[k] = unik

    with open(os.path.join(AKAR, 'data', 'galeri.json'), 'w') as fh:
        # _meta.versi dipakai ui.js sebagai cache-buster (?v=) supaya
        # peramban tidak menyajikan foto lama setelah regenerasi.
        json.dump({'_meta': {'versi': VERSI}, **galeri}, fh,
                  separators=(',', ':'), sort_keys=True)

    total = sum(len(v) for v in galeri.values())
    print(f'tempat dengan galeri : {len(galeri)}')
    print(f'total gambar         : {total}')
    print(f'folder dipakai       : {len(dipakai)}/{len(folders)}')
    if hilang:
        print('\nfolder TIDAK terpetakan (dilewati):')
        for f in hilang:
            print('  -', f)
    jumlah = [len(v) for v in galeri.values()]
    if jumlah:
        print(f'\ngambar per tempat     : min {min(jumlah)}, rata {sum(jumlah)/len(jumlah):.1f}, maks {max(jumlah)}')


if __name__ == '__main__':
    main()
