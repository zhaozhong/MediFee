# -*- coding: utf-8 -*-
"""Parse the cardiovascular pricing markdown table into structured JSON."""
import json
import re
from pathlib import Path

SRC = Path(r"D:\mine\医保费用计算器\正式文件-1219执行-心血管系统_430-485.md")
OUT = Path(r"D:\mine\医保费用计算器\app\data.js")

CATEGORY_RANGES = [
    (1, 18, "检查与监测"),
    (19, 32, "冠脉介入诊疗"),
    (33, 45, "瓣膜介入与消融"),
    (46, 55, "起搏器相关"),
    (56, 64, "体外循环与生命支持"),
    (65, 79, "心脏外科手术"),
    (80, 128, "先心病与大血管外科"),
]


def category_for(idx):
    for lo, hi, name in CATEGORY_RANGES:
        if lo <= idx <= hi:
            return name
    return "其他"


def clean(cell):
    return cell.strip().replace("<br>", "\n").replace("<br/>", "\n")


def to_number(s):
    s = s.strip()
    try:
        n = float(s)
        return int(n) if n.is_integer() else n
    except ValueError:
        return None


def item_type(code):
    if "JSX" in code:
        return "surcharge"
    if "KZX" in code:
        return "extension"
    return "main"


def parent_code(code, typ):
    if typ == "main":
        return None
    marker = "JSX" if typ == "surcharge" else "KZX"
    return code.split(marker)[0]


def parse_rows():
    lines = SRC.read_text(encoding="utf-8").splitlines()
    items = []
    for line in lines:
        if not line.strip().startswith("|"):
            continue
        cells = [clean(c) for c in line.strip().strip("|").split("|")]
        if len(cells) != 10:
            continue
        if cells[0] == "序" or (cells[0] and set(cells[0]) <= {"-", ":"}):
            continue
        code = cells[1]
        if not code or not re.match(r"^[A-Z]", code):
            continue
        items.append({
            "seq": to_number(cells[0]),
            "code": code,
            "name": cells[2],
            "service": cells[3],
            "composition": cells[4],
            "unit": cells[5],
            "price": to_number(cells[6]),
            "note": cells[7],
            "insurance": cells[8],
            "workInsurance": cells[9],
        })
    return items


def main():
    raw = parse_rows()
    items = []
    main_idx = 0
    code_to_cat = {}
    for r in raw:
        typ = item_type(r["code"])
        pcode = parent_code(r["code"], typ)
        if typ == "main":
            main_idx += 1
            cat = category_for(main_idx)
            code_to_cat[r["code"]] = cat
        else:
            cat = code_to_cat.get(pcode, "其他")
        r.update({
            "id": r["code"],
            "type": typ,
            "parent": pcode,
            "category": cat,
        })
        items.append(r)

    # remove HTML-ish artifacts in notes, keep newlines
    for r in items:
        r["note"] = r["note"].replace("<br>", "\n").strip()

    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(items, ensure_ascii=False, indent=2)
    OUT.write_text("window.PRICE_DATA = " + payload + ";\n", encoding="utf-8")

    mains = sum(1 for i in items if i["type"] == "main")
    sur = sum(1 for i in items if i["type"] == "surcharge")
    ext = sum(1 for i in items if i["type"] == "extension")
    cats = {}
    for i in items:
        if i["type"] == "main":
            cats[i["category"]] = cats.get(i["category"], 0) + 1
    print(f"total={len(items)} main={mains} surcharge={sur} extension={ext}")
    print("categories:", json.dumps(cats, ensure_ascii=False))
    print("missing price:", [i["code"] for i in items if i["price"] is None])
    print("output:", OUT)


if __name__ == "__main__":
    main()
