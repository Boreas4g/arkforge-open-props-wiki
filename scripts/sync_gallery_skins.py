from __future__ import annotations

import html
import json
import re
import time
from pathlib import Path
from urllib.parse import unquote

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'server' / 'data'
session = requests.Session()
session.headers['User-Agent'] = 'ARKforge/0.1 (PRTS full original-and-skin catalogue sync)'


def api_images(titles: list[str], width: int = 1000) -> dict[str, dict]:
    result = {}
    for start in range(0, len(titles), 40):
        chunk = titles[start:start + 40]
        response = session.get('https://prts.wiki/api.php', params={
            'action': 'query', 'format': 'json', 'prop': 'imageinfo',
            'iiprop': 'url', 'iiurlwidth': str(width), 'titles': '|'.join(chunk),
        }, timeout=60)
        response.raise_for_status()
        for page in response.json().get('query', {}).get('pages', {}).values():
            info = page.get('imageinfo', [{}])[0]
            if info:
                result[page['title'].replace(' ', '_')] = {
                    'image': info.get('thumburl') or info.get('url'),
                    'sourceUrl': info.get('descriptionurl'),
                }
        time.sleep(0.08)
    return result


def read_gallery() -> list[dict]:
    response = session.get('https://prts.wiki/w/%E6%97%B6%E8%A3%85%E5%9B%9E%E5%BB%8A', timeout=60)
    response.raise_for_status()
    soup = BeautifulSoup(response.text, 'html.parser')
    output = []
    for node in soup.select('.skinwrapper'):
        name = node.select_one('.charnameEn')
        image = node.select_one('.charimg img')
        link = node.find('a')
        if not name or not image:
            continue
        source = html.unescape(image.get('src', ''))
        filename = unquote(source.split('/')[-1]).split('?')[0]
        match = re.match(r'半身像_(.+)_(skin\d+)\.png', filename)
        if not match:
            continue
        output.append({
            'skinName': name.get_text(strip=True),
            'operatorName': match.group(1),
            'suffix': match.group(2),
            'halfImage': source.split('?')[0],
            'seriesHref': link.get('href', '') if link else '',
        })
    return output


def main() -> None:
    gallery = read_gallery()
    operators = json.loads((DATA / 'prts-operators.json').read_text())
    operator_by_name = {operator['name']: operator for operator in operators}
    titles = [f"文件:立绘_{skin['operatorName']}_{skin['suffix']}.png" for skin in gallery]
    images = api_images(titles)
    for skin in gallery:
        title = f"文件:立绘_{skin['operatorName']}_{skin['suffix']}.png"
        info = images.get(title, {})
        skin['image'] = info.get('image') or skin['halfImage']
        skin['sourceUrl'] = info.get('sourceUrl') or ('https://prts.wiki/w/' + title)
    (DATA / 'prts-skins-gallery.json').write_text(json.dumps(gallery, ensure_ascii=False, indent=2), encoding='utf-8')

    added = 0
    for skin in gallery:
        operator = operator_by_name.get(skin['operatorName'])
        if not operator:
            raise RuntimeError(f"Unknown operator in gallery: {skin['operatorName']}")
        skin_id = f"{operator['id']}-{skin['suffix']}"
        if any(existing['id'] == skin_id for existing in operator['skins']):
            continue
        operator['skins'].append({
            'id': skin_id, 'name': skin['skinName'], 'image': skin['image'], 'source': skin['sourceUrl'],
        })
        added += 1

    # Amiya (Medic) has an original half-body image but no original full-body file on PRTS.
    amiya = operator_by_name['阿米娅(医疗)']
    if not any(skin['name'] == '原皮' for skin in amiya['skins']):
        original = api_images(['文件:半身像_阿米娅(医疗)_1.png'], 900)['文件:半身像_阿米娅(医疗)_1.png']
        amiya['skins'].insert(0, {
            'id': f"{amiya['id']}-1", 'name': '原皮',
            'image': original['image'], 'source': original['sourceUrl'],
        })
        print('Added original artwork for 阿米娅(医疗)')
    for operator in operators:
        operator['skins'] = [skin for skin in operator['skins'] if skin['name'] != '精英化Ⅱ']
    (DATA / 'prts-operators.json').write_text(json.dumps(operators, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'gallerySkins': len(gallery), 'newGallerySkins': added, 'operators': len(operators), 'sourceSkins': sum(len(op['skins']) for op in operators)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
