import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyProp } from './prop-category.js'

const here = path.dirname(fileURLToPath(import.meta.url))

export function importPublicCreators(db) {
  const source = JSON.parse(fs.readFileSync(path.join(here, 'data', 'creator-imports', 'mapped.json'), 'utf8'))
  const result = db.transaction(() => {
    const creatorInsert = db.prepare(`INSERT INTO creators(platform,platform_uid,name,bio,avatar,makerworld_url) VALUES ('makerworld',?,?,?,?,?)
      ON CONFLICT(platform_uid) DO UPDATE SET name=excluded.name,bio=excluded.bio,avatar=excluded.avatar,makerworld_url=excluded.makerworld_url`)
    const operatorInsert = db.prepare(`INSERT OR IGNORE INTO operators(id,name,name_en,rarity,profession,sub_profession,faction,position,avatar,prts_url,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    const skinInsert = db.prepare(`INSERT OR IGNORE INTO skins(id,operator_id,name,image,source_url,sort_order) VALUES (?,?,?,?,?,?)`)
    const propInsert = db.prepare(`INSERT INTO props(external_id,skin_id,creator_id,title,type,category,url,extraction_code,description,is_demo,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,0,?,?)
      ON CONFLICT(external_id) DO UPDATE SET skin_id=excluded.skin_id,creator_id=excluded.creator_id,title=excluded.title,type=excluded.type,category=excluded.category,url=excluded.url,description=excluded.description,is_demo=0,updated_at=CURRENT_TIMESTAMP`)
    const creatorIds = new Map()
    source.creators.forEach(profile => {
      creatorInsert.run(String(profile.uid), profile.name, profile.bio || '', profile.avatar || '', profile.profileUrl)
      const creator = db.prepare('SELECT id FROM creators WHERE platform_uid=?').get(String(profile.uid))
      creatorIds.set(profile.key, creator.id)
    })
    const seenOperators = new Set()
    const seenSkins = new Set()
    source.works.forEach((work, index) => {
      const op = work.operator
      if (!seenOperators.has(op.id)) {
        operatorInsert.run(op.id, op.name, op.nameEn || '', op.rarity ?? 0, op.profession || '相关角色', op.subProfession || '', op.faction || '明日方舟', op.position || '', op.avatar || work.coverUrl, op.prtsUrl || work.url, op.sortOrder ?? index)
        seenOperators.add(op.id)
      }
      if (!seenSkins.has(work.skin.id)) {
        const order = db.prepare('SELECT COALESCE(MAX(sort_order),0)+1 AS next FROM skins WHERE operator_id=?').get(op.id).next
        skinInsert.run(work.skin.id, op.id, work.skin.name, work.skin.image || op.avatar || work.coverUrl, work.skin.sourceUrl || work.url, order)
        seenSkins.add(work.skin.id)
      }
      const creatorId = creatorIds.get(work.creatorKey)
      const creatorName = source.creators.find(profile => profile.key === work.creatorKey)?.name || 'MakerWorld 创作者'
      const description = `来源：${creatorName} MakerWorld 公开作品。许可证：${work.license || '以原页面为准'}。${work.matchType === 'related-archive' ? '作为相关角色／道具档案收录。' : ''}`
      const timestamp = work.createTime || new Date().toISOString()
      propInsert.run(String(work.id), work.skin.id, creatorId, work.title, 'makerworld', classifyProp(work.title), work.url, '', description, timestamp, timestamp)
    })
    return { creators: creatorIds.size, works: source.works.length, operators: seenOperators.size, skins: seenSkins.size }
  })()
  return result
}

export function applyAccountCredentials(db, accounts, hashPassword) {
  const result = db.transaction(() => {
    if (accounts.some(account => account.isSuper)) db.prepare('UPDATE users SET is_super=0').run()
    const applied = []
    for (const account of accounts) {
      const creator = account.creatorUid ? db.prepare('SELECT id FROM creators WHERE platform_uid=?').get(String(account.creatorUid)) : null
      const creatorId = creator?.id || null
      let user = account.existingEmail ? db.prepare('SELECT * FROM users WHERE email=?').get(account.existingEmail) : null
      if (!user) user = db.prepare('SELECT * FROM users WHERE username=? COLLATE NOCASE').get(account.username)
      if (user) {
        db.prepare('UPDATE users SET username=?,password_hash=?,display_name=?,role=?,is_super=?,creator_id=? WHERE id=?').run(
          account.username, hashPassword(account.password), account.displayName, account.role, account.isSuper ? 1 : 0, creatorId, user.id,
        )
      } else {
        const inserted = db.prepare('INSERT INTO users(username,password_hash,display_name,role,is_super,creator_id) VALUES (?,?,?,?,?,?)').run(
          account.username, hashPassword(account.password), account.displayName, account.role, account.isSuper ? 1 : 0, creatorId,
        )
        user = { id: Number(inserted.lastInsertRowid) }
      }
      if (creatorId) db.prepare('UPDATE creators SET user_id=? WHERE id=?').run(user.id, creatorId)
      applied.push({ id: user.id, username: account.username, creatorId })
    }
    return applied
  })()
  return result
}
