#!/usr/bin/env python3
"""Importe les 13 photos Fortnite fournies par Ma_JesTik et conserve le 14e visuel actuel."""
from __future__ import annotations

import io
import json
import zipfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "dist/assets/fortnite-infinite"
ARCHIVE = ASSETS / "photos-lieux.zip"
PHOTOS = ASSETS / "photos"
MANIFEST = ASSETS / "manifest.json"

EXPECTED = (
    (1, "Signal Summit", "Vallée enneigée", "poi-01.webp"),
    (2, "Ripe Retreat", "Spa somptueux", "poi-02.webp"),
    (3, "Slurp Station", "La bonbonne à bleuvage", "poi-03.webp"),
    (4, "Biters Bay", "Escale du squale", "poi-04.webp"),
    (5, "Weeping Waters", "Rivage du bleuvage", "poi-05.webp"),
    (6, "Peely's Point", "Tanière bananière", "poi-06.webp"),
    (7, "Ruins Reef", "Récif radieux", "poi-07.webp"),
    (8, "Wallside Watch", "Cité du mur", "poi-08.webp"),
    (9, "Rifted Relics", "Musée des réminiscences", "poi-09.webp"),
    (10, "Flaming Fields", "Ranch jalapeño", "poi-10.webp"),
    (11, "Hungry Heights", "Ville victorieuse", "poi-11.webp"),
    (12, "Burdies", "Burdies", "poi-12.webp"),
    (14, "Bluebell Bluffs", "Chalet aux bleuets", "poi-14.webp"),
)
MISSING = {
    "index": 13,
    "english": "Pitcher's Pit",
    "french": "Contrée esseulée",
    "file": None,
}


def main() -> None:
    if not ARCHIVE.is_file():
        raise SystemExit(
            "Archive photos-lieux.zip absente : ajouter le ZIP optimisé dans "
            "dist/assets/fortnite-infinite/ avant le déploiement."
        )

    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if manifest.get("map") != "Barrier Bay" or len(manifest.get("choices", [])) != 14:
        raise SystemExit("Manifeste Fortnite Infinite inattendu.")

    with zipfile.ZipFile(ARCHIVE) as archive:
        names = set(archive.namelist())
        required = {"README.txt", "mapping.json"} | {item[3] for item in EXPECTED}
        if names != required:
            raise SystemExit(
                "Contenu du ZIP incorrect. Manquants : "
                + ", ".join(sorted(required - names))
                + " ; inattendus : "
                + ", ".join(sorted(names - required))
            )

        mapping = json.loads(archive.read("mapping.json").decode("utf-8"))
        if (
            mapping.get("format") != "ma-jestik-fortnite-photo-import"
            or mapping.get("version") != 1
            or mapping.get("map") != "Barrier Bay"
        ):
            raise SystemExit("Format du manifeste photo inconnu.")

        expected_rows = [
            {"index": i, "english": en, "french": fr, "file": file}
            for i, en, fr, file in EXPECTED
        ]
        rows = [
            {key: item.get(key) for key in ("index", "english", "french", "file")}
            for item in mapping.get("images", [])
        ]
        missing_rows = [
            {key: item.get(key) for key in ("index", "english", "french", "file")}
            for item in mapping.get("missing", [])
        ]
        if rows != expected_rows or missing_rows != [MISSING]:
            raise SystemExit("Correspondance anglais/français du ZIP invalide.")

        for index, english, french, filename in EXPECTED:
            choice = manifest["choices"][index - 1]
            if choice.get("english") != english or choice.get("name") != french:
                raise SystemExit(
                    f"Le lieu {index} ne correspond pas au manifeste du site : {english}."
                )
            expected_path = f"assets/fortnite-infinite/photos/{filename}"
            if choice.get("image") != expected_path:
                raise SystemExit(f"Chemin d'image inattendu pour {english}.")

        missing_choice = manifest["choices"][12]
        if (
            missing_choice.get("english") != MISSING["english"]
            or missing_choice.get("name") != MISSING["french"]
            or missing_choice.get("image") != "assets/fortnite-infinite/poi-13.webp"
        ):
            raise SystemExit("Le visuel temporaire de Pitcher's Pit doit être conservé.")

        PHOTOS.mkdir(parents=True, exist_ok=True)
        for index, english, french, filename in EXPECTED:
            data = archive.read(filename)
            if not 20_000 <= len(data) <= 350_000:
                raise SystemExit(f"Taille anormale pour {filename} : {len(data)} octets.")
            with Image.open(io.BytesIO(data)) as opened:
                opened.load()
                image = ImageOps.exif_transpose(opened).convert("RGB")
                if image.size != (960, 540):
                    raise SystemExit(f"Dimensions incorrectes pour {filename} : {image.size}.")
                if opened.format != "WEBP":
                    raise SystemExit(f"{filename} n'est pas un WebP.")
            (PHOTOS / filename).write_bytes(data)
            print(f"Photo installée : {french} ({english}) -> photos/{filename}", flush=True)

        (PHOTOS / "mapping.json").write_text(
            json.dumps(mapping, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    ARCHIVE.unlink()
    if not all((PHOTOS / item[3]).is_file() for item in EXPECTED):
        raise SystemExit("Une ou plusieurs photos optimisées manquent après import.")
    if not (ASSETS / "poi-13.webp").is_file():
        raise SystemExit("Le visuel temporaire de Contrée esseulée a disparu.")
    print(
        "Import terminé : 13 photos réelles WebP installées ; "
        "Pitcher's Pit conserve temporairement son visuel précédent.",
        flush=True,
    )


if __name__ == "__main__":
    main()
