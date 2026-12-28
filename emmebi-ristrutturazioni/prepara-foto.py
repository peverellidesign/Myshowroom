#!/usr/bin/env python3
"""Aggiunge una foto al sito: python3 prepara-foto.py originale.jpg nome-della-foto
Crea le versioni leggere (webp + jpg), toglie posizione e altri dati nascosti, annota le misure in foto.json."""
import json, os, sys
from PIL import Image, ImageOps
QUI = os.path.dirname(os.path.abspath(__file__)); IMG = QUI + '/sito/img/'; REG = QUI + '/sorgenti/foto.json'
def salva(im, nome):
    im = im.convert('RGB'); larghezze = [l for l in (640, 1200, 1920) if l < im.width * .9] + [min(im.width, 1920)]
    for l in larghezze: im.resize((l, round(im.height * l / im.width)), Image.LANCZOS).save(f'{IMG}{nome}-{l}.webp', quality=80, method=6)
    g = im.copy(); g.thumbnail((1200, 1200)); g.save(f'{IMG}{nome}.jpg', quality=80, progressive=True, optimize=True)
    reg = json.load(open(REG)) if os.path.exists(REG) else {}
    reg[nome] = {'w': im.width, 'h': im.height, 'l': larghezze}; json.dump(reg, open(REG, 'w'), indent=1, sort_keys=True)
if __name__ == '__main__': salva(ImageOps.exif_transpose(Image.open(sys.argv[1])), sys.argv[2])
