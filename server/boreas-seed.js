import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyProp } from './prop-category.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const MAKERWORLD_PROFILE = 'https://makerworld.com.cn/zh/@user_69158104/upload'
const XHS_PROFILE = 'https://www.xiaohongshu.com/user/profile/61a97ea8000000001000fb41'
const BILIBILI_PROFILE = 'https://space.bilibili.com/14011155'
const DEMO_PASSWORD = 'Arkforge2026!'

export function replaceDemoWithBoreas(db, hashPassword) {
  const sourcePath = path.join(here, 'data', 'boreas-props-mapped.json')
  const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'))
  if (!Array.isArray(source.works) || source.works.length !== 110) throw new Error('Boreas import must contain exactly 110 verified works')
  const result = db.transaction(() => {
    db.prepare('DELETE FROM props').run()
    db.prepare('DELETE FROM wishes').run()
    db.prepare('DELETE FROM audit_logs').run()
    db.prepare('DELETE FROM verification_codes').run()
    db.prepare('UPDATE users SET creator_id=NULL').run()
    db.prepare(`DELETE FROM users WHERE email IN ('ops@arkforge.cn','atelier@arkforge.cn','nekomata@arkforge.cn','rhine@arkforge.cn')`).run()
    db.prepare('DELETE FROM creators').run()

    let admin = db.prepare(`SELECT * FROM users WHERE email='admin@arkforge.cn'`).get()
    if (!admin) {
      const inserted = db.prepare(`INSERT INTO users(email,password_hash,display_name,role,is_super) VALUES (?,?,?,?,1)`).run('admin@arkforge.cn', hashPassword(DEMO_PASSWORD), '总管理员', 'admin')
      admin = db.prepare('SELECT * FROM users WHERE id=?').get(inserted.lastInsertRowid)
    }
    let maker = db.prepare(`SELECT * FROM users WHERE email='maker@arkforge.cn'`).get()
    if (!maker) {
      const inserted = db.prepare(`INSERT INTO users(email,password_hash,display_name,role) VALUES (?,?,?,'creator')`).run('maker@arkforge.cn', hashPassword(DEMO_PASSWORD), 'Boreas天翼')
      maker = db.prepare('SELECT * FROM users WHERE id=?').get(inserted.lastInsertRowid)
    }
    db.prepare('UPDATE users SET display_name=?,creator_id=NULL WHERE id=?').run('Boreas天翼', maker.id)

    const creatorResult = db.prepare(`INSERT INTO creators(platform,platform_uid,user_id,name,bio,avatar,xhs_url,douyin_url,bilibili_url,makerworld_url,wechat_id,qq) VALUES ('makerworld','69158104',?,?,?,?,?,?,?,?,?,?)`).run(
      admin.id, 'Boreas天翼', source.creator.bio || '', '/creators/boreas-tianyi.webp',
      XHS_PROFILE, '', BILIBILI_PROFILE, MAKERWORLD_PROFILE, '', '',
    )
    const creatorId = Number(creatorResult.lastInsertRowid)
    db.prepare('UPDATE users SET creator_id=? WHERE id IN (?,?)').run(creatorId, admin.id, maker.id)

    const operatorInsert = db.prepare(`INSERT OR IGNORE INTO operators(id,name,name_en,rarity,profession,sub_profession,faction,position,avatar,prts_url,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    const skinInsert = db.prepare(`INSERT OR IGNORE INTO skins(id,operator_id,name,image,source_url,sort_order) VALUES (?,?,?,?,?,?)`)
    const propInsert = db.prepare(`INSERT INTO props(external_id,skin_id,creator_id,title,type,category,url,extraction_code,description,is_demo,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,0,?,?)`)
    const seenOperators = new Set()
    const seenSkins = new Set()
    source.works.forEach((work, index) => {
      const op = work.operator
      if (!seenOperators.has(op.id)) {
        operatorInsert.run(op.id, op.name, op.nameEn || '', op.rarity ?? 0, op.profession || '相关角色', op.subProfession || '', op.faction || '未收录', op.position || '', op.avatar || '', op.prtsUrl || work.url, op.sortOrder ?? index)
        seenOperators.add(op.id)
      }
      if (!seenSkins.has(work.skin.id)) {
        const order = db.prepare('SELECT COALESCE(MAX(sort_order),0)+1 AS next FROM skins WHERE operator_id=?').get(op.id).next
        skinInsert.run(work.skin.id, op.id, work.skin.name, work.skin.image || op.avatar || work.coverUrl, work.skin.sourceUrl || work.url, order)
        seenSkins.add(work.skin.id)
      }
      const description = `来源：Boreas天翼 MakerWorld 公开作品。许可证：${work.license || '以原页面为准'}。${work.matchType === 'title-unconfirmed' ? '形态按作品标题收录，待进一步核对。' : ''}`
      const timestamp = work.createTime || new Date().toISOString()
      propInsert.run(String(work.id), work.skin.id, creatorId, work.title, 'makerworld', classifyProp(work.title), work.url, '', description, timestamp, timestamp)
    })
    db.prepare('INSERT INTO audit_logs(user_id,action,entity,entity_id,detail) VALUES (?,?,?,?,?)').run(admin.id, '导入公开作品', 'creator', creatorId, `Boreas天翼：${source.works.length} 件 MakerWorld 作品`)
    return { creatorId, works: source.works.length, operators: seenOperators.size, skins: seenSkins.size }
  })()
  return result
}
