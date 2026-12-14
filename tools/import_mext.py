"""Extract edible portions from the pinned MEXT workbook supplied as argv[1]."""

import hashlib
import json
import re
import sys
from pathlib import Path

import openpyxl

SOURCE = "https://www.mext.go.jp/content/20260327-mxt_kagsei-mext-000029402_02.xlsx"
CHECKSUM = "0d5a77077dd6cd91cbc2e6e317b8b218a38728c409eed452f1c10635a0d3099c"
COLUMNS = "ENERC_KCAL PROT- FIB- NACL_EQ FAT- CHOCDF- VITC CA K THIA RIBF MG".split()


def amount(raw):
    value = str(raw).strip().removeprefix("(").removesuffix(")")
    if re.fullmatch(r"[0-9]+(?:\.[0-9]+)?", value):
        return round(float(value) * 1000)
    return None


def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != CHECKSUM:
        raise ValueError("Check workbook revision and columns")
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        rows = workbook["表全体"].iter_rows(min_row=12, values_only=True)
        header = next(rows)
        indexes = [header.index(code) for code in COLUMNS]
        return [
            {
                "code": r[1],
                "name": " ".join(r[3].split()),
                "values": [amount(r[i]) for i in indexes],
            }
            for r in rows
            if r[1]
        ]
    finally:
        workbook.close()


if __name__ == "__main__":
    items = extract(Path(sys.argv[1]))
    Path("web/foods.json").write_text(
        json.dumps(items, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
