from __future__ import annotations

import json
import re
import time
from collections import Counter
from pathlib import Path
from urllib.parse import unquote

import requests

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'server' / 'data'
IMPORT = DATA / 'creator-imports'
operators = json.loads((DATA / 'prts-operators.json').read_text())
gallery = json.loads((DATA / 'prts-skins-gallery.json').read_text())
session = requests.Session()
session.headers['User-Agent'] = 'ARKforge/0.1 (public creator index import)'


def norm(value: str) -> str:
    return re.sub(r'[\s·•・_\-—–—\/\\+＋（）()\[\]【】]', '', value or '').lower()


def skin_base(value: str) -> str:
    return re.sub(r'\s+[A-Z]{1,4}\d{2,}.*$', '', value).strip()


aliases = {
    '阿尔图罗': '塑心', '隐德莱希': '隐德来希', '德米特里': '贝洛内',
    '红山阿米娅': '阿米娅', '林雨霞': '林', 'logos': '逻各斯',
}
operator_names = sorted(
    [(op['name'], op['name']) for op in operators] + list(aliases.items()),
    key=lambda pair: len(norm(pair[0])), reverse=True,
)
op_by_name = {op['name']: op for op in operators}


def compatible(operator_name: str, gallery_name: str) -> bool:
    if operator_name == gallery_name:
        return True
    if operator_name == '阿米娅' and gallery_name.startswith('阿米娅'):
        return True
    if operator_name == '克洛丝' and gallery_name == '寒芒克洛丝':
        return True
    if operator_name == '初雪' and gallery_name == '圣聆初雪':
        return True
    if operator_name == '苇草' and gallery_name == '焰影苇草':
        return True
    return False


def find_operator(title: str, tags: list[str]) -> str | None:
    text = norm(title + ' ' + ' '.join(tags))
    for key, actual in operator_names:
        if norm(key) and norm(key) in text:
            return actual
    return None


def existing_skin(operator: dict, suffix: str) -> dict | None:
    skin_id = f"{operator['id']}-{suffix}"
    return next((skin for skin in operator['skins'] if skin['id'] == skin_id), None)


def gallery_image(operator: dict, entry: dict) -> dict:
    suffix = entry['suffix']
    existing = existing_skin(operator, suffix)
    if existing:
        return existing
    title = f"文件:立绘_{entry['operatorName']}_{suffix}.png"
    image = entry['halfImage']
    source_url = 'https://prts.wiki/w/' + title
    try:
        response = session.get('https://prts.wiki/api.php', params={
            'action': 'query', 'format': 'json', 'prop': 'imageinfo',
            'iiprop': 'url', 'iiurlwidth': '1000', 'titles': title,
        }, timeout=30)
        response.raise_for_status()
        pages = response.json().get('query', {}).get('pages', {}).values()
        info = next(iter(pages)).get('imageinfo', [{}])[0]
        if info:
            image = info.get('thumburl') or info.get('url') or image
            source_url = info.get('descriptionurl') or source_url
            local = ROOT / 'public' / 'skins' / f"{operator['id']}-{suffix}.png"
            local.parent.mkdir(parents=True, exist_ok=True)
            if not local.exists():
                asset = session.get(image, timeout=40)
                asset.raise_for_status()
                local.write_bytes(asset.content)
            image = f"/skins/{operator['id']}-{suffix}.png"
        time.sleep(0.06)
    except Exception as exc:
        print('Using gallery half-body fallback', entry['operatorName'], suffix, exc)
    return {'id': f"{operator['id']}-{suffix}", 'name': entry['skinName'], 'image': image, 'sourceUrl': source_url}


def map_skin(item: dict, operator_name: str) -> tuple[dict, dict, str]:
    title = norm(item['title'])
    operator = op_by_name[operator_name]
    if '精二' in title or '精英化' in title:
        return operator, existing_skin(operator, '2'), 'elite-2'
    if '原皮' in title or '精一' in title:
        return operator, existing_skin(operator, '1'), 'original-explicit'
    exact = []
    for entry in gallery:
        base = skin_base(entry['skinName'])
        if len(norm(base)) >= 2 and norm(base) in title and compatible(operator_name, entry['operatorName']):
            exact.append(entry)
    if exact:
        entry = sorted(exact, key=lambda row: len(norm(skin_base(row['skinName']))), reverse=True)[0]
        actual_operator = op_by_name[entry['operatorName']]
        return actual_operator, gallery_image(actual_operator, entry), 'exact-skin'
    if '夏卉' in title:
        candidates = [entry for entry in gallery if '夏卉' in entry['skinName'] and compatible(operator_name, entry['operatorName'])]
        if candidates:
            entry = candidates[0]
            actual_operator = op_by_name[entry['operatorName']]
            return actual_operator, gallery_image(actual_operator, entry), 'summer-skin'
    if '音律' in title:
        candidates = [entry for entry in gallery if '音律联觉' in unquote(entry['seriesHref']) and compatible(operator_name, entry['operatorName'])]
        if candidates:
            entry = candidates[0]
            actual_operator = op_by_name[entry['operatorName']]
            return actual_operator, gallery_image(actual_operator, entry), 'music-skin'
    if '国家图书馆' in title and operator_name == '黍':
        entry = next(entry for entry in gallery if entry['operatorName'] == '黍' and entry['skinName'] == '源远流长')
        return operator, gallery_image(operator, entry), 'collaboration-skin'
    custom = {
        '新皮': ('new-skin', '新皮（标题未注明名称）'),
        '方解石': ('calcite', '方解石（标题形态，待核对）'),
        '时尚芭莎': ('bazaar', '时尚芭莎（标题形态，待核对）'),
        '红山': ('hongshan', '红山（标题形态，待核对）'),
    }
    for keyword, (suffix, name) in custom.items():
        if keyword in title:
            return operator, {'id': f"{operator['id']}-title-{suffix}", 'name': name, 'image': item['coverUrl'], 'sourceUrl': item['url']}, 'title-unconfirmed'
    return operator, existing_skin(operator, '1'), 'original-default'


related = {
    3428207: ('related-protocol', '卫戍协议', '游戏道具'),
    3421522: ('related-protocol', '卫戍协议', '游戏道具'),
    3421429: ('related-protocol', '卫戍协议', '游戏道具'),
    3415197: ('related-protocol', '卫戍协议', '游戏道具'),
    3394589: ('related-protocol', '卫戍协议', '游戏道具'),
    3375529: ('related-protocol', '卫戍协议', '游戏道具'),
    3035479: ('related-touch', 'Touch', '精英干员'),
    1028965: ('related-theresis', '特雷西斯', '相关角色'),
    3195480: ('related-alina', '阿丽娜', '相关角色'),
    2470756: ('related-originium-slug', '高能源石虫', '相关生物'),
    478685: ('related-dragon-bubble', '龙泡泡', '游戏道具'),
    1283335: ('related-civilization', '文明的存续', '游戏道具'),
    2831610: ('related-protocol', '卫戍协议', '游戏道具'),
    2827265: ('related-tianshiyi', '天师仪', '游戏道具'),
    1060588: ('related-tianshiyi', '天师仪', '游戏道具'),
    1831948: ('related-yi', '易', '相关角色'),
    1433004: ('related-orundum', '合成玉', '游戏道具'),
    1098102: ('related-orundum', '合成玉', '游戏道具'),
    1429866: ('related-contingency', '危机合约', '游戏道具'),
    1060618: ('related-hypergryph', '海猫', '游戏道具'),
    1060605: ('related-rhodes-island', '罗德岛', '游戏道具'),
}
excluded = {2939382}
profiles = []
works = []
for source_path in sorted(IMPORT.glob('*.json')):
    if source_path.name == 'mapped.json':
        continue
    source = json.loads(source_path.read_text())
    profile = source['profile']
    handle = profile['handle']
    profile_url = f'https://makerworld.com.cn/zh/@{handle}'
    avatar_url = profile['avatar']
    avatar_local = avatar_url
    try:
        response = session.get(avatar_url, headers={'Referer': profile_url}, timeout=30)
        response.raise_for_status()
        extension = '.webp' if 'webp' in response.headers.get('content-type', '') else '.jpg'
        avatar_path = ROOT / 'public' / 'creators' / f'{source_path.stem}{extension}'
        avatar_path.write_bytes(response.content)
        avatar_local = f'/creators/{source_path.stem}{extension}'
    except Exception as exc:
        print('Avatar download failed, using source URL', profile['name'], exc)
    profile_dto = {
        'key': source_path.stem, 'uid': profile['uid'], 'name': profile['name'],
        'bio': profile.get('bio', ''), 'avatar': avatar_local,
        'profileUrl': profile_url,
    }
    profiles.append(profile_dto)
    for item in source['hits']:
        if item['id'] in excluded or '终末地' in item['title']:
            continue
        if '精二' in norm(item['title']) or '精英化' in norm(item['title']):
            continue
        if item['id'] in related:
            op_id, op_name, profession = related[item['id']]
            operator = {
                'id': op_id, 'name': op_name, 'nameEn': f'{op_name} · Related Archive',
                'rarity': 0, 'profession': profession, 'subProfession': '相关档案',
                'faction': '明日方舟', 'position': '', 'avatar': item['coverUrl'],
                'prtsUrl': item['url'], 'sortOrder': 9000 + item['id'] % 1000,
            }
            skin = {'id': f'{op_id}-archive', 'name': '道具图鉴', 'image': item['coverUrl'], 'sourceUrl': item['url']}
            match_type = 'related-archive'
        else:
            combined = item['title'] + ' ' + ' '.join(item['tags'])
            if '明日方舟' not in combined:
                continue
            operator_name = find_operator(item['title'], item['tags'])
            if not operator_name:
                print('UNMATCHED', item['id'], item['title'], item['tags'])
                continue
            operator, skin, match_type = map_skin(item, operator_name)
        works.append({
            'creatorKey': source_path.stem, 'id': item['id'], 'title': item['title'].strip(),
            'url': item['url'], 'tags': item['tags'], 'license': item['license'],
            'coverUrl': item['coverUrl'], 'createTime': item['createTime'], 'matchType': match_type,
            'operator': operator,
            'skin': {'id': skin['id'], 'name': skin['name'], 'image': skin['image'], 'sourceUrl': skin.get('sourceUrl') or skin.get('source') or item['url']},
        })

output = {'creators': profiles, 'works': works}
(IMPORT / 'mapped.json').write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding='utf-8')
print('match types', Counter(item['matchType'] for item in works))
print('creators', len(profiles), 'works', len(works), 'operators', len(set(item['operator']['id'] for item in works)), 'skins', len(set(item['skin']['id'] for item in works)))
for item in works:
    if item['matchType'] in ('related-archive', 'title-unconfirmed'):
        print(item['matchType'], item['id'], item['operator']['name'], item['title'])
