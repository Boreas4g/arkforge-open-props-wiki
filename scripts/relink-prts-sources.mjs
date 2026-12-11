import path from 'node:path'
import Database from 'better-sqlite3'
const dbPath = process.argv[2] || path.join(process.cwd(), 'server', 'data', 'arkforge.db')
const db = new Database(dbPath)
const result = db.prepare("UPDATE skins SET source_url=(SELECT prts_url FROM operators WHERE operators.id=skins.operator_id) WHERE EXISTS (SELECT 1 FROM operators WHERE operators.id=skins.operator_id)").run()
console.log(JSON.stringify({ dbPath, updated: result.changes }))
db.close()
