import Database from 'better-sqlite3'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(here, 'data')
fs.mkdirSync(dataDir, { recursive: true })
export const db = new Database(path.join(dataDir, 'arkforge.db'))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin','creator')),
  is_super INTEGER NOT NULL DEFAULT 0,
  creator_id INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS creators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE,
  name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  xhs_url TEXT NOT NULL DEFAULT '',
  douyin_url TEXT NOT NULL DEFAULT '',
  bilibili_url TEXT NOT NULL DEFAULT '',
  wechat_qr TEXT NOT NULL DEFAULT '',
  wechat_id TEXT NOT NULL DEFAULT '',
  qq TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS operators (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  rarity INTEGER NOT NULL,
  profession TEXT NOT NULL,
  sub_profession TEXT NOT NULL DEFAULT '',
  faction TEXT NOT NULL,
  position TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  prts_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS skins (
  id TEXT PRIMARY KEY,
  operator_id TEXT NOT NULL,
  name TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(operator_id) REFERENCES operators(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS props (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  skin_id TEXT NOT NULL,
  creator_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('makerworld','baidu')),
  url TEXT NOT NULL,
  extraction_code TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(skin_id) REFERENCES skins(id) ON DELETE CASCADE,
  FOREIGN KEY(creator_id) REFERENCES creators(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS wishes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  skin_id TEXT NOT NULL,
  visitor_key TEXT NOT NULL,
  user_id INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(skin_id, visitor_key),
  FOREIGN KEY(skin_id) REFERENCES skins(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS verification_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  identifier TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL,
  active_role TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_skins_operator ON skins(operator_id);
CREATE INDEX IF NOT EXISTS idx_props_skin ON props(skin_id);
CREATE INDEX IF NOT EXISTS idx_wishes_skin ON wishes(skin_id);
`)

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const actual = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

export const hashToken = (value) => crypto.createHash('sha256').update(value).digest('hex')

function creatorAvatar(name, color = '#f5d547') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="#20221f"/><path d="M0 188L188 0h52v52L52 240H0z" fill="${color}" opacity=".18"/><path d="M28 28h84v8H36v76h-8zM212 212h-84v-8h76v-76h8z" fill="${color}"/><text x="120" y="137" text-anchor="middle" font-family="Arial,PingFang SC,sans-serif" font-size="64" font-weight="700" fill="${color}">${name.slice(0, 2)}</text><text x="120" y="170" text-anchor="middle" font-family="monospace" font-size="12" letter-spacing="3" fill="#e8e9e3">MAKER</text></svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

const insertCreator = db.prepare(`INSERT INTO creators(name,bio,avatar,xhs_url,douyin_url,bilibili_url,wechat_id,qq) VALUES (?,?,?,?,?,?,?,?)`)
const insertUser = db.prepare(`INSERT INTO users(email,phone,password_hash,display_name,role,is_super,creator_id) VALUES (?,?,?,?,?,?,?)`)
const linkCreator = db.prepare('UPDATE users SET creator_id=? WHERE id=?')
const linkUser = db.prepare('UPDATE creators SET user_id=? WHERE id=?')

export function createAccountWithCreator({ email = null, phone = null, password, displayName, role = 'creator', isSuper = 0, creatorName, bio = '', socials = {} }) {
  const tx = db.transaction(() => {
    const result = insertCreator.run(
      creatorName || displayName,
      bio,
      creatorAvatar(creatorName || displayName, socials.color),
      socials.xhs || '', socials.douyin || '', socials.bilibili || '', socials.wechat || '', socials.qq || '',
    )
    const creatorId = Number(result.lastInsertRowid)
    const user = insertUser.run(email, phone, hashPassword(password), displayName, role, isSuper, creatorId)
    linkUser.run(Number(user.lastInsertRowid), creatorId)
    return { userId: Number(user.lastInsertRowid), creatorId }
  })
  return tx()
}

function seed() {
  if (db.prepare('SELECT COUNT(*) AS count FROM operators').get().count > 0) return
  const sourcePath = path.join(dataDir, 'prts-operators.json')
  if (!fs.existsSync(sourcePath)) throw new Error('PRTS seed data is missing. Run scripts/fetch_prts.py first.')
  const operators = JSON.parse(fs.readFileSync(sourcePath, 'utf8'))
  const tx = db.transaction(() => {
    const opInsert = db.prepare(`INSERT INTO operators(id,name,name_en,rarity,profession,sub_profession,faction,position,avatar,prts_url,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    const skinInsert = db.prepare(`INSERT INTO skins(id,operator_id,name,image,source_url,sort_order) VALUES (?,?,?,?,?,?)`)
    operators.forEach((op, index) => {
      opInsert.run(op.id, op.name, op.nameEn, op.rarity, op.profession, op.subProfession, op.faction, op.position, op.avatar, op.prtsUrl, index)
      op.skins.forEach((skin, skinIndex) => skinInsert.run(skin.id, op.id, skin.name, skin.image, skin.source, skinIndex))
    })

    const demoPassword = 'Arkforge2026!'
    createAccountWithCreator({ email: 'admin@arkforge.cn', password: demoPassword, displayName: '总管理员', role: 'admin', isSuper: 1, creatorName: 'ARKforge 主理人', bio: '维护开源秩序，也偶尔制作道具。这里是可以切换创作者身份的总管理账号。', socials: { bilibili: 'https://www.bilibili.com/', xhs: 'https://www.xiaohongshu.com/', wechat: 'arkforge_admin', qq: '10001', color: '#f5d547' } })
    createAccountWithCreator({ email: 'ops@arkforge.cn', password: demoPassword, displayName: '档案管理员', role: 'admin', creatorName: '档案室', bio: '子管理员演示账号，与总管理员拥有相同的内容管理权限。', socials: { bilibili: 'https://www.bilibili.com/', wechat: 'arkforge_ops', qq: '10002', color: '#d8ff66' } })
    const makerAccounts = [
      ['maker@arkforge.cn', '铸形实验室', '专注可动结构与分色打印，把复杂装备拆成每个人都能完成的零件。', '#f5d547'],
      ['atelier@arkforge.cn', '白铁工房', '开源铠甲、法杖与大型武器。所有演示项目均用于展示平台工作流。', '#d8ff66'],
      ['nekomata@arkforge.cn', '猫又制造', '偏爱明日方舟小物件、头饰和可穿戴配件，持续记录制作过程。', '#ffb86b'],
      ['rhine@arkforge.cn', '莱茵造物所', '以莱茵生命风格为灵感的道具设计小组，探索模块化装配。', '#7de2d1'],
    ]
    makerAccounts.forEach(([email, name, bio, color], index) => createAccountWithCreator({
      email, password: demoPassword, displayName: name, creatorName: name, bio,
      socials: { xhs: 'https://www.xiaohongshu.com/', douyin: 'https://www.douyin.com/', bilibili: 'https://www.bilibili.com/', wechat: `maker_demo_${index + 1}`, qq: `8200100${index}`, color },
    }))

    const creators = db.prepare('SELECT id FROM creators ORDER BY id').all().map(row => row.id)
    const propInsert = db.prepare(`INSERT INTO props(skin_id,creator_id,title,type,url,extraction_code,description,is_demo) VALUES (?,?,?,?,?,?,?,1)`)
    const plan = {
      '阿米娅': 2, '能天使': 3, '德克萨斯': 2, '凯尔希': 2,
      'W': 1, '斯卡蒂': 2, '陈': 1, '银灰': 4,
      '塞雷娅': 1, '棘刺': 2, '史尔特尔': 4, '拉普兰德': 2,
      '泥岩': 3, '澄闪': 1, '缪尔赛思': 2, '逻各斯': 2,
      '维什戴尔': 1, '重岳': 1, '塑心': 3, '流明': 1,
      '玛恩纳': 2, '令': 3, '年': 1, '夕': 2,
    }
    const titleMap = {
      '阿米娅': ['影霄·佩剑组件', '戒指与臂甲套装'],
      '能天使': ['守护者铳械·打印版', '光环悬挂组件', '都市邮差肩包'],
      '凯尔希': ['Mon3tr 脊柱单元', '医疗终端外壳'],
      '银灰': ['丹增·机械鹰', '手杖剑分件', '肩甲连接件', '披风扣组'],
      '史尔特尔': ['莱万汀·大剑', '角饰与发箍', '腰甲模块', '腕甲分色件'],
    }
    Object.entries(plan).forEach(([operatorName, count]) => {
      const op = db.prepare('SELECT id,name FROM operators WHERE name=?').get(operatorName)
      if (!op) return
      const operatorId = op.id
      const skins = db.prepare('SELECT id,name FROM skins WHERE operator_id=? ORDER BY sort_order').all(operatorId)
      if (!op || !skins.length) return
      const active = skins.slice(0, Math.min(count, skins.length))
      active.forEach((skin, index) => {
        const custom = titleMap[operatorName]?.[index]
        const title = custom || `${op.name} · ${skin.name} 可穿戴组件`
        const type = (index + creators.length) % 3 === 0 ? 'baidu' : 'makerworld'
        propInsert.run(
          skin.id, creators[(index + operatorId.length) % creators.length], title, type,
          type === 'makerworld' ? `https://makerworld.com/zh/search?keyword=${encodeURIComponent('Arknights ' + op.name)}` : 'https://pan.baidu.com/',
          type === 'baidu' ? 'ARKF' : '',
          '原型演示项目：用于展示链接、创作者署名和下载流程，正式内容需经社区审核后替换。',
        )
        if (index === 0 && operatorId.length % 2 === 0) {
          propInsert.run(
            skin.id, creators[(index + 2) % creators.length], `${op.name} · 配饰补全包`, 'baidu', 'https://pan.baidu.com/', 'OPEN',
            '原型演示项目：同一形态支持多位创作者发布不同开源方案。',
          )
        }
      })
    })

    const wishInsert = db.prepare('INSERT INTO wishes(skin_id,visitor_key) VALUES (?,?)')
    const emptySkins = db.prepare(`SELECT s.id,s.operator_id,o.name AS operator_name FROM skins s JOIN operators o ON o.id=s.operator_id WHERE NOT EXISTS(SELECT 1 FROM props p WHERE p.skin_id=s.id)`).all()
    emptySkins.forEach((skin, index) => {
      const featured = plan[skin.operator_name] !== undefined
      const count = featured ? 12 + (index * 17) % 89 : (index * 7) % 5
      for (let i = 0; i < count; i += 1) wishInsert.run(skin.id, `seed-${skin.id}-${i}`)
    })
  })
  tx()
}

seed()

export function publicUser(user, activeRole = user?.role) {
  if (!user) return null
  return {
    id: user.id, email: user.email, phone: user.phone, displayName: user.display_name,
    role: user.role, isSuper: Boolean(user.is_super), creatorId: user.creator_id, activeRole,
  }
}
