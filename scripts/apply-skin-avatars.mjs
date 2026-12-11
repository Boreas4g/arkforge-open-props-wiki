import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'

const dbPath = process.argv[2] || path.join(process.cwd(), 'server', 'data', 'arkforge.db')
const mapPath = path.join(process.cwd(), 'server', 'data', 'skin-avatars.json')
if (!fs.existsSync(dbPath)) { console.error('DB not found:', dbPath); process.exit(1) }
if (!fs.existsSync(mapPath)) { console.error('Avatar map not found:', mapPath); process.exit(1) }
const avatars = JSON.parse(fs.readFileSync(mapPath, 'utf8'))
const db = new Database(dbPath)
const columns = db.prepare('PRAGMA table_info(skins)').all().map(column => column.name)
if (!columns.includes('avatar')) db.exec("ALTER TABLE skins ADD COLUMN avatar TEXT DEFAULT ''")
const update = db.prepare('UPDATE skins SET avatar=? WHERE id=?')
let updated = 0
db.transaction(() => { for (const [id, avatar] of Object.entries(avatars)) updated += update.run(avatar, id).changes })()
console.log(JSON.stringify({ dbPath, avatars: Object.keys(avatars).length, updated }))
db.close()
