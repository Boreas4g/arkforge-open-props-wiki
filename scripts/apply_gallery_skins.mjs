import fs from 'node:fs'
import { db } from '../server/db.js'

const gallery = JSON.parse(fs.readFileSync('server/data/prts-skins-gallery.json', 'utf8'))
const operators = JSON.parse(fs.readFileSync('server/data/prts-operators.json', 'utf8'))
const byName = new Map(operators.map(operator => [operator.name, operator]))
const insert = db.prepare('INSERT OR IGNORE INTO skins(id,operator_id,name,image,source_url,sort_order) VALUES (?,?,?,?,?,?)')
const result = db.transaction(() => {
  let added = 0
  for (const skin of gallery) {
    const operator = byName.get(skin.operatorName)
    if (!operator) throw new Error(`Unknown gallery operator: ${skin.operatorName}`)
    const order = db.prepare('SELECT COALESCE(MAX(sort_order),0)+1 AS next FROM skins WHERE operator_id=?').get(operator.id).next
    added += insert.run(`${operator.id}-${skin.suffix}`, operator.id, skin.skinName, skin.image, skin.sourceUrl, order).changes
  }
  const amiya = byName.get('阿米娅(医疗)')
  const original = amiya.skins.find(skin => skin.name === '原皮')
  if (!original) throw new Error('阿米娅(医疗) original artwork is missing')
  db.prepare('INSERT OR IGNORE INTO skins(id,operator_id,name,image,source_url,sort_order) VALUES (?,?,?,?,?,0)').run(original.id, amiya.id, original.name, original.image, original.source)
  return {
    added,
    operators: db.prepare('SELECT COUNT(*) c FROM operators').get().c,
    skins: db.prepare('SELECT COUNT(*) c FROM skins').get().c,
    elite: db.prepare("SELECT COUNT(*) c FROM skins WHERE name='精英化Ⅱ'").get().c,
  }
})()
console.log(result)
db.close()
