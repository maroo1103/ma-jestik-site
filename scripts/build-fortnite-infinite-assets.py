#!/usr/bin/env python3
"""Instantané de Barrier Bay pour Ma_JesTik, sans publication Discord ni D1.

Les 14 lieux nommés viennent des versions FR/EN de Fortnite-API (jeu Epic).
Les cartes et les 14 aperçus sont des découpes de la vraie minimap,
pas des images générées. Exécution manuelle par GitHub Actions.
"""
from __future__ import annotations

import io
import json
import re
from pathlib import Path
from urllib.parse import urlparse
import requests
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist/assets/fortnite-infinite"
API = "https://fortnite-api.com/v1/map"
# L'ordre est choisi pour une lecture nord -> sud de la nouvelle saison.
EXPECTED = (
    "Signal Summit", "Ripe Retreat", "Slurp Station", "Biters Bay",
    "Weeping Waters", "Peely's Point", "Ruins Reef", "Wallside Watch",
    "Rifted Relics", "Flaming Fields", "Hungry Heights", "Burdies",
    "Pitcher's Pit", "Bluebell Bluffs",
)
HEADERS = {"User-Agent": "Ma-JesTik-Community-Map/1.0"}
MAX_DOWNLOAD = 18 * 1024 * 1024


def get_map(language: str) -> dict:
    response = requests.get(API, params={"language": language},
                            headers=HEADERS, timeout=(15, 45))
    response.raise_for_status()
    payload = response.json()
    if payload.get("status") != 200 or not isinstance(payload.get("data"), dict):
        raise ValueError(f"Fortnite-API n'a pas retourné une carte {language} valide.")
    data = payload["data"]
    if not isinstance(data.get("pois"), list) or not isinstance(data.get("images"), dict):
        raise ValueError("Format des données de carte inattendu.")
    return data


def download_image(url: str) -> Image.Image:
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.hostname != "fortnite-api.com" or not parsed.path.startswith("/images/map"):
        raise ValueError("Image de carte en dehors de Fortnite-API.")
    with requests.get(url, headers=HEADERS, timeout=(15, 50), stream=True) as response:
        response.raise_for_status()
        blob = bytearray()
        for part in response.iter_content(1024 * 512):
            blob.extend(part)
            if len(blob) > MAX_DOWNLOAD:
                raise ValueError("Image source > 18 Mo.")
    with Image.open(io.BytesIO(blob)) as opened:
        opened.load()
        image = ImageOps.exif_transpose(opened).convert("RGB")
    if image.width != image.height or not 1024 <= image.width <= 4096:
        raise ValueError(f"Dimensions de carte anormales : {image.size}.")
    return image


def font(size: int, bold=True):
    path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(path, size)


def thumbnail(source: Image.Image, poi: dict) -> Image.Image:
    # Carte Epic au centre de son référentiel mondial ; les recadrages sont
    # volontairement larges pour montrer l'environnement autour du lieu.
    width, height = source.size
    x = float(poi["location"]["x"])
    y = float(poi["location"]["y"])
    assert abs(x) < 140_000 and abs(y) < 140_000
    cx = round(width * (0.5 + x / 270_000))
    cy = round(height * (0.5 + y / 270_000))
    cw = round(width * 0.34)
    ch = round(height * 0.25)
    left = min(max(cx - cw // 2, 0), width - cw)
    top = min(max(cy - ch // 2, 0), height - ch)
    image = source.crop((left, top, left + cw, top + ch)).resize((760, 560), Image.Resampling.LANCZOS)
    # Le nom officiel apparaît lisiblement dans les listes et les résultats.
    band_top = 484
    mask = Image.new("RGBA", (760, 560), (0, 0, 0, 0))
    draw = ImageDraw.Draw(mask)
    draw.rectangle((0, band_top, 760, 560), fill=(7, 16, 29, 232))
    draw.rectangle((0, band_top, 760, band_top + 4), fill=(209, 174, 108, 255))
    draw.text((24, 492), "FORTNITE INFINITE · BARRIER BAY", font=font(18), fill=(209, 174, 108, 255))
    draw.text((24, 517), poi["name"], font=font(29), fill=(255, 255, 255, 255))
    return Image.alpha_composite(image.convert("RGBA"), mask).convert("RGB")


def main():
    en = get_map("en")
    fr = get_map("fr")
    named_en = {
        str(poi["id"]): poi for poi in en["pois"]
        if isinstance(poi.get("id"), str) and poi["id"].startswith("Athena.Location.POI.Generic.")
    }
    named_fr = {
        str(poi["id"]): poi for poi in fr["pois"]
        if isinstance(poi.get("id"), str) and poi["id"].startswith("Athena.Location.POI.Generic.")
    }
    if len(named_en) != 14 or set(named_fr) != set(named_en):
        raise ValueError(f"Attendu 14 lieux FR/EN, obtenu {len(named_fr)} / {len(named_en)}.")
    by_english = {item["name"]: item["id"] for item in named_en.values()}
    if set(by_english) != set(EXPECTED):
        raise ValueError(f"Carte différente de Barrier Bay, attente annulée : {sorted(by_english)}")
    choices = []
    for index, name in enumerate(EXPECTED, start=1):
        stable_id = by_english[name]
        french = named_fr[stable_id]
        if not french.get("name") or not french.get("location"):
            raise ValueError(f"Nom français ou coordonnées manquants pour {name}.")
        choices.append({
            "id": "inf" + str(index).zfill(2),
            "apiId": stable_id, "name": french["name"],
            "english": name, "location": french["location"],
            "image": "assets/fortnite-infinite/poi-" + str(index).zfill(2) + ".webp",
        })
    # Rejeter les 14 noms identiques ou les traductions manquantes.
    if len({c["name"] for c in choices}) != 14:
        raise ValueError("Noms de lieux français ambigus ou dupliqués.")

    print("Noms FR vérifiés :", flush=True)
    for c in choices:
        print(f'  {c["id"]}: {c["name"]} ({c["english"]})', flush=True)

    source = download_image(en["images"]["blank"])
    named = download_image(fr["images"]["pois"])
    if named.size != source.size:
        raise ValueError("Carte avec noms et carte sans noms ont des tailles différentes.")

    OUT.mkdir(parents=True, exist_ok=True)
    named.save(OUT / "map-full.webp", "WEBP", quality=92, method=6)
    source.resize((700, 700), Image.Resampling.LANCZOS).save(
        OUT / "map-preview.webp", "WEBP", quality=89, method=6)
    for index, choice in enumerate(choices, start=1):
        image = thumbnail(source, choice)
        image.save(OUT / f"poi-{index:02d}.webp", "WEBP", quality=91, method=6)

    manifest = {
        "format": "ma-jestik-fortnite-infinite-assets", "version": 1,
        "season": "Fortnite Infinite · Saison 1", "map": "Barrier Bay",
        "source": "https://fortnite-api.com/v1/map?language=fr",
        "sourceImage": fr["images"]["pois"],
        "note": "14 lieux tirés des données de Fortnite-API, illustrations = recadrages de la carte Epic, sans génération IA.",
        "choices": choices,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    outputs = [OUT / "map-full.webp", OUT / "map-preview.webp"] + list(OUT.glob("poi-*.webp"))
    if len(outputs) != 16 or any(p.stat().st_size < 5000 or p.stat().st_size > 3_000_000 for p in outputs):
        raise ValueError("Assets incomplets ou images d'une taille anormale.")
    print("16 visuels Barrier Bay + manifeste générés et validés, sans publication.", flush=True)


if __name__ == "__main__":
    main()
