import Database from 'better-sqlite3'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { replaceDemoWithBoreas } from './boreas-seed.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(here, 'data')
fs.mkdirSync(dataDir, { recursive: true })
export const db = new Database(process.env.ARKFORGE_DB_PATH || path.join(dataDir, 'arkforge.db'))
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
  makerworld_url TEXT NOT NULL DEFAULT '',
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
  is_demo INTEGER NOT NULL DEFAULT 0,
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

if (!db.pragma('table_info(creators)').some(column => column.name === 'makerworld_url')) {
  db.exec("ALTER TABLE creators ADD COLUMN makerworld_url TEXT NOT NULL DEFAULT ''")
}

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

const insertCreator = db.prepare(`INSERT INTO creators(name,bio,avatar,xhs_url,douyin_url,bilibili_url,makerworld_url,wechat_id,qq) VALUES (?,?,?,?,?,?,?,?,?)`)
const insertUser = db.prepare(`INSERT INTO users(email,phone,password_hash,display_name,role,is_super,creator_id) VALUES (?,?,?,?,?,?,?)`)
const linkUser = db.prepare('UPDATE creators SET user_id=? WHERE id=?')

export function createAccountWithCreator({ email = null, phone = null, password, displayName, role = 'creator', isSuper = 0, creatorName, bio = '', socials = {} }) {
  const tx = db.transaction(() => {
    const result = insertCreator.run(
      creatorName || displayName, bio, creatorAvatar(creatorName || displayName, socials.color),
      socials.xhs || '', socials.douyin || '', socials.bilibili || '', socials.makerworld || '', socials.wechat || '', socials.qq || '',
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
    replaceDemoWithBoreas(db, hashPassword)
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
