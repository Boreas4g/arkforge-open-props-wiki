from __future__ import annotations

import concurrent.futures
import hashlib
import json
import re
import time
from pathlib import Path
from urllib.parse import quote

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "server" / "data"
AVATARS = ROOT / "public" / "operators"
SKINS = ROOT / "public" / "skins"
for folder in (DATA, AVATARS, SKINS):
    folder.mkdir(parents=True, exist_ok=True)

session = requests.Session()
session.headers["User-Agent"] = "ARKforgePrototype/0.1 (local interface prototype; PRTS attribution included)"

FEATURED = [
    "阿米娅", "能天使", "德克萨斯", "凯尔希", "W", "斯卡蒂", "陈", "银灰",
    "塞雷娅", "棘刺", "史尔特尔", "拉普兰德", "泥岩", "澄闪", "缪尔赛思", "逻各斯",
    "维什戴尔", "重岳", "塑心", "流明", "玛恩纳", "令", "年", "夕",
]
SKIN_NAMES = {
    "能天使": ["原皮", "精英化Ⅱ", "野地秘行", "城市骑手"],
    "德克萨斯": ["原皮", "精英化Ⅱ", "寒冬信使", "意志"],
    "W": ["原皮", "精英化Ⅱ", "恍惚"],
    "凯尔希": ["原皮", "精英化Ⅱ", "残余"],
    "斯卡蒂": ["原皮", "精英化Ⅱ", "驭浪 WR04"],
    "陈": ["原皮", "精英化Ⅱ", "岁红霞"],
    "银灰": ["原皮", "精英化Ⅱ", "约克的寒风", "探寻者 SKm01"],
    "塞雷娅": ["原皮", "精英化Ⅱ", "铁律"],
    "棘刺": ["原皮", "精英化Ⅱ", "惬意"],
    "史尔特尔": ["原皮", "精英化Ⅱ", "自由//失效", "缤纷奇境 CW03"],
    "拉普兰德": ["原皮", "精英化Ⅱ", "典雅噩兆"],
    "泥岩": ["原皮", "精英化Ⅱ", "静谧午夜 DN06", "黑曜石"],
    "澄闪": ["原皮", "精英化Ⅱ", "喜夜侍者"],
    "缪尔赛思": ["原皮", "精英化Ⅱ", "新枝"],
    "逻各斯": ["原皮", "精英化Ⅱ", "辉煌的静谧"],
    "重岳": ["原皮", "精英化Ⅱ", "何处栖"],
    "塑心": ["原皮", "精英化Ⅱ", "无我唯识"],
    "流明": ["原皮", "精英化Ⅱ", "灿海浮梦"],
    "玛恩纳": ["原皮", "精英化Ⅱ", "远路"],
    "令": ["原皮", "精英化Ⅱ", "濯缨"],
    "年": ["原皮", "精英化Ⅱ", "乐逍遥"],
    "夕": ["原皮", "精英化Ⅱ", "染尘烟"],
}


def safe_id(name: str, char_id: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", char_id).strip("-").lower()
    return slug or hashlib.sha1(name.encode()).hexdigest()[:12]


def api_query(titles: list[str], width: int) -> dict[str, dict]:
    result: dict[str, dict] = {}
    for start in range(0, len(titles), 40):
        chunk = titles[start:start + 40]
        params = {
            "action": "query", "format": "json", "prop": "imageinfo",
            "iiprop": "url", "iiurlwidth": str(width), "titles": "|".join(chunk),
        }
        response = session.get("https://prts.wiki/api.php", params=params, timeout=60)
        response.raise_for_status()
        payload = response.json()
        for page in payload.get("query", {}).get("pages", {}).values():
            info = page.get("imageinfo", [{}])[0]
            if info:
                result[page["title"].replace(" ", "_")] = {
                    "url": info.get("thumburl") or info.get("url"),
                    "source": info.get("descriptionurl"),
                }
        time.sleep(0.08)
    return result


def download(url: str, destination: Path) -> None:
    if destination.exists() and destination.stat().st_size > 500:
        return
    response = session.get(url, timeout=60)
    response.raise_for_status()
    destination.write_bytes(response.content)


def main() -> None:
    page = session.get("https://prts.wiki/w/%E5%B9%B2%E5%91%98%E4%B8%80%E8%A7%88", timeout=60)
    page.raise_for_status()
    soup = BeautifulSoup(page.text, "html.parser")
    rows = []
    seen = set()
    for node in soup.select("div[data-zh][data-char-id]"):
        name = node.get("data-zh", "").strip()
        char_id = node.get("data-char-id", "").strip()
        if not name or not char_id or (name, char_id) in seen:
            continue
        seen.add((name, char_id))
        rows.append({
            "id": safe_id(name, char_id),
            "name": name,
            "nameEn": node.get("data-en", ""),
            "rarity": int(node.get("data-rarity", "0")) + 1,
            "profession": node.get("data-profession", "未录入"),
            "subProfession": node.get("data-subprofession", ""),
            "faction": (node.get("data-logo") or node.get("data-nation") or "未录入").split("-")[0],
            "position": node.get("data-position", ""),
            "charId": char_id,
            "prtsUrl": "https://prts.wiki/w/" + quote(name),
        })
    rows.sort(key=lambda row: (row["charId"], row["name"]))
    print(f"Parsed {len(rows)} operators")

    avatar_titles = [f"文件:头像_{row['name']}.png" for row in rows]
    avatars = api_query(avatar_titles, 240)
    jobs = []
    for row in rows:
        key = f"文件:头像_{row['name']}.png"
        info = avatars.get(key)
        if info:
            row["avatar"] = f"/operators/{row['id']}.png"
            row["avatarSource"] = info["source"]
            jobs.append((info["url"], AVATARS / f"{row['id']}.png"))
        else:
            row["avatar"] = ""
            print("Missing avatar", row["name"])

    featured_rows = [row for row in rows if row["name"] in FEATURED]
    standing_titles = []
    for row in featured_rows:
        standing_titles.append(f"文件:立绘_{row['name']}_1.png")
        standing_titles.append(f"文件:立绘_{row['name']}_2.png")
        for index in range(1, 4):
            standing_titles.append(f"文件:立绘_{row['name']}_skin{index}.png")
    standings = api_query(standing_titles, 1000)
    for row in featured_rows:
        skins = []
        variants = [("1", "原皮"), ("2", "精英化Ⅱ")]
        extra_names = SKIN_NAMES.get(row["name"], [])[2:]
        variants.extend((f"skin{i + 1}", name) for i, name in enumerate(extra_names))
        for suffix, skin_name in variants:
            key = f"文件:立绘_{row['name']}_{suffix}.png"
            info = standings.get(key)
            if not info:
                continue
            skin_id = f"{row['id']}-{suffix}"
            skins.append({
                "id": skin_id, "name": skin_name,
                "image": f"/skins/{skin_id}.png", "source": info["source"],
            })
            jobs.append((info["url"], SKINS / f"{skin_id}.png"))
        row["skins"] = skins

    # Non-featured operators still receive original and Elite 2 artwork URLs from PRTS.
    other_rows = [row for row in rows if row["name"] not in FEATURED]
    other_titles = []
    for row in other_rows:
        other_titles.extend([f"文件:立绘_{row['name']}_1.png", f"文件:立绘_{row['name']}_2.png"])
    other_standings = api_query(other_titles, 900)
    for row in other_rows:
        skins = []
        for suffix, skin_name in (("1", "原皮"), ("2", "精英化Ⅱ")):
            key = f"文件:立绘_{row['name']}_{suffix}.png"
            info = other_standings.get(key)
            if info:
                skins.append({"id": f"{row['id']}-{suffix}", "name": skin_name, "image": info["url"], "source": info["source"]})
        row["skins"] = skins

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        futures = [pool.submit(download, url, path) for url, path in jobs]
        for index, future in enumerate(concurrent.futures.as_completed(futures), 1):
            try:
                future.result()
            except Exception as exc:
                print("Download failed", exc)
            if index % 50 == 0:
                print(f"Downloaded {index}/{len(jobs)} images")

    (DATA / "prts-operators.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(rows)} operators and {len(jobs)} images")


if __name__ == "__main__":
    main()
