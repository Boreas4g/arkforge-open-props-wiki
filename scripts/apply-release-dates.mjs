import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'

const dbPath = process.argv[2] || path.join(process.cwd(), 'server', 'data', 'arkforge.db')
const datesPath = path.join(process.cwd(), 'server', 'data', 'operator-release-dates.json')
if (!fs.existsSync(dbPath)) { console.error('DB not found:', dbPath); process.exit(1) }
if (!fs.existsSync(datesPath)) { console.error('Dates not found:', datesPath); process.exit(1) }
const dates = JSON.parse(fs.readFileSync(datesPath, 'utf8'))
const db = new Database(dbPath)
const columns = db.prepare('PRAGMA table_info(operators)').all().map(column => column.name)
if (!columns.includes('release_date')) db.exec("ALTER TABLE operators ADD COLUMN release_date TEXT DEFAULT ''")
const update = db.prepare("UPDATE operators SET release_date=? WHERE id=?")
let updated = 0
db.transaction(() => {
  for (const [id, date] of Object.entries(dates)) {
    const result = update.run(date, id)
    updated += result.changes
  }
})()
const missing = db.prepare("SELECT COUNT(*) AS count FROM operators WHERE COALESCE(release_date,'')=''").get().count
console.log(JSON.stringify({ dbPath, dates: Object.keys(dates).length, updated, missing }))
db.close()
