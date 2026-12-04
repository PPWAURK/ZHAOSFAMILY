#!/usr/bin/env python3
"""Dump the office inventory workbook (.xlsx) to JSON for the import script.

Standard library only. Run isolated, writing outside the repository:

    python3 -I scripts/extract-inventory-workbook.py <workbook.xlsx> <out.json>

Only the sheets the importers read are kept (achat, Base, the twelve month
sheets). Month sheets are split: "sheets" holds rows 1-21 (stock withdrawals)
and "marketing" holds the header row plus rows from 22 down (store marketing
fees).
"""

import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
}
MONTH_SHEETS = [
    "janvier", "fevrier", "mars", "avril", "mai", "june",
    "juillet", "aout", "septembre", "octobre", "novembre", "decembre",
]
KEPT_SHEETS = {"achat", "Base", *MONTH_SHEETS}
MONTH_LAST_ROW = 21
HEADER_ROW = 2
CELL_REF = re.compile(r"^([A-Z]+)(\d+)$")


def shared_strings(archive):
    try:
        root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
    except KeyError:
        return []
    return [
        "".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t"))
        for si in root.findall("m:si", NS)
    ]


def sheet_paths(archive):
    workbook = ET.fromstring(archive.read("xl/workbook.xml"))
    rels = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    target_by_id = {
        rel.get("Id"): rel.get("Target") for rel in rels.findall("rel:Relationship", NS)
    }
    paths = {}
    for sheet in workbook.findall("m:sheets/m:sheet", NS):
        rel_id = sheet.get(f"{{{NS['r']}}}id")
        target = target_by_id[rel_id].lstrip("/")
        paths[sheet.get("name")] = target if target.startswith("xl/") else f"xl/{target}"
    return paths


def cell_value(cell, strings):
    kind = cell.get("t")
    value = cell.find("m:v", NS)
    if kind == "inlineStr":
        return "".join(t.text or "" for t in cell.iter(f"{{{NS['m']}}}t"))
    if value is None or value.text is None:
        return None
    if kind == "s":
        return strings[int(value.text)]
    if kind in ("str", "e"):
        return value.text
    if kind == "b":
        return value.text == "1"
    number = float(value.text)
    return int(number) if number.is_integer() else number


def read_sheet(archive, path, strings):
    root = ET.fromstring(archive.read(path))
    cells = {}
    for cell in root.iter(f"{{{NS['m']}}}c"):
        ref = cell.get("r")
        match = CELL_REF.match(ref or "")
        if not match:
            continue
        formula = cell.find("m:f", NS)
        value = cell_value(cell, strings)
        if value is None and formula is None:
            continue
        entry = {"v": value}
        if formula is not None and formula.text:
            entry["f"] = formula.text
        cells[ref] = entry
    return cells


def row_of(ref):
    return int(CELL_REF.match(ref).group(2))


def split_month(cells):
    stock = {k: v for k, v in cells.items() if row_of(k) <= MONTH_LAST_ROW}
    marketing = {
        k: v
        for k, v in cells.items()
        if row_of(k) == HEADER_ROW or row_of(k) > MONTH_LAST_ROW
    }
    return stock, marketing


def main(argv):
    if len(argv) != 3:
        sys.exit("usage: extract-inventory-workbook.py <workbook.xlsx> <out.json>")
    with zipfile.ZipFile(argv[1]) as archive:
        strings = shared_strings(archive)
        sheets = {}
        marketing = {}
        for name, path in sheet_paths(archive).items():
            if name not in KEPT_SHEETS:
                continue
            cells = read_sheet(archive, path, strings)
            if name in MONTH_SHEETS:
                cells, marketing[name] = split_month(cells)
            sheets[name] = cells
    missing = KEPT_SHEETS - sheets.keys()
    if missing:
        sys.exit(f"missing sheets: {sorted(missing)}")
    with open(argv[2], "w", encoding="utf-8") as out:
        json.dump(
            {"sheets": sheets, "marketing": marketing},
            out,
            ensure_ascii=False,
            indent=1,
        )
    print(f"wrote {len(sheets)} sheets to {argv[2]}")


if __name__ == "__main__":
    main(sys.argv)
