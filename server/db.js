import Database from 'better-sqlite3'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { replaceDemoWithBoreas } from './boreas-seed.js'
import { importPublicCreators } from './creator-import.js'
import { backfillPropCategories } from './prop-category.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(here, 'data')
fs.mkdirSync(dataDir, { recursive: true })
export const db = new Database(process.env.ARKFORGE_DB_PATH || path.join(dataDir, 'arkforge.db'))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE,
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
  platform TEXT NOT NULL DEFAULT 'makerworld',
  platform_uid TEXT UNIQUE,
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
  external_id TEXT UNIQUE,
  skin_id TEXT NOT NULL,
  creator_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('makerworld','baidu')),
  category TEXT NOT NULL DEFAULT 'accessory' CHECK(category IN ('weapon','accessory')),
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
CREATE TABLE IF NOT EXISTS wish_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  skin_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('claim','commission')),
  contact TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  visitor_key TEXT NOT NULL DEFAULT '',
  user_id INTEGER,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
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
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  visitor_key TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  operator_id TEXT NOT NULL DEFAULT '',
  ticket_id INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at INTEGER,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS return_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prop_id INTEGER NOT NULL,
  user_id INTEGER,
  visitor_key TEXT NOT NULL,
  image TEXT NOT NULL,
  mime TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  reviewer_id INTEGER,
  review_note TEXT NOT NULL DEFAULT '',
  FOREIGN KEY(prop_id) REFERENCES props(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY(reviewer_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS photo_likes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  photo_id INTEGER NOT NULL,
  user_id INTEGER,
  visitor_key TEXT NOT NULL,
  owner_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(photo_id, owner_key),
  FOREIGN KEY(photo_id) REFERENCES return_photos(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS photo_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  photo_id INTEGER NOT NULL,
  user_id INTEGER,
  visitor_key TEXT NOT NULL,
  owner_key TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(photo_id) REFERENCES return_photos(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prop_id INTEGER NOT NULL,
  creator_id INTEGER NOT NULL,
  user_id INTEGER,
  visitor_key TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','replied','closed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(prop_id) REFERENCES props(id) ON DELETE CASCADE,
  FOREIGN KEY(creator_id) REFERENCES creators(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS ticket_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL,
  author_user_id INTEGER NOT NULL,
  author_role TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
  FOREIGN KEY(author_user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_skins_operator ON skins(operator_id);
CREATE INDEX IF NOT EXISTS idx_props_skin ON props(skin_id);
CREATE INDEX IF NOT EXISTS idx_wishes_skin ON wishes(skin_id);
CREATE INDEX IF NOT EXISTS idx_notifications_owner ON notifications(visitor_key,user_id,read_at);
CREATE INDEX IF NOT EXISTS idx_photos_status ON return_photos(status,created_at);
CREATE INDEX IF NOT EXISTS idx_photo_likes_visitor ON photo_likes(visitor_key);
CREATE INDEX IF NOT EXISTS idx_photo_comments_photo ON photo_comments(photo_id,id);
CREATE INDEX IF NOT EXISTS idx_photo_comments_visitor ON photo_comments(visitor_key);
CREATE INDEX IF NOT EXISTS idx_tickets_creator ON tickets(creator_id,status);
CREATE INDEX IF NOT EXISTS idx_ticket_replies_ticket ON ticket_replies(ticket_id);
`)

if (!db.pragma('table_info(creators)').some(column => column.name === 'makerworld_url')) {
  db.exec("ALTER TABLE creators ADD COLUMN makerworld_url TEXT NOT NULL DEFAULT ''")
}
if (!db.pragma('table_info(users)').some(column => column.name === 'username')) {
  db.exec('ALTER TABLE users ADD COLUMN username TEXT')
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username)')
if (!db.pragma('table_info(creators)').some(column => column.name === 'platform')) {
  db.exec("ALTER TABLE creators ADD COLUMN platform TEXT NOT NULL DEFAULT 'makerworld'")
}
if (!db.pragma('table_info(creators)').some(column => column.name === 'platform_uid')) {
  db.exec('ALTER TABLE creators ADD COLUMN platform_uid TEXT')
  db.exec("UPDATE creators SET platform_uid='69158104' WHERE name='Boreas天翼'")
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_creators_platform_uid ON creators(platform_uid)')
if (!db.pragma('table_info(props)').some(column => column.name === 'external_id')) {
  db.exec('ALTER TABLE props ADD COLUMN external_id TEXT')
  for (const row of db.prepare('SELECT id,url FROM props WHERE external_id IS NULL').all()) {
    const match = row.url.match(/\/models\/(\d+)/)
    if (match) db.prepare('UPDATE props SET external_id=? WHERE id=?').run(match[1], row.id)
  }
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_props_external_id ON props(external_id)')
if (!db.pragma('table_info(props)').some(column => column.name === 'category')) {
  db.exec("ALTER TABLE props ADD COLUMN category TEXT NOT NULL DEFAULT 'accessory'")
  backfillPropCategories(db)
}
db.exec('CREATE INDEX IF NOT EXISTS idx_props_category ON props(category)')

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
const insertUser = db.prepare(`INSERT INTO users(username,email,phone,password_hash,display_name,role,is_super,creator_id) VALUES (?,?,?,?,?,?,?,?)`)
const linkUser = db.prepare('UPDATE creators SET user_id=? WHERE id=?')

export function createAccountWithCreator({ username = null, email = null, phone = null, password, displayName, role = 'creator', isSuper = 0, creatorName, bio = '', socials = {} }) {
  const tx = db.transaction(() => {
    const result = insertCreator.run(
      creatorName || displayName, bio, creatorAvatar(creatorName || displayName, socials.color),
      socials.xhs || '', socials.douyin || '', socials.bilibili || '', socials.makerworld || '', socials.wechat || '', socials.qq || '',
    )
    const creatorId = Number(result.lastInsertRowid)
    const user = insertUser.run(username, email, phone, hashPassword(password), displayName, role, isSuper, creatorId)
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
    importPublicCreators(db)
  })
  tx()
}

seed()

export function publicUser(user, activeRole = user?.role) {
  if (!user) return null
  return {
    id: user.id, username: user.username, email: user.email, phone: user.phone, displayName: user.display_name,
    role: user.role, isSuper: Boolean(user.is_super), creatorId: user.creator_id, activeRole,
  }
}